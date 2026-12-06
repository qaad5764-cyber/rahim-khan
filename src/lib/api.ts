import type {
  AuthSession,
  CallLogItem,
  ChatMessage,
  ConversationItem,
  FriendRequestItem,
  NotificationItem,
  PostItem,
  ReportItem,
  ShortVideoItem,
  StoryItem,
  UserProfile,
} from '../types/social';

const TOKEN_KEY = 'ruk_session_token';
const USER_KEY = 'ruk_cached_user';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage restriction
  }
}

export function getStoredUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    return parsed && typeof parsed.id === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: UserProfile | null): void {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    // ignore storage restriction
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...options, headers, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError((data && data.error) || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export const api = {
  publicStats: () =>
    request<{ usersCount: number; postsCount: number; shortsCount: number; storiesCount: number }>(
      '/api/public/stats'
    ),

  register: (payload: { name: string; username: string; email: string; password: string }) =>
    request<AuthSession>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<AuthSession>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  demoLogin: (role: 'admin' | 'member' = 'admin') =>
    request<AuthSession>('/api/auth/demo-login', { method: 'POST', body: JSON.stringify({ role }) }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  resetRequest: (email: string) =>
    request<{ message: string; verificationCode: string }>('/api/auth/reset-request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetConfirm: (payload: { email: string; code: string; newPassword: string }) =>
    request<{ message: string }>('/api/auth/reset-confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: UserProfile; token?: string }>('/api/auth/me'),

  updateProfile: (payload: Partial<UserProfile>) =>
    request<{ user: UserProfile }>('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listUsers: (q = '') =>
    request<{ users: UserProfile[] }>(`/api/users?q=${encodeURIComponent(q)}`),

  toggleFollow: (userId: string) =>
    request<{ following: boolean; me: UserProfile; target: UserProfile }>(
      `/api/users/${userId}/follow`,
      { method: 'POST' }
    ),

  toggleBlock: (userId: string) =>
    request<{ blocked: boolean; me: UserProfile }>(`/api/users/${userId}/block`, {
      method: 'POST',
    }),

  listFriendRequests: () =>
    request<{ requests: FriendRequestItem[] }>('/api/friends/requests'),

  sendFriendRequest: (toUserId: string) =>
    request<{ request: FriendRequestItem }>('/api/friends/request', {
      method: 'POST',
      body: JSON.stringify({ toUserId }),
    }),

  respondFriendRequest: (requestId: string, action: 'accept' | 'reject') =>
    request<{ request: FriendRequestItem; me: UserProfile }>('/api/friends/respond', {
      method: 'POST',
      body: JSON.stringify({ requestId, action }),
    }),

  listPosts: () => request<{ posts: PostItem[] }>('/api/posts'),

  createPost: (payload: {
    content: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
    visibility?: 'public' | 'friends';
  }) => request<{ post: PostItem }>('/api/posts', { method: 'POST', body: JSON.stringify(payload) }),

  updatePost: (postId: string, content: string) =>
    request<{ post: PostItem }>(`/api/posts/${postId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),

  deletePost: (postId: string) =>
    request<{ deletedId: string }>(`/api/posts/${postId}`, { method: 'DELETE' }),

  toggleLikePost: (postId: string) =>
    request<{ post: PostItem }>(`/api/posts/${postId}/like`, { method: 'POST' }),

  commentPost: (postId: string, text: string) =>
    request<{ post: PostItem }>(`/api/posts/${postId}/comment`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  sharePost: (postId: string) =>
    request<{ post: PostItem }>(`/api/posts/${postId}/share`, { method: 'POST' }),

  toggleSavePost: (postId: string) =>
    request<{ saved: boolean; me: UserProfile }>(`/api/posts/${postId}/save`, { method: 'POST' }),

  getSqlSchema: () => request<{ filename: string; sql: string }>('/api/sql-schema'),

  exportSqlWithData: () =>
    request<{
      filename: string;
      sql: string;
      counts: {
        users: number;
        posts: number;
        shorts: number;
        stories: number;
        messages: number;
        calls: number;
      };
    }>('/api/sql-export'),

  listStories: () => request<{ stories: StoryItem[] }>('/api/stories'),

  createStory: (payload: { imageUrl: string; caption: string }) =>
    request<{ story: StoryItem }>('/api/stories', { method: 'POST', body: JSON.stringify(payload) }),

  markStoryViewed: (storyId: string) =>
    request<{ ok: boolean }>(`/api/stories/${storyId}/view`, { method: 'POST' }),

  listShorts: () => request<{ shorts: ShortVideoItem[] }>('/api/shorts'),

  createShort: (payload: {
    title: string;
    videoUrl?: string;
    posterUrl?: string;
    durationSec?: number;
  }) => request<{ short: ShortVideoItem }>('/api/shorts', { method: 'POST', body: JSON.stringify(payload) }),

  toggleLikeShort: (shortId: string) =>
    request<{ short: ShortVideoItem }>(`/api/shorts/${shortId}/like`, { method: 'POST' }),

  commentShort: (shortId: string, text: string) =>
    request<{ short: ShortVideoItem }>(`/api/shorts/${shortId}/comment`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  listConversations: () => request<{ conversations: ConversationItem[] }>('/api/conversations'),

  createConversation: (payload: { participantIds: string[]; title?: string; isGroup?: boolean }) =>
    request<{ conversation: ConversationItem }>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listMessages: (conversationId: string) =>
    request<{ messages: ChatMessage[] }>(`/api/conversations/${conversationId}/messages`),

  sendMessage: (
    conversationId: string,
    payload: { text: string; imageUrl?: string; audioUrl?: string }
  ) =>
    request<{ message: ChatMessage }>(`/api/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listNotifications: () => request<{ notifications: NotificationItem[] }>('/api/notifications'),

  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  listCalls: () => request<{ calls: CallLogItem[] }>('/api/calls'),

  logCall: (payload: {
    calleeId: string;
    callType: 'audio' | 'video';
    status: 'completed' | 'missed' | 'declined';
    durationSec: number;
  }) => request<{ call: CallLogItem }>('/api/calls', { method: 'POST', body: JSON.stringify(payload) }),

  submitReport: (payload: {
    targetType: 'post' | 'user' | 'message';
    targetId: string;
    targetSummary: string;
    reason: string;
  }) => request<{ report: ReportItem }>('/api/reports', { method: 'POST', body: JSON.stringify(payload) }),

  getAdminOverview: () =>
    request<{
      analytics: {
        totalUsers: number;
        activeUsers: number;
        totalPosts: number;
        totalMessages: number;
        openReports: number;
        activeStories: number;
      };
      users: UserProfile[];
      reports: ReportItem[];
      posts: PostItem[];
    }>('/api/admin/overview'),

  toggleSuspendUser: (userId: string) =>
    request<{ user: UserProfile }>(`/api/admin/users/${userId}/suspend`, { method: 'POST' }),

  resolveReport: (reportId: string, action: 'remove_content' | 'dismiss' | 'resolve') =>
    request<{ report: ReportItem }>(`/api/admin/reports/${reportId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  uploadMedia: async (file: File | Blob): Promise<{ url: string; mime: string }> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read media file.'));
      reader.readAsDataURL(file);
    });
    return request<{ url: string; mime: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
  },

  sendWebRtcSignal: (payload: {
    targetUserId: string;
    callId: string;
    signalType: 'offer' | 'answer' | 'ice' | 'hangup' | 'decline';
    callType: 'audio' | 'video';
    payload?: unknown;
  }) =>
    request<{ delivered: boolean; peerOnline: boolean }>('/api/webrtc/signal', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  pollWebRtcSignals: (since: number) =>
    request<{
      signals: Array<{
        seq: number;
        callId: string;
        signalType: 'offer' | 'answer' | 'ice' | 'hangup' | 'decline';
        callType: 'audio' | 'video';
        fromUser: UserProfile;
        payload?: unknown;
      }>;
      onlineUserIds: string[];
      usersCount?: number;
    }>(`/api/webrtc/poll?since=${since}`),

  getTwaConfig: () =>
    request<{
      config: {
        appName: string;
        packageName: string;
        sha256Fingerprints: string[];
        supportEmail: string;
        updatedAt: number;
      };
    }>('/api/twa-config'),

  saveTwaConfig: (payload: {
    appName: string;
    packageName: string;
    sha256Fingerprints: string[];
    supportEmail: string;
  }) =>
    request<{
      config: {
        appName: string;
        packageName: string;
        sha256Fingerprints: string[];
        supportEmail: string;
        updatedAt: number;
      };
    }>('/api/twa-config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}
