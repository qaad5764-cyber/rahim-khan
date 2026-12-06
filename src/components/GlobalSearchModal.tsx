import React, { useMemo, useState } from 'react';
import {
  MessageCircle,
  Phone,
  Play,
  Search,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { formatRelativeTime } from '../lib/api';
import type { PostItem, ShortVideoItem, UserProfile } from '../types/social';
import { SafeImage } from './BrandAndMedia';

interface GlobalSearchModalProps {
  isOpen: boolean;
  initialQuery?: string;
  currentUser: UserProfile;
  users: UserProfile[];
  posts: PostItem[];
  shorts: ShortVideoItem[];
  onlineUserIds: string[];
  onClose: () => void;
  onOpenProfile: (userId: string) => void;
  onStartCall: (user: UserProfile, type: 'audio' | 'video') => void;
  onOpenChat: (userId: string) => void;
  onOpenShort: (shortId: string) => void;
  onOpenFeedSearch: (query: string) => void;
}

export function GlobalSearchModal({
  isOpen,
  initialQuery = '',
  currentUser,
  users,
  posts,
  shorts,
  onlineUserIds,
  onClose,
  onOpenProfile,
  onStartCall,
  onOpenChat,
  onOpenShort,
  onOpenFeedSearch,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<'all' | 'people' | 'posts' | 'shorts'>('all');

  React.useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery);
    }
  }, [isOpen, initialQuery]);

  const q = query.trim().toLowerCase();

  const matchedUsers = useMemo(() => {
    const base = users.filter((u) => !u.suspended);
    const list = !q
      ? base
      : base.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            u.username.toLowerCase().includes(q) ||
            u.location.toLowerCase().includes(q) ||
            u.bio.toLowerCase().includes(q)
        );
    return [...list].sort((a, b) => {
      if (a.id === currentUser.id) return 1;
      if (b.id === currentUser.id) return -1;
      const aOnline = onlineUserIds.includes(a.id) ? 1 : 0;
      const bOnline = onlineUserIds.includes(b.id) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [users, q, currentUser.id, onlineUserIds]);

  const matchedPosts = useMemo(() => {
    if (!q) return posts.slice(0, 6);
    return posts.filter(
      (p) =>
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.authorUsername.toLowerCase().includes(q)
    );
  }, [posts, q]);

  const matchedShorts = useMemo(() => {
    if (!q) return shorts.slice(0, 6);
    return shorts.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.authorName.toLowerCase().includes(q) ||
        s.authorUsername.toLowerCase().includes(q)
    );
  }, [shorts, q]);

  if (!isOpen) return null;

  const totalCount = matchedUsers.length + matchedPosts.length + matchedShorts.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden mt-2 sm:mt-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Search Input */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-teal-700 dark:text-teal-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any ID, name, @username, post, or video..."
                className="w-full min-h-[44px] pl-10 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'all', label: `All (${totalCount})` },
                { id: 'people', label: `People / IDs (${matchedUsers.length})` },
                { id: 'posts', label: `Posts (${matchedPosts.length})` },
                { id: 'shorts', label: `Videos (${matchedShorts.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  scope === tab.id
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Results Body */}
        <div className="max-h-[70vh] overflow-y-auto p-4 space-y-6">
          {(scope === 'all' || scope === 'people') && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {q ? 'Matching Accounts & IDs' : 'People & Online Contacts'}
                </h3>
                <span className="text-[11px] text-slate-400">Click kisi ki bhi ID kholne ke liye</span>
              </div>
              {matchedUsers.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">No matching accounts found.</p>
              ) : (
                <div className="space-y-2">
                  {(scope === 'all' ? matchedUsers.slice(0, 8) : matchedUsers).map((u) => {
                    const isMe = u.id === currentUser.id;
                    const isOnline = onlineUserIds.includes(u.id);
                    const isFriend = currentUser.friends.includes(u.id);
                    return (
                      <div
                        key={u.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 bg-slate-50/50 dark:bg-slate-950/30 flex items-center justify-between gap-3 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onOpenProfile(u.id);
                            onClose();
                          }}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <div className="relative shrink-0">
                            <SafeImage
                              src={u.avatarUrl}
                              alt={u.name}
                              variant="avatar"
                              fallbackLabel={u.name}
                              className="w-11 h-11 rounded-full object-cover"
                            />
                            {isOnline && (
                              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-bold truncate">
                                {u.name} {isMe ? '(You)' : ''}
                              </p>
                              {isFriend && !isMe && (
                                <UserCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              @{u.username} · {isOnline ? 'Online now' : u.location}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onOpenProfile(u.id);
                              onClose();
                            }}
                            className="min-h-[34px] px-2.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-teal-700 hover:text-white text-xs font-semibold transition-colors"
                          >
                            View ID
                          </button>
                          {!isMe && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenChat(u.id);
                                  onClose();
                                }}
                                aria-label={`Message ${u.name}`}
                                title="Message"
                                className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-slate-700 dark:text-slate-200" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onStartCall(u, 'audio');
                                  onClose();
                                }}
                                aria-label={`Voice call ${u.name}`}
                                title="Voice Call"
                                className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-teal-700 hover:text-white flex items-center justify-center text-teal-700 dark:text-teal-400 transition-colors"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onStartCall(u, 'video');
                                  onClose();
                                }}
                                aria-label={`Video call ${u.name}`}
                                title="Video Call"
                                className="min-w-[34px] min-h-[34px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center transition-colors"
                              >
                                <Video className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {(scope === 'all' || scope === 'posts') && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Posts
                </h3>
                {q && matchedPosts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenFeedSearch(query.trim());
                      onClose();
                    }}
                    className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    Filter in Feed
                  </button>
                )}
              </div>
              {matchedPosts.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No matching posts found.</p>
              ) : (
                <div className="space-y-2">
                  {(scope === 'all' ? matchedPosts.slice(0, 5) : matchedPosts).map((post) => (
                    <div
                      key={post.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-start justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenProfile(post.authorId);
                          onClose();
                        }}
                        className="flex items-start gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <SafeImage
                          src={post.authorAvatar}
                          alt={post.authorName}
                          variant="avatar"
                          fallbackLabel={post.authorName}
                          className="w-9 h-9 rounded-full object-cover shrink-0 mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">
                            {post.authorName}{' '}
                            <span className="font-normal text-slate-400">
                              · {formatRelativeTime(post.createdAt)}
                            </span>
                          </p>
                          <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2 mt-0.5">
                            {post.content || 'Shared a photo/video post'}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenProfile(post.authorId);
                          onClose();
                        }}
                        className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold shrink-0"
                      >
                        Open ID
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {(scope === 'all' || scope === 'shorts') && (
            <section className="space-y-2.5">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Short Videos
              </h3>
              {matchedShorts.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No matching short videos found.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(scope === 'all' ? matchedShorts.slice(0, 4) : matchedShorts).map((short) => (
                    <button
                      key={short.id}
                      type="button"
                      onClick={() => {
                        onOpenShort(short.id);
                        onClose();
                      }}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 flex items-center gap-3 text-left"
                    >
                      <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-slate-900 shrink-0">
                        <SafeImage
                          src={short.posterUrl}
                          alt={short.title}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-black/35 flex items-center justify-center text-white">
                          <Play className="w-4 h-4 fill-current" />
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold line-clamp-1">{short.title}</p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {short.authorName} · @{short.authorUsername}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {totalCount === 0 && q && (
            <div className="py-8 text-center space-y-1">
              <UserPlus className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold">No results for "{query}"</p>
              <p className="text-xs text-slate-500">
                Try another name, @username, or keyword.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
