import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import type {
  UserProfile,
  PostItem,
  StoryItem,
  ShortVideoItem,
  FriendRequestItem,
  ConversationItem,
  ChatMessage,
  NotificationItem,
  ReportItem,
  CallLogItem,
} from './src/types/social.ts';

dotenv.config();

interface StoredUser extends UserProfile {
  passwordHash: string;
  resetCode?: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  posts: PostItem[];
  stories: StoryItem[];
  shorts: ShortVideoItem[];
  friendRequests: FriendRequestItem[];
  conversations: ConversationItem[];
  messages: ChatMessage[];
  notifications: NotificationItem[];
  reports: ReportItem[];
  calls: CallLogItem[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'rahim_social_db.json');
const SECRET_FILE = path.join(DATA_DIR, '.session_secret');
const PORT = Number(process.env.PORT || 3000);

function resolveTokenSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const TOKEN_SECRET = resolveTokenSecret();

const sseClients = new Map<string, Set<Response>>();

function emitToUser(userId: string, event: string, data: unknown): void {
  const clients = sseClients.get(userId);
  if (!clients) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  clients.forEach((res) => {
    try {
      res.write(payload);
    } catch {
      // ignore closed stream
    }
  });
}

function emitBroadcast(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach((clients) => {
    clients.forEach((res) => {
      try {
        res.write(payload);
      } catch {
        // ignore closed stream
      }
    });
  });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signToken(userId: string): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof decoded.uid === 'string' ? decoded.uid : null;
  } catch {
    return null;
  }
}

function sanitizeUser(u: StoredUser): UserProfile {
  const { passwordHash: _ph, resetCode: _rc, ...safe } = u;
  return safe;
}

