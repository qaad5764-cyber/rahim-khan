import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Bookmark,
  Calendar,
  Check,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  Share2,
  UserCheck,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type {
  FriendRequestItem,
  PostItem,
  ShortVideoItem,
  UserProfile,
} from '../types/social';
import { SafeImage } from './BrandAndMedia';

interface UserProfileViewProps {
  profileUser: UserProfile;
  currentUser: UserProfile;
  allUsers: UserProfile[];
  posts: PostItem[];
  shorts: ShortVideoItem[];
  requests: FriendRequestItem[];
  onlineUserIds: string[];
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onUserUpdated: (user: UserProfile) => void;
  onOpenProfile: (userId: string) => void;
  onStartCall: (targetUser: UserProfile, type: 'audio' | 'video') => void;
  onOpenChat: (userId: string) => void;
  onOpenShort: (shortId: string) => void;
  onNotify: (msg: string) => void;
}

export function UserProfileView({
  profileUser,
  currentUser,
  allUsers,
  posts,
  shorts,
  requests,
  onlineUserIds,
  onBack,
  onRefresh,
  onUserUpdated,
  onOpenProfile,
  onStartCall,
  onOpenChat,
  onOpenShort,
  onNotify,
}: UserProfileViewProps) {
  const [subTab, setSubTab] = useState<'posts' | 'videos' | 'photos' | 'friends'>('posts');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});

  const isOnline = onlineUserIds.includes(profileUser.id);
  const isFriend = currentUser.friends.includes(profileUser.id);
  const isFollowing = currentUser.following.includes(profileUser.id);
  const isBlocked = currentUser.blockedUsers.includes(profileUser.id);

  const outgoingReq = requests.find(
    (r) => r.fromUserId === currentUser.id && r.toUserId === profileUser.id && r.status === 'pending'
  );
  const incomingReq = requests.find(
    (r) => r.fromUserId === profileUser.id && r.toUserId === currentUser.id && r.status === 'pending'
  );

  const canViewPrivate =
    profileUser.id === currentUser.id ||
    profileUser.privacy?.profileVisibility !== 'friends' ||
    isFriend ||
    currentUser.role === 'admin';

  const userPosts = useMemo(
    () =>
      posts.filter((p) => {
        if (p.authorId !== profileUser.id) return false;
        if (p.visibility === 'friends' && !isFriend && currentUser.role !== 'admin') return false;
        return true;
      }),
    [posts, profileUser.id, isFriend, currentUser.role]
  );

  const userShorts = useMemo(
    () => shorts.filter((s) => s.authorId === profileUser.id),
    [shorts, profileUser.id]
  );

  const userPhotos = useMemo(
    () => userPosts.filter((p) => Boolean(p.mediaUrl) && p.mediaType !== 'video'),
    [userPosts]
  );

  const userVideoPosts = useMemo(
    () => userPosts.filter((p) => Boolean(p.mediaUrl) && p.mediaType === 'video'),
    [userPosts]
  );

  const userFriendsList = useMemo(
    () => allUsers.filter((u) => profileUser.friends.includes(u.id) && !u.suspended),
    [allUsers, profileUser.friends]
  );

  const savedSet = new Set(currentUser.savedPosts || []);
  const joinedLabel = new Date(profileUser.createdAt || Date.now()).toLocaleDateString([], {
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Top Return Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[38px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          @{profileUser.username}
        </span>
      </div>

      {/* Main Profile Header Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="relative h-48 sm:h-56 bg-slate-200 dark:bg-slate-800">
          <SafeImage
            src={profileUser.coverUrl}
            alt={`${profileUser.name} cover`}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          {isOnline && (
            <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-emerald-600/95 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shadow">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              <span>Online now</span>
            </span>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-14 sm:-mt-16">
            <div className="relative w-24 h-24 rounded-2xl overflow-hidden ring-4 ring-white dark:ring-slate-900 bg-white dark:bg-slate-800 shrink-0">
              <SafeImage
                src={profileUser.avatarUrl}
                alt={profileUser.name}
                variant="avatar"
                fallbackLabel={profileUser.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  {userPosts.length}
                </strong>{' '}
                Posts
              </span>
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  {userShorts.length}
                </strong>{' '}
                Videos
              </span>
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  {profileUser.friends.length}
                </strong>{' '}
                Friends
              </span>
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  {profileUser.followers.length}
                </strong>{' '}
                Followers
              </span>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-extrabold">{profileUser.name}</h1>
              {profileUser.role === 'admin' && (
                <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11px] font-semibold">
                  Founder
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span>@{profileUser.username}</span>
              {profileUser.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{profileUser.location}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>Joined {joinedLabel}</span>
              </span>
            </div>
            {profileUser.bio && (
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-3 leading-relaxed">
                {profileUser.bio}
              </p>
            )}
          </div>

          {/* Primary Action Bar (Call, Video, Chat, Friend, Follow, Block, Report) */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={isBlocked}
              onClick={() => onStartCall(profileUser, 'audio')}
              className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Voice Call</span>
            </button>

            <button
              type="button"
              disabled={isBlocked}
              onClick={() => onStartCall(profileUser, 'video')}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Video Call</span>
            </button>

            <button
              type="button"
              disabled={isBlocked}
              onClick={() => onOpenChat(profileUser.id)}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Message</span>
            </button>

            {isFriend ? (
              <span className="min-h-[40px] px-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 text-xs font-semibold inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Friends</span>
              </span>
            ) : incomingReq ? (
              <button
                type="button"
                onClick={async () => {
                  const res = await api.respondFriendRequest(incomingReq.id, 'accept');
                  onUserUpdated(res.me);
                  await onRefresh();
                  onNotify(`You and ${profileUser.name} are now friends.`);
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Accept Request</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(outgoingReq)}
                onClick={async () => {
                  await api.sendFriendRequest(profileUser.id);
                  await onRefresh();
                  onNotify(`Friend request sent to ${profileUser.name}.`);
                }}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{outgoingReq ? 'Requested' : 'Add Friend'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                const res = await api.toggleFollow(profileUser.id);
                onUserUpdated(res.me);
                await onRefresh();
                onNotify(res.following ? `Following ${profileUser.name}.` : `Unfollowed ${profileUser.name}.`);
              }}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                isFollowing
                  ? 'border-teal-600/50 bg-teal-50/70 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>

            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={async () => {
                  const res = await api.toggleBlock(profileUser.id);
                  onUserUpdated(res.me);
                  await onRefresh();
                  onNotify(res.blocked ? `${profileUser.name} blocked.` : `${profileUser.name} unblocked.`);
                }}
                title={isBlocked ? 'Unblock user' : 'Block user'}
                aria-label={isBlocked ? 'Unblock user' : 'Block user'}
                className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center ${
                  isBlocked
                    ? 'border-red-300 bg-red-50 dark:bg-red-950/40 text-red-600'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Ban className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await api.submitReport({
                    targetType: 'user',
                    targetId: profileUser.id,
                    targetSummary: profileUser.name,
                    reason: 'Reported from user profile page',
                  });
                  onNotify('Profile reported for admin review.');
                }}
                title="Report user"
                aria-label="Report user"
                className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Profile Content Tabs */}
      {!canViewPrivate ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
          <Users className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="font-display text-base font-bold">Friends-Only Profile</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add {profileUser.name} as a friend to see their private posts, photos, and videos.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'posts', label: `Posts (${userPosts.length})` },
                { id: 'videos', label: `Videos & Shorts (${userShorts.length + userVideoPosts.length})` },
                { id: 'photos', label: `Photos (${userPhotos.length})` },
                { id: 'friends', label: `Friends (${userFriendsList.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  subTab === tab.id
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'posts' && (
            <div className="space-y-4">
              {userPosts.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
                  {profileUser.name} hasn&apos;t shared any posts yet.
                </div>
              ) : (
                userPosts.map((post) => {
                  const liked = post.likes.includes(currentUser.id);
                  const saved = savedSet.has(post.id);
                  const showComments = Boolean(expandedComments[post.id]);
                  return (
                    <article
                      key={post.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
                    >
                      <div className="p-4 sm:p-5 flex items-center gap-3">
                        <SafeImage
                          src={post.authorAvatar}
                          alt={post.authorName}
                          variant="avatar"
                          fallbackLabel={post.authorName}
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <h3 className="font-display text-sm font-bold truncate">{post.authorName}</h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            @{post.authorUsername} · {formatRelativeTime(post.createdAt)} ·{' '}
                            {post.visibility === 'friends' ? 'Friends' : 'Public'}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 sm:px-5 pb-4 space-y-3">
                        {post.content && (
                          <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                            {post.content}
                          </p>
                        )}
                        {post.mediaUrl && (
                          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                            {post.mediaType === 'video' ? (
                              <video
                                src={post.mediaUrl}
                                controls
                                playsInline
                                preload="metadata"
                                className="w-full max-h-[420px] bg-black"
                              />
                            ) : (
                              <SafeImage
                                src={post.mediaUrl}
                                alt={`Post by ${post.authorName}`}
                                className="w-full max-h-[440px] object-cover"
                              />
                            )}
                          </div>
                        )}
                      </div>

                      <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.toggleLikePost(post.id);
                              await onRefresh();
                            }}
                            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                              liked
                                ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                            <span className="tabular-nums">{post.likes.length}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                            }
                            className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span className="tabular-nums">{post.comments.length}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.sharePost(post.id);
                              await onRefresh();
                              onNotify('Post shared.');
                            }}
                            className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                          >
                            <Share2 className="w-4 h-4" />
                            <span className="tabular-nums">{post.shares}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.toggleSavePost(post.id);
                            onUserUpdated(res.me);
                            onNotify(res.saved ? 'Post saved.' : 'Removed from saved posts.');
                          }}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                            saved
                              ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                          <span>{saved ? 'Saved' : 'Save'}</span>
                        </button>
                      </div>

                      {showComments && (
                        <div className="px-4 sm:px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-3">
                          {post.comments.map((c) => (
                            <div key={c.id} className="flex items-start gap-2.5 text-xs">
                              <SafeImage
                                src={c.authorAvatar}
                                alt={c.authorName}
                                variant="avatar"
                                fallbackLabel={c.authorName}
                                className="w-7 h-7 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => onOpenProfile(c.authorId)}
                                  className="font-semibold hover:underline"
                                >
                                  {c.authorName}
                                </button>
                                <span className="text-slate-400 mx-1.5">·</span>
                                <span className="text-slate-500">{formatRelativeTime(c.createdAt)}</span>
                                <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">{c.text}</p>
                              </div>
                            </div>
                          ))}
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              const txt = (commentInputs[post.id] || '').trim();
                              if (!txt) return;
                              await api.commentPost(post.id, txt);
                              setCommentInputs((prev) => ({ ...prev, [post.id]: '' }));
                              await onRefresh();
                            }}
                            className="flex items-center gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={commentInputs[post.id] || ''}
                              onChange={(e) =>
                                setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                              }
                              placeholder="Write a comment..."
                              className="flex-1 min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                            <button
                              type="submit"
                              className="min-h-[38px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                            >
                              Reply
                            </button>
                          </form>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}

          {subTab === 'videos' && (
            <div className="space-y-4">
              {userShorts.length === 0 && userVideoPosts.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500">
                  No videos or shorts uploaded yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {userShorts.map((short) => (
                    <button
                      key={short.id}
                      type="button"
                      onClick={() => onOpenShort(short.id)}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden text-left group"
                    >
                      <div className="relative h-52 bg-slate-950">
                        {short.videoUrl ? (
                          <video
                            src={short.videoUrl}
                            poster={short.posterUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <SafeImage
                            src={short.posterUrl}
                            alt={short.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        )}
                        <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                          <span className="w-11 h-11 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </span>
                      </div>
                      <div className="p-3.5">
                        <p className="text-sm font-bold line-clamp-1">{short.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {short.likes.length} likes · {short.comments.length} comments
                        </p>
                      </div>
                    </button>
                  ))}
                  {userVideoPosts.map((vp) => (
                    <div
                      key={vp.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
                    >
                      <video
                        src={vp.mediaUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-52 bg-black"
                      />
                      <div className="p-3.5">
                        <p className="text-xs font-semibold line-clamp-2">{vp.content || 'Video post'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {subTab === 'photos' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              {userPhotos.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No photos shared yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {userPhotos.map((p) => (
                    <div
                      key={p.id}
                      className="aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800"
                    >
                      <SafeImage
                        src={p.mediaUrl}
                        alt={p.content || profileUser.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {subTab === 'friends' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
              {userFriendsList.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No public friends listed.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {userFriendsList.map((f) => (
                    <div
                      key={f.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProfile(f.id)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <SafeImage
                          src={f.avatarUrl}
                          alt={f.name}
                          variant="avatar"
                          fallbackLabel={f.name}
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{f.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">@{f.username}</p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProfile(f.id)}
                        className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold shrink-0"
                      >
                        View ID
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
