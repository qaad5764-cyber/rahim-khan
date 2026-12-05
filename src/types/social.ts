export type UserRole = 'user' | 'admin';

export interface UserPrivacySettings {
  profileVisibility: 'public' | 'friends';
  allowCallsFrom: 'everyone' | 'friends' | 'nobody';
  showOnlineStatus: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  avatarUrl: string;
  coverUrl: string;
  bio: string;
  location: string;
  role: UserRole;
  suspended: boolean;
  followers: string[];
  following: string[];
  friends: string[];
  blockedUsers: string[];
  savedPosts?: string[];
  privacy: UserPrivacySettings;
  createdAt: number;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  text: string;
  createdAt: number;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  content: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  likes: string[];
  shares: number;
  comments: CommentItem[];
  visibility: 'public' | 'friends';
  createdAt: number;
  updatedAt?: number;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  imageUrl: string;
  caption: string;
  viewedBy: string[];
  createdAt: number;
  expiresAt: number;
}

export interface ShortVideoItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  title: string;
  videoUrl: string;
  posterUrl?: string;
  durationSec: number;
  likes: string[];
  comments: {
    id: string;
    authorId: string;
    authorName: string;
    authorAvatar: string;
    text: string;
    createdAt: number;
  }[];
  createdAt: number;
}

export interface FriendRequestItem {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  imageUrl?: string;
  audioUrl?: string;
  readBy: string[];
  createdAt: number;
}

export interface ConversationItem {
  id: string;
  title?: string;
  isGroup: boolean;
  participantIds: string[];
  lastMessageText: string;
  lastMessageAt: number;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId: string;
  actorName: string;
  actorAvatar: string;
  type: 'like' | 'comment' | 'friend_request' | 'friend_accept' | 'message' | 'call' | 'follow';
  message: string;
  read: boolean;
  createdAt: number;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: 'post' | 'user' | 'message';
  targetId: string;
  targetSummary: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: number;
}

export interface CallLogItem {
  id: string;
  callerId: string;
  calleeId: string;
  calleeName: string;
  calleeAvatar: string;
  callType: 'audio' | 'video';
  status: 'completed' | 'missed' | 'declined';
  durationSec: number;
  createdAt: number;
}

export interface AuthSession {
  token: string;
  user: UserProfile;
}