function createSeedDatabase(): DatabaseSchema {
  const now = Date.now();
  const oneHour = 3600 * 1000;

  const rahim: StoredUser = {
    id: 'user_rahim',
    name: 'Rahim Ullah Khan',
    username: 'rahimullahkhan',
    email: 'rahim@rahimullahkhan.app',
    passwordHash: hashPassword('Rahim@2026'),
    avatarUrl: '/src/assets/images/avatar_rahim_1796483615977.jpg',
    coverUrl: '/src/assets/images/hero_cover_banner_1796483615232.jpg',
    bio: 'Founder of RAHIM ULLAH KHAN Social Platform. Building clean mobile experiences with Flutter, Firebase & WebRTC.',
    location: 'Peshawar, Pakistan',
    role: 'admin',
    suspended: false,
    followers: ['user_ayesha', 'user_hamza', 'user_zainab'],
    following: ['user_ayesha', 'user_hamza'],
    friends: ['user_ayesha', 'user_hamza'],
    blockedUsers: [],
    privacy: {
      profileVisibility: 'public',
      allowCallsFrom: 'everyone',
      showOnlineStatus: true,
    },
    createdAt: now - 30 * 24 * oneHour,
  };

  const ayesha: StoredUser = {
    id: 'user_ayesha',
    name: 'Ayesha Siddiqui',
    username: 'ayesha_designs',
    email: 'ayesha@rahimullahkhan.app',
    passwordHash: hashPassword('Ayesha@2026'),
    avatarUrl: '/src/assets/images/avatar_community_friend_1796483615309.jpg',
    coverUrl: '/src/assets/images/post_nature_scenery_1796483615857.jpg',
    bio: 'Product Designer crafting calm, accessible interfaces for Android and iOS.',
    location: 'Islamabad, Pakistan',
    role: 'user',
    suspended: false,
    followers: ['user_rahim', 'user_zainab'],
    following: ['user_rahim'],
    friends: ['user_rahim'],
    blockedUsers: [],
    privacy: {
      profileVisibility: 'public',
      allowCallsFrom: 'friends',
      showOnlineStatus: true,
    },
    createdAt: now - 20 * 24 * oneHour,
  };

  const hamza: StoredUser = {
    id: 'user_hamza',
    name: 'Hamza Tariq',
    username: 'hamza_flutter',
    email: 'hamza@rahimullahkhan.app',
    passwordHash: hashPassword('Hamza@2026'),
    avatarUrl: '/src/assets/images/avatar_rahim_1796483615977.jpg',
    coverUrl: '/src/assets/images/post_tech_workspace_1796483615180.jpg',
    bio: 'Mobile Developer exploring Dart, Riverpod, WebRTC, and cloud-native community apps.',
    location: 'Lahore, Pakistan',
    role: 'user',
    suspended: false,
    followers: ['user_rahim'],
    following: ['user_rahim'],
    friends: ['user_rahim'],
    blockedUsers: [],
    privacy: {
      profileVisibility: 'public',
      allowCallsFrom: 'everyone',
      showOnlineStatus: true,
    },
    createdAt: now - 15 * 24 * oneHour,
  };

  const zainab: StoredUser = {
    id: 'user_zainab',
    name: 'Zainab Afridi',
    username: 'zainab_lens',
    email: 'zainab@rahimullahkhan.app',
    passwordHash: hashPassword('Zainab@2026'),
    avatarUrl: '/src/assets/images/avatar_community_friend_1796483615309.jpg',
    coverUrl: '/src/assets/images/hero_cover_banner_1796483615232.jpg',
    bio: 'Documentary photographer capturing northern mountain trails and community stories.',
    location: 'Swat Valley, Pakistan',
    role: 'user',
    suspended: false,
    followers: [],
    following: ['user_rahim', 'user_ayesha'],
    friends: [],
    blockedUsers: [],
    privacy: {
      profileVisibility: 'public',
      allowCallsFrom: 'friends',
      showOnlineStatus: false,
    },
    createdAt: now - 10 * 24 * oneHour,
  };

  const posts: PostItem[] = [
    {
      id: 'post_1',
      authorId: 'user_rahim',
      authorName: 'Rahim Ullah Khan',
      authorUsername: 'rahimullahkhan',
      authorAvatar: rahim.avatarUrl,
      content:
        'Welcome to RAHIM ULLAH KHAN — our own international social platform built from the ground up with clean architecture, real-time messaging, stories, short videos, and audio/video calling.',
      mediaUrl: '/src/assets/images/post_tech_workspace_1796483615180.jpg',
      mediaType: 'image',
      likes: ['user_ayesha', 'user_hamza', 'user_zainab'],
      shares: 14,
      comments: [
        {
          id: 'cmt_1',
          postId: 'post_1',
          authorId: 'user_ayesha',
          authorName: 'Ayesha Siddiqui',
          authorUsername: 'ayesha_designs',
          authorAvatar: ayesha.avatarUrl,
          text: 'Clean typography and dual light/dark contrast look super crisp on both mobile and desktop.',
          createdAt: now - 2 * oneHour,
        },
      ],
      visibility: 'public',
      createdAt: now - 4 * oneHour,
    },
    {
      id: 'post_2',
      authorId: 'user_zainab',
      authorName: 'Zainab Afridi',
      authorUsername: 'zainab_lens',
      authorAvatar: zainab.avatarUrl,
      content:
        'First light over the northern alpine lake this morning. Calm reflections before the mountain breeze started.',
      mediaUrl: '/src/assets/images/post_nature_scenery_1796483615857.jpg',
      mediaType: 'image',
      likes: ['user_rahim', 'user_ayesha'],
      shares: 9,
      comments: [],
      visibility: 'public',
      createdAt: now - 7 * oneHour,
    },
    {
      id: 'post_3',
      authorId: 'user_hamza',
      authorName: 'Hamza Tariq',
      authorUsername: 'hamza_flutter',
      authorAvatar: hamza.avatarUrl,
      content:
        'Tip for Flutter beginners starting Part 1 today: keep your features modular (auth, feed, chat, stories, calls) inside lib/features/ so scaling to millions of lines stays effortless.',
      likes: ['user_rahim'],
      shares: 6,
      comments: [],
      visibility: 'public',
      createdAt: now - 14 * oneHour,
    },
  ];

  const stories: StoryItem[] = [
    {
      id: 'story_1',
      authorId: 'user_rahim',
      authorName: 'Rahim Ullah Khan',
      authorUsername: 'rahimullahkhan',
      authorAvatar: rahim.avatarUrl,
      imageUrl: '/src/assets/images/hero_cover_banner_1796483615232.jpg',
      caption: 'Morning view from the valley — building Part 1 architecture.',
      viewedBy: ['user_ayesha'],
      createdAt: now - 3 * oneHour,
      expiresAt: now + 21 * oneHour,
    },
    {
      id: 'story_2',
      authorId: 'user_ayesha',
      authorName: 'Ayesha Siddiqui',
      authorUsername: 'ayesha_designs',
      authorAvatar: ayesha.avatarUrl,
      imageUrl: '/src/assets/images/post_tech_workspace_1796483615180.jpg',
      caption: 'Refining dark mode surface contrast and touch hitboxes.',
      viewedBy: [],
      createdAt: now - 5 * oneHour,
      expiresAt: now + 19 * oneHour,
    },
  ];

  const shorts: ShortVideoItem[] = [
    {
      id: 'short_1',
      authorId: 'user_rahim',
      authorName: 'Rahim Ullah Khan',
      authorUsername: 'rahimullahkhan',
      authorAvatar: rahim.avatarUrl,
      title: 'Part 1 Architecture Walkthrough — Modular Flutter Social App',
      videoUrl: '',
      posterUrl: '/src/assets/images/post_tech_workspace_1796483615180.jpg',
      durationSec: 42,
      likes: ['user_ayesha', 'user_hamza'],
      comments: [
        {
          id: 'sc_1',
          authorId: 'user_hamza',
          authorName: 'Hamza Tariq',
          authorAvatar: hamza.avatarUrl,
          text: 'Clear folder breakdown for beginners!',
          createdAt: now - oneHour,
        },
      ],
      createdAt: now - 6 * oneHour,
    },
    {
      id: 'short_2',
      authorId: 'user_zainab',
      authorName: 'Zainab Afridi',
      authorUsername: 'zainab_lens',
      authorAvatar: zainab.avatarUrl,
      title: 'Sunrise Reflection — Alpine Trail Timelapse',
      videoUrl: '',
      posterUrl: '/src/assets/images/post_nature_scenery_1796483615857.jpg',
      durationSec: 28,
      likes: ['user_rahim'],
      comments: [],
      createdAt: now - 11 * oneHour,
    },
  ];

  const friendRequests: FriendRequestItem[] = [
    {
      id: 'freq_1',
      fromUserId: 'user_zainab',
      toUserId: 'user_rahim',
      status: 'pending',
      createdAt: now - 2 * oneHour,
    },
  ];

  const conversations: ConversationItem[] = [
    {
      id: 'conv_rahim_ayesha',
      isGroup: false,
      participantIds: ['user_rahim', 'user_ayesha'],
      lastMessageText: 'Did you check the new light/dark mode tokens?',
      lastMessageAt: now - 25 * 60 * 1000,
    },
    {
      id: 'conv_core_team',
      title: 'RUK Core Builders',
      isGroup: true,
      participantIds: ['user_rahim', 'user_ayesha', 'user_hamza'],
      lastMessageText: 'Part 1 Flutter folder structure is ready for testing.',
      lastMessageAt: now - 90 * 60 * 1000,
    },
  ];

  const messages: ChatMessage[] = [
    {
      id: 'msg_1',
      conversationId: 'conv_rahim_ayesha',
      senderId: 'user_rahim',
      text: 'Assalam-o-Alaikum Ayesha! How is the profile screen layout looking?',
      readBy: ['user_rahim', 'user_ayesha'],
      createdAt: now - 40 * 60 * 1000,
    },
    {
      id: 'msg_2',
      conversationId: 'conv_rahim_ayesha',
      senderId: 'user_ayesha',
      text: 'Did you check the new light/dark mode tokens?',
      readBy: ['user_ayesha'],
      createdAt: now - 25 * 60 * 1000,
    },
    {
      id: 'msg_3',
      conversationId: 'conv_core_team',
      senderId: 'user_hamza',
      text: 'Part 1 Flutter folder structure is ready for testing.',
      readBy: ['user_hamza', 'user_rahim'],
      createdAt: now - 90 * 60 * 1000,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif_1',
      userId: 'user_rahim',
      actorId: 'user_zainab',
      actorName: 'Zainab Afridi',
      actorAvatar: zainab.avatarUrl,
      type: 'friend_request',
      message: 'sent you a friend request.',
      read: false,
      createdAt: now - 2 * oneHour,
    },
    {
      id: 'notif_2',
      userId: 'user_rahim',
      actorId: 'user_ayesha',
      actorName: 'Ayesha Siddiqui',
      actorAvatar: ayesha.avatarUrl,
      type: 'comment',
      message: 'commented on your launch post.',
      read: false,
      createdAt: now - 2 * oneHour,
    },
  ];

  const reports: ReportItem[] = [
    {
      id: 'rep_1',
      reporterId: 'user_ayesha',
      reporterName: 'Ayesha Siddiqui',
      targetType: 'post',
      targetId: 'post_3',
      targetSummary: 'Sample flagged item for admin review workflow testing.',
      reason: 'Verification check of moderation queue',
      status: 'open',
      createdAt: now - 3 * oneHour,
    },
  ];

  const calls: CallLogItem[] = [
    {
      id: 'call_1',
      callerId: 'user_rahim',
      calleeId: 'user_ayesha',
      calleeName: 'Ayesha Siddiqui',
      calleeAvatar: ayesha.avatarUrl,
      callType: 'video',
      status: 'completed',
      durationSec: 184,
      createdAt: now - 5 * oneHour,
    },
    {
      id: 'call_2',
      callerId: 'user_rahim',
      calleeId: 'user_hamza',
      calleeName: 'Hamza Tariq',
      calleeAvatar: hamza.avatarUrl,
      callType: 'audio',
      status: 'missed',
      durationSec: 0,
      createdAt: now - 16 * oneHour,
    },
  ];

  return {
    users: [rahim, ayesha, hamza, zainab],
    posts,
    stories,
    shorts,
    friendRequests,
    conversations,
    messages,
    notifications,
    reports,
    calls,
  };
}

function loadDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw) as DatabaseSchema;
  } catch {
    const initial = createSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

let db: DatabaseSchema = loadDb();

function saveDb(): void {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const userId = token ? verifyToken(token) : null;
  if (!userId) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  if (user.suspended) {
    res.status(403).json({ error: 'Account is suspended by administrator' });
    return;
  }
  req.currentUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.currentUser || req.currentUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Real-time Server-Sent Events (SSE) stream
  app.get('/api/events', (req, res) => {
    const token = String(req.query.token || '').trim();
    const userId = token ? verifyToken(token) : null;
    if (!userId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    if (!sseClients.has(userId)) {
      sseClients.set(userId, new Set());
    }
    sseClients.get(userId)!.add(res);
    res.write(`event: connected\ndata: ${JSON.stringify({ userId })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // ignore
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.get(userId)?.delete(res);
    });
  });

  // Upload media (image/video) to disk storage
  app.post('/api/upload', requireAuth, (req: AuthedRequest, res) => {
    const { dataUrl } = req.body || {};
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      res.status(400).json({ error: 'Valid media file required.' });
      return;
    }
    const match = dataUrl.match(/^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/);
    if (!match) {
      res.status(400).json({ error: 'Unsupported media encoding.' });
      return;
    }
    const mime = match[1].toLowerCase();
    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'video/quicktime': 'mov',
      'audio/webm': 'webm',
      'audio/ogg': 'ogg',
      'audio/mp4': 'm4a',
      'audio/mpeg': 'mp3',
      'audio/wav': 'wav',
    };
    const ext = extMap[mime.split(';')[0].trim()];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported file format. Use JPG, PNG, WEBP, GIF, MP4, or WEBM.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      res.status(413).json({ error: 'File exceeds 10 MB limit.' });
      return;
    }
    const filename = `${crypto.randomUUID()}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
    res.status(201).json({ url: `/uploads/${filename}`, mime });
  });

  // WebRTC Peer-to-Peer Signaling (Offer / Answer / ICE / Hangup / Decline)
  app.post('/api/webrtc/signal', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { targetUserId, callId, signalType, callType, payload } = req.body || {};
    const target = db.users.find((u) => u.id === targetUserId);
    if (!target) {
      res.status(404).json({ error: 'Target user not found.' });
      return;
    }
    if (target.blockedUsers.includes(me.id) || me.blockedUsers.includes(target.id)) {
      res.status(403).json({ error: 'Calling unavailable for this user.' });
      return;
    }
    if (signalType === 'offer' && target.privacy.allowCallsFrom === 'nobody') {
      res.status(403).json({ error: `${target.name} has disabled incoming calls.` });
      return;
    }
    if (
      signalType === 'offer' &&
      target.privacy.allowCallsFrom === 'friends' &&
      !target.friends.includes(me.id)
    ) {
      res.status(403).json({ error: `${target.name} only accepts calls from friends.` });
      return;
    }

    emitToUser(target.id, 'webrtc_signal', {
      callId: String(callId || ''),
      signalType,
      callType: callType === 'video' ? 'video' : 'audio',
      fromUser: sanitizeUser(me),
      payload,
    });
    res.json({ delivered: true });
  });

  // Public live community metrics (non-sensitive counts only)
  app.get('/api/public/stats', (_req, res) => {
    const now = Date.now();
    res.json({
      usersCount: db.users.filter((u) => !u.suspended).length,
      postsCount: db.posts.filter((p) => p.visibility === 'public').length,
      shortsCount: db.shorts.length,
      storiesCount: db.stories.filter((s) => s.expiresAt > now).length,
    });
  });

  // Auth: Register
  app.post('/api/auth/register', (req, res) => {
    const { name, username, email, password } = req.body || {};
    if (!name || !username || !email || !password) {
      res.status(400).json({ error: 'Name, username, email, and password are required.' });
      return;
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanUsername = String(username).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (cleanUsername.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 alphanumeric characters.' });
      return;
    }
    if (String(password).length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail || u.username === cleanUsername)) {
      res.status(409).json({ error: 'Email or username is already registered.' });
      return;
    }
    const newUser: StoredUser = {
      id: `user_${crypto.randomUUID().slice(0, 8)}`,
      name: String(name).trim().slice(0, 60),
      username: cleanUsername,
      email: cleanEmail,
      passwordHash: hashPassword(String(password)),
      avatarUrl: '/src/assets/images/avatar_rahim_1796483615977.jpg',
      coverUrl: '/src/assets/images/hero_cover_banner_1796483615232.jpg',
      bio: 'New member on RAHIM ULLAH KHAN.',
      location: 'Global',
      role: 'user',
      suspended: false,
      followers: [],
      following: [],
      friends: [],
      blockedUsers: [],
      privacy: {
        profileVisibility: 'public',
        allowCallsFrom: 'everyone',
        showOnlineStatus: true,
      },
      createdAt: Date.now(),
    };
    db.users.push(newUser);
    saveDb();
    const token = signToken(newUser.id);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user || !verifyPassword(String(password || ''), user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.suspended) {
      res.status(403).json({ error: 'Your account has been suspended.' });
      return;
    }
    const token = signToken(user.id);
    res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Quick Demo Login (for beginner testing of RAHIM ULLAH KHAN)
  app.post('/api/auth/demo-login', (req, res) => {
    const { role } = req.body || {};
    const targetId = role === 'member' ? 'user_ayesha' : 'user_rahim';
    const user = db.users.find((u) => u.id === targetId);
    if (!user) {
      res.status(404).json({ error: 'Demo profile unavailable.' });
      return;
    }
    const token = signToken(user.id);
    res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Password Reset Request & Confirm
  app.post('/api/auth/reset-request', (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      res.status(404).json({ error: 'No account found with that email address.' });
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    user.resetCode = code;
    saveDb();
    res.json({ message: 'Verification code generated.', verificationCode: code });
  });

  app.post('/api/auth/reset-confirm', (req, res) => {
    const { email, code, newPassword } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user || !user.resetCode || user.resetCode !== String(code || '').trim()) {
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }
    if (String(newPassword || '').length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    user.passwordHash = hashPassword(String(newPassword));
    delete user.resetCode;
    saveDb();
    res.json({ message: 'Password updated successfully.' });
  });

  // Auth: Current user
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.currentUser!) });
  });

  // Update Profile & Privacy
  app.patch('/api/users/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const { name, bio, location, avatarUrl, coverUrl, privacy } = req.body || {};
    if (typeof name === 'string' && name.trim()) user.name = name.trim().slice(0, 60);
    if (typeof bio === 'string') user.bio = bio.trim().slice(0, 260);
    if (typeof location === 'string') user.location = location.trim().slice(0, 80);
    if (typeof avatarUrl === 'string' && avatarUrl.trim()) user.avatarUrl = avatarUrl.trim();
    if (typeof coverUrl === 'string' && coverUrl.trim()) user.coverUrl = coverUrl.trim();
    if (privacy && typeof privacy === 'object') {
      user.privacy = {
        profileVisibility: privacy.profileVisibility === 'friends' ? 'friends' : 'public',
        allowCallsFrom:
          privacy.allowCallsFrom === 'friends' || privacy.allowCallsFrom === 'nobody'
            ? privacy.allowCallsFrom
            : 'everyone',
        showOnlineStatus: Boolean(privacy.showOnlineStatus),
      };
    }
    // Sync avatar/name across authored posts
    db.posts.forEach((p) => {
      if (p.authorId === user.id) {
        p.authorName = user.name;
        p.authorAvatar = user.avatarUrl;
      }
    });
    saveDb();
    res.json({ user: sanitizeUser(user) });
  });

  // List / Search Users
  app.get('/api/users', requireAuth, (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const list = db.users
      .filter((u) => !u.suspended || req.currentUser!.role === 'admin')
      .filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.location.toLowerCase().includes(q)
      )
      .map(sanitizeUser);
    res.json({ users: list });
  });

  // Follow / Unfollow
  app.post('/api/users/:id/follow', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target || target.id === me.id) {
      res.status(400).json({ error: 'Invalid user target.' });
      return;
    }
    const isFollowing = me.following.includes(target.id);
    if (isFollowing) {
      me.following = me.following.filter((id) => id !== target.id);
      target.followers = target.followers.filter((id) => id !== me.id);
    } else {
      me.following.push(target.id);
      if (!target.followers.includes(me.id)) target.followers.push(me.id);
      db.notifications.unshift({
        id: `notif_${crypto.randomUUID().slice(0, 8)}`,
        userId: target.id,
        actorId: me.id,
        actorName: me.name,
        actorAvatar: me.avatarUrl,
        type: 'follow',
        message: 'started following you.',
        read: false,
        createdAt: Date.now(),
      });
    }
    saveDb();
    res.json({ following: !isFollowing, me: sanitizeUser(me), target: sanitizeUser(target) });
  });

  // Block / Unblock
  app.post('/api/users/:id/block', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const targetId = req.params.id;
    if (targetId === me.id) {
      res.status(400).json({ error: 'Cannot block yourself.' });
      return;
    }
    const blocked = me.blockedUsers.includes(targetId);
    if (blocked) {
      me.blockedUsers = me.blockedUsers.filter((id) => id !== targetId);
    } else {
      me.blockedUsers.push(targetId);
      me.friends = me.friends.filter((id) => id !== targetId);
    }
    saveDb();
    res.json({ blocked: !blocked, me: sanitizeUser(me) });
  });

  // Friend Requests
  app.get('/api/friends/requests', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const requests = db.friendRequests.filter(
      (r) => (r.toUserId === me.id || r.fromUserId === me.id) && r.status === 'pending'
    );
    res.json({ requests });
  });

  app.post('/api/friends/request', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const toUserId = String(req.body?.toUserId || '');
    const target = db.users.find((u) => u.id === toUserId);
    if (!target || target.id === me.id) {
      res.status(400).json({ error: 'Invalid friend request target.' });
      return;
    }
    if (me.friends.includes(target.id)) {
      res.status(400).json({ error: 'Already friends.' });
      return;
    }
    const existing = db.friendRequests.find(
      (r) =>
        r.status === 'pending' &&
        ((r.fromUserId === me.id && r.toUserId === target.id) ||
          (r.fromUserId === target.id && r.toUserId === me.id))
    );
    if (existing) {
      res.status(409).json({ error: 'A friend request is already pending.' });
      return;
    }
    const item: FriendRequestItem = {
      id: `freq_${crypto.randomUUID().slice(0, 8)}`,
      fromUserId: me.id,
      toUserId: target.id,
      status: 'pending',
      createdAt: Date.now(),
    };
    db.friendRequests.unshift(item);
    db.notifications.unshift({
      id: `notif_${crypto.randomUUID().slice(0, 8)}`,
      userId: target.id,
      actorId: me.id,
      actorName: me.name,
      actorAvatar: me.avatarUrl,
      type: 'friend_request',
      message: 'sent you a friend request.',
      read: false,
      createdAt: Date.now(),
    });
    saveDb();
    emitToUser(target.id, 'notification', { type: 'friend_request' });
    res.status(201).json({ request: item });
  });

  app.post('/api/friends/respond', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { requestId, action } = req.body || {};
    const requestItem = db.friendRequests.find((r) => r.id === requestId && r.toUserId === me.id);
    if (!requestItem || requestItem.status !== 'pending') {
      res.status(404).json({ error: 'Friend request not found.' });
      return;
    }
    if (action === 'accept') {
      requestItem.status = 'accepted';
      const sender = db.users.find((u) => u.id === requestItem.fromUserId);
      if (sender) {
        if (!me.friends.includes(sender.id)) me.friends.push(sender.id);
        if (!sender.friends.includes(me.id)) sender.friends.push(me.id);
        db.notifications.unshift({
          id: `notif_${crypto.randomUUID().slice(0, 8)}`,
          userId: sender.id,
          actorId: me.id,
          actorName: me.name,
          actorAvatar: me.avatarUrl,
          type: 'friend_accept',
          message: 'accepted your friend request.',
          read: false,
          createdAt: Date.now(),
        });
      }
    } else {
      requestItem.status = 'rejected';
    }
    saveDb();
    res.json({ request: requestItem, me: sanitizeUser(me) });
  });

  // Posts CRUD
  app.get('/api/posts', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const visible = db.posts
      .filter((p) => !me.blockedUsers.includes(p.authorId))
      .filter((p) => {
        if (p.authorId === me.id || p.visibility === 'public') return true;
        const author = db.users.find((u) => u.id === p.authorId);
        return Boolean(author?.friends.includes(me.id));
      })
      .sort((a, b) => b.createdAt - a.createdAt);
    res.json({ posts: visible });
  });

  app.post('/api/posts', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { content, mediaUrl, mediaType, visibility } = req.body || {};
    const text = String(content || '').trim();
    if (!text && !mediaUrl) {
      res.status(400).json({ error: 'Post text or media is required.' });
      return;
    }
    const post: PostItem = {
      id: `post_${crypto.randomUUID().slice(0, 8)}`,
      authorId: me.id,
      authorName: me.name,
      authorUsername: me.username,
      authorAvatar: me.avatarUrl,
      content: text.slice(0, 2000),
      mediaUrl: typeof mediaUrl === 'string' && mediaUrl.trim() ? mediaUrl.trim() : undefined,
      mediaType: mediaType === 'video' ? 'video' : mediaUrl ? 'image' : undefined,
      likes: [],
      shares: 0,
      comments: [],
      visibility: visibility === 'friends' ? 'friends' : 'public',
      createdAt: Date.now(),
    };
    db.posts.unshift(post);
    saveDb();
    emitBroadcast('feed_update', { postId: post.id });
    res.status(201).json({ post });
  });

  app.patch('/api/posts/:id', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (post.authorId !== me.id && me.role !== 'admin') {
      res.status(403).json({ error: 'You can only edit your own posts.' });
      return;
    }
    const nextContent = String(req.body?.content || '').trim();
    if (!nextContent) {
      res.status(400).json({ error: 'Updated content cannot be empty.' });
      return;
    }
    post.content = nextContent.slice(0, 2000);
    post.updatedAt = Date.now();
    saveDb();
    res.json({ post });
  });

  app.delete('/api/posts/:id', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (post.authorId !== me.id && me.role !== 'admin') {
      res.status(403).json({ error: 'You can only delete your own posts.' });
      return;
    }
    db.posts = db.posts.filter((p) => p.id !== post.id);
    saveDb();
    res.json({ deletedId: post.id });
  });

  app.post('/api/posts/:id/like', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const liked = post.likes.includes(me.id);
    if (liked) {
      post.likes = post.likes.filter((id) => id !== me.id);
    } else {
      post.likes.push(me.id);
      if (post.authorId !== me.id) {
        db.notifications.unshift({
          id: `notif_${crypto.randomUUID().slice(0, 8)}`,
          userId: post.authorId,
          actorId: me.id,
          actorName: me.name,
          actorAvatar: me.avatarUrl,
          type: 'like',
          message: 'liked your post.',
          read: false,
          createdAt: Date.now(),
        });
      }
    }
    saveDb();
    emitBroadcast('feed_update', { postId: post.id });
    if (!liked && post.authorId !== me.id) {
      emitToUser(post.authorId, 'notification', { type: 'like' });
    }
    res.json({ post });
  });

  app.post('/api/posts/:id/comment', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const text = String(req.body?.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Comment text is required.' });
      return;
    }
    post.comments.push({
      id: `cmt_${crypto.randomUUID().slice(0, 8)}`,
      postId: post.id,
      authorId: me.id,
      authorName: me.name,
      authorUsername: me.username,
      authorAvatar: me.avatarUrl,
      text: text.slice(0, 500),
      createdAt: Date.now(),
    });
    if (post.authorId !== me.id) {
      db.notifications.unshift({
        id: `notif_${crypto.randomUUID().slice(0, 8)}`,
        userId: post.authorId,
        actorId: me.id,
        actorName: me.name,
        actorAvatar: me.avatarUrl,
        type: 'comment',
        message: 'commented on your post.',
        read: false,
        createdAt: Date.now(),
      });
    }
    saveDb();
    res.status(201).json({ post });
  });

  app.post('/api/posts/:id/share', requireAuth, (req: AuthedRequest, res) => {
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    post.shares += 1;
    saveDb();
    res.json({ post });
  });

  app.post('/api/posts/:id/save', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const post = db.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (!Array.isArray(me.savedPosts)) me.savedPosts = [];
    const exists = me.savedPosts.includes(post.id);
    if (exists) {
      me.savedPosts = me.savedPosts.filter((id) => id !== post.id);
    } else {
      me.savedPosts.push(post.id);
    }
    saveDb();
    res.json({ saved: !exists, me: sanitizeUser(me) });
  });

  app.get('/api/sql-schema', requireAuth, (_req, res) => {
    const schemaPath = path.resolve(process.cwd(), 'database', 'rahim_ullah_khan_mysql.sql');
    if (!fs.existsSync(schemaPath)) {
      res.status(404).json({ error: 'SQL schema file not found.' });
      return;
    }
    res.json({ filename: 'rahim_ullah_khan_mysql.sql', sql: fs.readFileSync(schemaPath, 'utf8') });
  });

  app.get('/api/sql-export', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const isAdmin = me.role === 'admin';
    const schemaPath = path.resolve(process.cwd(), 'database', 'rahim_ullah_khan_mysql.sql');
    if (!fs.existsSync(schemaPath)) {
      res.status(404).json({ error: 'SQL schema file not found.' });
      return;
    }

    const sqlStr = (val: unknown, maxLen?: number): string => {
      if (val === null || val === undefined) return 'NULL';
      let s = String(val);
      if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
      return `'${s
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n')
        .replace(/\0/g, '')}'`;
    };

    const sqlTs = (ms?: number): string => {
      const d = new Date(ms || Date.now());
      return `'${d.toISOString().slice(0, 19).replace('T', ' ')}'`;
    };

    const lines: string[] = [
      fs.readFileSync(schemaPath, 'utf8').trimEnd(),
      '',
      '-- ============================================================================',
      `-- LIVE DATA EXPORT (${new Date().toISOString()})`,
      '-- ============================================================================',
      'USE rahim_ullah_khan;',
      'SET FOREIGN_KEY_CHECKS = 0;',
      '',
    ];

    // Users (never export raw password hashes or reset codes)
    for (const u of db.users) {
      lines.push(
        `INSERT IGNORE INTO users (id, name, username, email, password_hash, avatar_url, cover_url, bio, location, role, suspended, profile_visibility, allow_calls_from, show_online_status, created_at) VALUES (${sqlStr(u.id, 64)}, ${sqlStr(u.name, 80)}, ${sqlStr(u.username, 40)}, ${sqlStr(u.email, 160)}, '[PROTECTED_HASH]', ${sqlStr(u.avatarUrl || null, 512)}, ${sqlStr(u.coverUrl || null, 512)}, ${sqlStr(u.bio || '', 300)}, ${sqlStr(u.location || '', 100)}, ${sqlStr(u.role)}, ${u.suspended ? 1 : 0}, ${sqlStr(u.privacy?.profileVisibility || 'public')}, ${sqlStr(u.privacy?.allowCallsFrom || 'everyone')}, ${u.privacy?.showOnlineStatus !== false ? 1 : 0}, ${sqlTs(u.createdAt)});`
      );
    }

    // Follows & Saved Posts
    for (const u of db.users) {
      for (const targetId of u.following) {
        lines.push(
          `INSERT IGNORE INTO follows (follower_id, following_id) VALUES (${sqlStr(u.id, 64)}, ${sqlStr(targetId, 64)});`
        );
      }
      if (Array.isArray(u.savedPosts) && (isAdmin || u.id === me.id)) {
        for (const postId of u.savedPosts) {
          lines.push(
            `INSERT IGNORE INTO saved_posts (user_id, post_id) VALUES (${sqlStr(u.id, 64)}, ${sqlStr(postId, 64)});`
          );
        }
      }
    }

    // Friend Requests (admin gets all, user gets own)
    const exportRequests = isAdmin
      ? db.friendRequests
      : db.friendRequests.filter((r) => r.fromUserId === me.id || r.toUserId === me.id);
    for (const fr of exportRequests) {
      lines.push(
        `INSERT IGNORE INTO friend_requests (id, from_user_id, to_user_id, status, created_at) VALUES (${sqlStr(fr.id, 64)}, ${sqlStr(fr.fromUserId, 64)}, ${sqlStr(fr.toUserId, 64)}, ${sqlStr(fr.status)}, ${sqlTs(fr.createdAt)});`
      );
    }

    // Posts, Likes, Comments
    const exportPosts = db.posts.filter(
      (p) => isAdmin || p.visibility === 'public' || p.authorId === me.id
    );
    for (const p of exportPosts) {
      lines.push(
        `INSERT IGNORE INTO posts (id, author_id, content, media_url, media_type, visibility, shares_count, created_at) VALUES (${sqlStr(p.id, 64)}, ${sqlStr(p.authorId, 64)}, ${sqlStr(p.content)}, ${sqlStr(p.mediaUrl || null, 512)}, ${sqlStr(p.mediaType || null)}, ${sqlStr(p.visibility)}, ${Number(p.shares) || 0}, ${sqlTs(p.createdAt)});`
      );
      for (const uid of p.likes) {
        lines.push(
          `INSERT IGNORE INTO post_likes (post_id, user_id) VALUES (${sqlStr(p.id, 64)}, ${sqlStr(uid, 64)});`
        );
      }
      for (const c of p.comments) {
        lines.push(
          `INSERT IGNORE INTO post_comments (id, post_id, author_id, comment_text, created_at) VALUES (${sqlStr(c.id, 64)}, ${sqlStr(p.id, 64)}, ${sqlStr(c.authorId, 64)}, ${sqlStr(c.text, 600)}, ${sqlTs(c.createdAt)});`
        );
      }
    }

    // Stories
    for (const s of db.stories) {
      lines.push(
        `INSERT IGNORE INTO stories (id, author_id, image_url, caption, expires_at, created_at) VALUES (${sqlStr(s.id, 64)}, ${sqlStr(s.authorId, 64)}, ${sqlStr(s.imageUrl, 512)}, ${sqlStr(s.caption || '', 200)}, ${sqlTs(s.expiresAt)}, ${sqlTs(s.createdAt)});`
      );
    }

    // Short Videos
    for (const v of db.shorts) {
      lines.push(
        `INSERT IGNORE INTO short_videos (id, author_id, title, video_url, poster_url, duration_sec, created_at) VALUES (${sqlStr(v.id, 64)}, ${sqlStr(v.authorId, 64)}, ${sqlStr(v.title, 160)}, ${sqlStr(v.videoUrl || null, 512)}, ${sqlStr(v.posterUrl || null, 512)}, ${Number(v.durationSec) || 30}, ${sqlTs(v.createdAt)});`
      );
    }

    // Conversations & Messages (admin gets all, user gets participated conversations only)
    const exportConvs = db.conversations.filter(
      (c) => isAdmin || c.participantIds.includes(me.id)
    );
    const convIds = new Set(exportConvs.map((c) => c.id));
    for (const c of exportConvs) {
      lines.push(
        `INSERT IGNORE INTO conversations (id, title, is_group, last_message_text, last_message_at) VALUES (${sqlStr(c.id, 64)}, ${sqlStr(c.title || null, 100)}, ${c.isGroup ? 1 : 0}, ${sqlStr(c.lastMessageText || '', 255)}, ${sqlTs(c.lastMessageAt)});`
      );
      for (const pid of c.participantIds) {
        lines.push(
          `INSERT IGNORE INTO conversation_participants (conversation_id, user_id) VALUES (${sqlStr(c.id, 64)}, ${sqlStr(pid, 64)});`
        );
      }
    }
    const exportMessages = db.messages.filter((m) => convIds.has(m.conversationId));
    for (const m of exportMessages) {
      lines.push(
        `INSERT IGNORE INTO messages (id, conversation_id, sender_id, message_text, image_url, audio_url, created_at) VALUES (${sqlStr(m.id, 64)}, ${sqlStr(m.conversationId, 64)}, ${sqlStr(m.senderId, 64)}, ${sqlStr(m.text || '')}, ${sqlStr(m.imageUrl || null, 512)}, ${sqlStr(m.audioUrl || null, 512)}, ${sqlTs(m.createdAt)});`
      );
    }

    // Notifications, Call Logs & Reports
    const exportNotifs = db.notifications.filter((n) => isAdmin || n.userId === me.id);
    for (const n of exportNotifs) {
      lines.push(
        `INSERT IGNORE INTO notifications (id, user_id, actor_id, notif_type, message, is_read, created_at) VALUES (${sqlStr(n.id, 64)}, ${sqlStr(n.userId, 64)}, ${sqlStr(n.actorId, 64)}, ${sqlStr(n.type)}, ${sqlStr(n.message, 255)}, ${n.read ? 1 : 0}, ${sqlTs(n.createdAt)});`
      );
    }

    const exportCalls = db.calls.filter(
      (c) => isAdmin || c.callerId === me.id || c.calleeId === me.id
    );
    for (const c of exportCalls) {
      lines.push(
        `INSERT IGNORE INTO call_logs (id, caller_id, callee_id, call_type, call_status, duration_sec, created_at) VALUES (${sqlStr(c.id, 64)}, ${sqlStr(c.callerId, 64)}, ${sqlStr(c.calleeId, 64)}, ${sqlStr(c.callType)}, ${sqlStr(c.status)}, ${Number(c.durationSec) || 0}, ${sqlTs(c.createdAt)});`
      );
    }

    const exportReports = db.reports.filter((r) => isAdmin || r.reporterId === me.id);
    for (const r of exportReports) {
      lines.push(
        `INSERT IGNORE INTO reports (id, reporter_id, target_type, target_id, reason, status, created_at) VALUES (${sqlStr(r.id, 64)}, ${sqlStr(r.reporterId, 64)}, ${sqlStr(r.targetType)}, ${sqlStr(r.targetId, 64)}, ${sqlStr(r.reason, 320)}, ${sqlStr(r.status)}, ${sqlTs(r.createdAt)});`
      );
    }

    lines.push('', 'SET FOREIGN_KEY_CHECKS = 1;', '');
    res.json({
      filename: 'rahim_ullah_khan_live_backup.sql',
      sql: lines.join('\n'),
      counts: {
        users: db.users.length,
        posts: exportPosts.length,
        shorts: db.shorts.length,
        stories: db.stories.length,
        messages: exportMessages.length,
        calls: exportCalls.length,
      },
    });
  });

  // Stories (24h expiration)
  app.get('/api/stories', requireAuth, (req: AuthedRequest, res) => {
    const now = Date.now();
    const active = db.stories.filter((s) => s.expiresAt > now).sort((a, b) => b.createdAt - a.createdAt);
    res.json({ stories: active });
  });

  app.post('/api/stories', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { imageUrl, caption } = req.body || {};
    if (!imageUrl) {
      res.status(400).json({ error: 'Story image is required.' });
      return;
    }
    const now = Date.now();
    const story: StoryItem = {
      id: `story_${crypto.randomUUID().slice(0, 8)}`,
      authorId: me.id,
      authorName: me.name,
      authorUsername: me.username,
      authorAvatar: me.avatarUrl,
      imageUrl: String(imageUrl),
      caption: String(caption || '').trim().slice(0, 180),
      viewedBy: [me.id],
      createdAt: now,
      expiresAt: now + 24 * 3600 * 1000,
    };
    db.stories.unshift(story);
    saveDb();
    res.status(201).json({ story });
  });

  app.post('/api/stories/:id/view', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const story = db.stories.find((s) => s.id === req.params.id);
    if (story && !story.viewedBy.includes(me.id)) {
      story.viewedBy.push(me.id);
      saveDb();
    }
    res.json({ ok: true });
  });

  // Short Videos
  app.get('/api/shorts', requireAuth, (_req, res) => {
    res.json({ shorts: [...db.shorts].sort((a, b) => b.createdAt - a.createdAt) });
  });

  app.post('/api/shorts', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { title, videoUrl, posterUrl, durationSec } = req.body || {};
    if (!title) {
      res.status(400).json({ error: 'Video title is required.' });
      return;
    }
    const item: ShortVideoItem = {
      id: `short_${crypto.randomUUID().slice(0, 8)}`,
      authorId: me.id,
      authorName: me.name,
      authorUsername: me.username,
      authorAvatar: me.avatarUrl,
      title: String(title).trim().slice(0, 140),
      videoUrl: typeof videoUrl === 'string' ? videoUrl : '',
      posterUrl: typeof posterUrl === 'string' && posterUrl ? posterUrl : '/src/assets/images/hero_cover_banner_1796483615232.jpg',
      durationSec: Number(durationSec) || 30,
      likes: [],
      comments: [],
      createdAt: Date.now(),
    };
    db.shorts.unshift(item);
    saveDb();
    res.status(201).json({ short: item });
  });

  app.post('/api/shorts/:id/like', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const item = db.shorts.find((s) => s.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Short video not found.' });
      return;
    }
    if (item.likes.includes(me.id)) {
      item.likes = item.likes.filter((id) => id !== me.id);
    } else {
      item.likes.push(me.id);
    }
    saveDb();
    res.json({ short: item });
  });

  app.post('/api/shorts/:id/comment', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const item = db.shorts.find((s) => s.id === req.params.id);
    const text = String(req.body?.text || '').trim();
    if (!item || !text) {
      res.status(400).json({ error: 'Valid video and comment text required.' });
      return;
    }
    item.comments.push({
      id: `sc_${crypto.randomUUID().slice(0, 8)}`,
      authorId: me.id,
      authorName: me.name,
      authorAvatar: me.avatarUrl,
      text: text.slice(0, 300),
      createdAt: Date.now(),
    });
    saveDb();
    res.status(201).json({ short: item });
  });

  // Messaging & Conversations
  app.get('/api/conversations', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const mine = db.conversations
      .filter((c) => c.participantIds.includes(me.id))
      .sort((a, b) => b.lastMessageAt - a.lastMessageAt);
    res.json({ conversations: mine });
  });

  app.post('/api/conversations', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { participantIds, title, isGroup } = req.body || {};
    const ids = Array.from(new Set([me.id, ...(Array.isArray(participantIds) ? participantIds : [])]));
    if (ids.length < 2) {
      res.status(400).json({ error: 'Select at least one other participant.' });
      return;
    }
    if (!isGroup && ids.length === 2) {
      const existing = db.conversations.find(
        (c) => !c.isGroup && c.participantIds.length === 2 && ids.every((id) => c.participantIds.includes(id))
      );
      if (existing) {
        res.json({ conversation: existing });
        return;
      }
    }
    const conv: ConversationItem = {
      id: `conv_${crypto.randomUUID().slice(0, 8)}`,
      title: isGroup ? String(title || 'Group Chat').trim().slice(0, 60) : undefined,
      isGroup: Boolean(isGroup),
      participantIds: ids,
      lastMessageText: 'Conversation started',
      lastMessageAt: Date.now(),
    };
    db.conversations.unshift(conv);
    saveDb();
    res.status(201).json({ conversation: conv });
  });

  app.get('/api/conversations/:id/messages', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!conv || !conv.participantIds.includes(me.id)) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    let changed = false;
    const msgs = db.messages
      .filter((m) => m.conversationId === conv.id)
      .map((m) => {
        if (!m.readBy.includes(me.id)) {
          m.readBy.push(me.id);
          changed = true;
        }
        return m;
      });
    if (changed) saveDb();
    res.json({ messages: msgs });
  });

  app.post('/api/conversations/:id/messages', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!conv || !conv.participantIds.includes(me.id)) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const otherBlocked = conv.participantIds.some((pid) => {
      if (pid === me.id) return false;
      const other = db.users.find((u) => u.id === pid);
      return Boolean(other?.blockedUsers.includes(me.id) || me.blockedUsers.includes(pid));
    });
    if (otherBlocked) {
      res.status(403).json({ error: 'Messaging is unavailable because one participant is blocked.' });
      return;
    }
    const text = String(req.body?.text || '').trim();
    const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl : undefined;
    const audioUrl = typeof req.body?.audioUrl === 'string' ? req.body.audioUrl : undefined;
    if (!text && !imageUrl && !audioUrl) {
      res.status(400).json({ error: 'Message text, image, or voice note is required.' });
      return;
    }
    const msg: ChatMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      conversationId: conv.id,
      senderId: me.id,
      text: text.slice(0, 1500),
      imageUrl,
      audioUrl,
      readBy: [me.id],
      createdAt: Date.now(),
    };
    db.messages.push(msg);
    conv.lastMessageText = text || (audioUrl ? 'Voice note' : 'Sent a photo');
    conv.lastMessageAt = msg.createdAt;
    conv.participantIds
      .filter((pid) => pid !== me.id)
      .forEach((pid) => {
        db.notifications.unshift({
          id: `notif_${crypto.randomUUID().slice(0, 8)}`,
          userId: pid,
          actorId: me.id,
          actorName: me.name,
          actorAvatar: me.avatarUrl,
          type: 'message',
          message: `sent you a message: "${(text || (audioUrl ? 'Voice note' : 'Photo')).slice(0, 48)}"`,
          read: false,
          createdAt: Date.now(),
        });
      });
    saveDb();
    conv.participantIds
      .filter((pid) => pid !== me.id)
      .forEach((pid) => emitToUser(pid, 'chat_message', { conversationId: conv.id, message: msg }));
    res.status(201).json({ message: msg });
  });

  // Notifications
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const items = db.notifications
      .filter((n) => n.userId === me.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 50);
    res.json({ notifications: items });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    db.notifications.forEach((n) => {
      if (n.userId === me.id) n.read = true;
    });
    saveDb();
    res.json({ ok: true });
  });

  // Calls History & Logging
  app.get('/api/calls', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const logs = db.calls
      .filter((c) => c.callerId === me.id || c.calleeId === me.id)
      .sort((a, b) => b.createdAt - a.createdAt);
    res.json({ calls: logs });
  });

  app.post('/api/calls', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { calleeId, callType, status, durationSec } = req.body || {};
    const callee = db.users.find((u) => u.id === calleeId);
    if (!callee) {
      res.status(404).json({ error: 'Callee not found.' });
      return;
    }
    const entry: CallLogItem = {
      id: `call_${crypto.randomUUID().slice(0, 8)}`,
      callerId: me.id,
      calleeId: callee.id,
      calleeName: callee.name,
      calleeAvatar: callee.avatarUrl,
      callType: callType === 'video' ? 'video' : 'audio',
      status: status === 'missed' || status === 'declined' ? status : 'completed',
      durationSec: Number(durationSec) || 0,
      createdAt: Date.now(),
    };
    db.calls.unshift(entry);
    db.notifications.unshift({
      id: `notif_${crypto.randomUUID().slice(0, 8)}`,
      userId: callee.id,
      actorId: me.id,
      actorName: me.name,
      actorAvatar: me.avatarUrl,
      type: 'call',
      message: `started a ${entry.callType} call with you.`,
      read: false,
      createdAt: Date.now(),
    });
    saveDb();
    res.status(201).json({ call: entry });
  });

  // Reports
  app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const me = req.currentUser!;
    const { targetType, targetId, targetSummary, reason } = req.body || {};
    if (!targetType || !targetId || !reason) {
      res.status(400).json({ error: 'Report target and reason are required.' });
      return;
    }
    const report: ReportItem = {
      id: `rep_${crypto.randomUUID().slice(0, 8)}`,
      reporterId: me.id,
      reporterName: me.name,
      targetType: targetType === 'user' || targetType === 'message' ? targetType : 'post',
      targetId: String(targetId),
      targetSummary: String(targetSummary || '').slice(0, 160),
      reason: String(reason).trim().slice(0, 300),
      status: 'open',
      createdAt: Date.now(),
    };
    db.reports.unshift(report);
    saveDb();
    res.status(201).json({ report });
  });

  // Admin Routes
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    res.json({
      analytics: {
        totalUsers: db.users.length,
        activeUsers: db.users.filter((u) => !u.suspended).length,
        totalPosts: db.posts.length,
        totalMessages: db.messages.length,
        openReports: db.reports.filter((r) => r.status === 'open').length,
        activeStories: db.stories.filter((s) => s.expiresAt > Date.now()).length,
      },
      users: db.users.map(sanitizeUser),
      reports: db.reports,
      posts: db.posts,
    });
  });

  app.post('/api/admin/users/:id/suspend', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target || target.id === req.currentUser!.id) {
      res.status(400).json({ error: 'Cannot suspend this account.' });
      return;
    }
    target.suspended = !target.suspended;
    saveDb();
    res.json({ user: sanitizeUser(target) });
  });

  app.post('/api/admin/reports/:id/resolve', requireAuth, requireAdmin, (req, res) => {
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const { action } = req.body || {};
    if (action === 'remove_content' && report.targetType === 'post') {
      db.posts = db.posts.filter((p) => p.id !== report.targetId);
      report.status = 'resolved';
    } else if (action === 'dismiss') {
      report.status = 'dismissed';
    } else {
      report.status = 'resolved';
    }
    saveDb();
    res.json({ report });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RAHIM ULLAH KHAN server listening on http://localhost:${PORT}`);
  });
}

startServer();
