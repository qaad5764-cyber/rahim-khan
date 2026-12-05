import React, { useState } from 'react';
import { Heart, MessageCircle, Play, Plus, UserCheck, UserPlus, Video } from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type { ShortVideoItem, UserProfile } from '../types/social';
import { SafeImage } from './BrandAndMedia';

interface ShortsViewProps {
  currentUser: UserProfile;
  shorts: ShortVideoItem[];
  onRefresh: () => Promise<void>;
  onUserUpdated: (user: UserProfile) => void;
  onNotify: (msg: string) => void;
}

export function ShortsView({
  currentUser,
  shorts,
  onRefresh,
  onUserUpdated,
  onNotify,
}: ShortsViewProps) {
  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});
  const [playingId, setPlayingId] = useState<string | null>(null);

  async function handleUploadShort(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await api.createShort({
      title,
      videoUrl: videoUrl || undefined,
      durationSec: 30,
    });
    setTitle('');
    setVideoUrl('');
    setShowUpload(false);
    await onRefresh();
    onNotify('Short video added to feed.');
  }

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold">Short Videos</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Vertical creator clips · Like, comment, and follow creators
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUpload((v) => !v)}
          className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Upload Short</span>
        </button>
      </div>

      {showUpload && (
        <form
          onSubmit={handleUploadShort}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h3 className="font-display text-sm font-bold">Publish Short Video</h3>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Video title or caption..."
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <label className="block border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-5 text-center cursor-pointer hover:border-teal-600">
            <Video className="w-5 h-5 mx-auto mb-1.5 text-teal-700 dark:text-teal-400" />
            <span className="text-xs text-slate-600 dark:text-slate-300">
              {videoUrl ? 'Video file ready to publish' : 'Select MP4 / WebM short clip (optional for preview)'}
            </span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const uploaded = await api.uploadMedia(f);
                  setVideoUrl(uploaded.url);
                }
              }}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold"
            >
              Publish Short
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {shorts.map((short) => {
          const liked = short.likes.includes(currentUser.id);
          const following = currentUser.following.includes(short.authorId);
          const isPlaying = playingId === short.id;

          return (
            <article
              key={short.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="relative h-80 bg-slate-950">
                {short.videoUrl ? (
                  <video
                    src={short.videoUrl}
                    controls
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <SafeImage
                      src={short.posterUrl}
                      alt={short.title}
                      className={`w-full h-full object-cover transition-transform duration-500 ${
                        isPlaying ? 'scale-105' : ''
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                    <button
                      type="button"
                      onClick={() => setPlayingId(isPlaying ? null : short.id)}
                      aria-label={isPlaying ? 'Pause clip preview' : 'Play clip preview'}
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      <span className="w-14 h-14 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
                        <Play className={`w-6 h-6 ${isPlaying ? 'opacity-50' : 'ml-0.5'}`} />
                      </span>
                    </button>
                  </>
                )}

                <div className="absolute bottom-3 left-3 right-3 text-white pointer-events-none">
                  <p className="text-sm font-semibold line-clamp-2">{short.title}</p>
                  <p className="text-xs text-slate-300 mt-1 tabular-nums">
                    {short.durationSec}s · {formatRelativeTime(short.createdAt)}
                  </p>
                </div>
              </div>

              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SafeImage
                      src={short.authorAvatar}
                      alt={short.authorName}
                      variant="avatar"
                      fallbackLabel={short.authorName}
                      className="w-8 h-8 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{short.authorName}</p>
                      <p className="text-[11px] text-slate-500 truncate">@{short.authorUsername}</p>
                    </div>
                  </div>
                  {short.authorId !== currentUser.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await api.toggleFollow(short.authorId);
                        onUserUpdated(res.me);
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                        following
                          ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          : 'bg-teal-700 text-white'
                      }`}
                    >
                      {following ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                      <span>{following ? 'Following' : 'Follow'}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.toggleLikeShort(short.id);
                      await onRefresh();
                    }}
                    className={`min-h-[38px] px-3 rounded-lg flex items-center gap-1.5 ${
                      liked
                        ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                    <span className="tabular-nums">{short.likes.length}</span>
                  </button>
                  <span className="inline-flex items-center gap-1.5 text-slate-500 tabular-nums">
                    <MessageCircle className="w-4 h-4" />
                    <span>{short.comments.length} comments</span>
                  </span>
                </div>

                {short.comments.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {short.comments.slice(-2).map((c) => (
                      <p key={c.id} className="text-xs text-slate-600 dark:text-slate-300">
                        <strong className="font-semibold text-slate-900 dark:text-white">
                          {c.authorName}:
                        </strong>{' '}
                        {c.text}
                      </p>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const text = (commentMap[short.id] || '').trim();
                    if (!text) return;
                    await api.commentShort(short.id, text);
                    setCommentMap((prev) => ({ ...prev, [short.id]: '' }));
                    await onRefresh();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={commentMap[short.id] || ''}
                    onChange={(e) =>
                      setCommentMap((prev) => ({ ...prev, [short.id]: e.target.value }))
                    }
                    placeholder="Comment on clip..."
                    className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] px-3 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
                  >
                    Post
                  </button>
                </form>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
