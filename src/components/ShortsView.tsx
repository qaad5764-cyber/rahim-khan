import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  LayoutGrid,
  MessageCircle,
  Play,
  Plus,
  Smartphone,
  UserCheck,
  UserPlus,
  Video,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type { ShortVideoItem, UserProfile } from '../types/social';
import { SafeImage } from './BrandAndMedia';

interface ShortsViewProps {
  currentUser: UserProfile;
  shorts: ShortVideoItem[];
  focusedShortId?: string | null;
  onOpenProfile: (userId: string) => void;
  onRefresh: () => Promise<void>;
  onUserUpdated: (user: UserProfile) => void;
  onNotify: (msg: string) => void;
}

export function ShortsView({
  currentUser,
  shorts,
  focusedShortId,
  onOpenProfile,
  onRefresh,
  onUserUpdated,
  onNotify,
}: ShortsViewProps) {
  const [viewMode, setViewMode] = useState<'stage' | 'grid'>('stage');
  const [activeIndex, setActiveIndex] = useState(0);
  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);

  useEffect(() => {
    if (!focusedShortId) return;
    const idx = shorts.findIndex((s) => s.id === focusedShortId);
    if (idx >= 0) {
      setViewMode('stage');
      setActiveIndex(idx);
    }
  }, [focusedShortId, shorts]);

  useEffect(() => {
    if (activeIndex >= shorts.length && shorts.length > 0) {
      setActiveIndex(0);
    }
  }, [shorts.length, activeIndex]);

  useEffect(() => {
    if (viewMode !== 'stage') return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(shorts.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, shorts.length]);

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
    setActiveIndex(0);
    await onRefresh();
    onNotify('Short video published to Shorts feed.');
  }

  const currentShort = shorts[activeIndex];

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold">Short Videos</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Vertical creator clips · Swipe or use Up/Down keys · Like, comment & follow
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('stage')}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                viewMode === 'stage'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Stage</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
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
              {uploadingVideo
                ? 'Uploading video...'
                : videoUrl
                  ? 'Video file uploaded and ready'
                  : 'Select MP4 / WebM short clip (up to 10 MB)'}
            </span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (f.size > 10 * 1024 * 1024) {
                  onNotify('Please select a video smaller than 10 MB.');
                  return;
                }
                setUploadingVideo(true);
                try {
                  const uploaded = await api.uploadMedia(f);
                  setVideoUrl(uploaded.url);
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Video upload failed.');
                } finally {
                  setUploadingVideo(false);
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
              disabled={uploadingVideo}
              className="min-h-[40px] px-4 rounded-xl bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {uploadingVideo ? 'Uploading...' : 'Publish Short'}
            </button>
          </div>
        </form>
      )}

      {shorts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
          No short videos yet. Upload the first clip above.
        </div>
      ) : viewMode === 'stage' && currentShort ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Vertical Video Player Stage */}
          <div
            onTouchStart={(e) => setTouchStartY(e.touches[0]?.clientY ?? null)}
            onTouchEnd={(e) => {
              if (touchStartY === null) return;
              const endY = e.changedTouches[0]?.clientY ?? touchStartY;
              const delta = touchStartY - endY;
              if (delta > 45) setActiveIndex((i) => Math.min(shorts.length - 1, i + 1));
              else if (delta < -45) setActiveIndex((i) => Math.max(0, i - 1));
              setTouchStartY(null);
            }}
            className="md:col-span-7 relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 h-[540px]"
          >
            {currentShort.videoUrl ? (
              <video
                key={currentShort.id}
                src={currentShort.videoUrl}
                poster={currentShort.posterUrl}
                controls
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                className="w-full h-full object-cover"
              />
            ) : (
              <>
                <SafeImage
                  src={currentShort.posterUrl}
                  alt={currentShort.title}
                  className={`w-full h-full object-cover transition-transform duration-500 ${
                    playingId === currentShort.id ? 'scale-105' : ''
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <button
                  type="button"
                  onClick={() =>
                    setPlayingId((prev) => (prev === currentShort.id ? null : currentShort.id))
                  }
                  aria-label="Play or pause preview"
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <span className="w-16 h-16 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
                    <Play
                      className={`w-7 h-7 ${
                        playingId === currentShort.id ? 'opacity-50' : 'ml-0.5'
                      }`}
                    />
                  </span>
                </button>
              </>
            )}

            {/* Overlay Bottom Caption & Creator */}
            <div className="absolute bottom-4 left-4 right-16 text-white space-y-2 pointer-events-none">
              <button
                type="button"
                onClick={() => onOpenProfile(currentShort.authorId)}
                className="flex items-center gap-2 text-left pointer-events-auto"
              >
                <SafeImage
                  src={currentShort.authorAvatar}
                  alt={currentShort.authorName}
                  variant="avatar"
                  fallbackLabel={currentShort.authorName}
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-white/60"
                />
                <div>
                  <p className="text-xs font-bold hover:underline">{currentShort.authorName}</p>
                  <p className="text-[11px] text-slate-300">
                    @{currentShort.authorUsername} · {currentShort.durationSec}s
                  </p>
                </div>
              </button>
              <p className="text-sm font-medium line-clamp-2">{currentShort.title}</p>
            </div>

            {/* Right Floating Step Controls */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-2">
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                aria-label="Previous video"
                className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-40 text-white flex items-center justify-center"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <span className="text-[11px] font-mono text-white text-center tabular-nums bg-black/50 rounded-md py-0.5">
                {activeIndex + 1}/{shorts.length}
              </span>
              <button
                type="button"
                disabled={activeIndex >= shorts.length - 1}
                onClick={() => setActiveIndex((i) => Math.min(shorts.length - 1, i + 1))}
                aria-label="Next video"
                className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-40 text-white flex items-center justify-center"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Right Engagement & Comments Panel */}
          <div className="md:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await api.toggleLikeShort(currentShort.id);
                    await onRefresh();
                  }}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                    currentShort.likes.includes(currentUser.id)
                      ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40'
                      : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      currentShort.likes.includes(currentUser.id) ? 'fill-current' : ''
                    }`}
                  />
                  <span className="tabular-nums">{currentShort.likes.length}</span>
                </button>
                <span className="text-xs text-slate-500 tabular-nums">
                  {currentShort.comments.length} comments
                </span>
              </div>

              {currentShort.authorId !== currentUser.id && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.toggleFollow(currentShort.authorId);
                    onUserUpdated(res.me);
                  }}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                    currentUser.following.includes(currentShort.authorId)
                      ? 'border border-slate-200 dark:border-slate-700'
                      : 'bg-teal-700 text-white'
                  }`}
                >
                  {currentUser.following.includes(currentShort.authorId) ? (
                    <UserCheck className="w-3.5 h-3.5" />
                  ) : (
                    <UserPlus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {currentUser.following.includes(currentShort.authorId) ? 'Following' : 'Follow'}
                  </span>
                </button>
              )}
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto">
              {currentShort.comments.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Be the first to comment on this clip.
                </p>
              ) : (
                currentShort.comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2.5 text-xs">
                    <SafeImage
                      src={c.authorAvatar}
                      alt={c.authorName}
                      variant="avatar"
                      fallbackLabel={c.authorName}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <div>
                      <p className="font-semibold">{c.authorName}</p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{c.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const text = (commentMap[currentShort.id] || '').trim();
                if (!text) return;
                await api.commentShort(currentShort.id, text);
                setCommentMap((prev) => ({ ...prev, [currentShort.id]: '' }));
                await onRefresh();
              }}
              className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800"
            >
              <input
                type="text"
                value={commentMap[currentShort.id] || ''}
                onChange={(e) =>
                  setCommentMap((prev) => ({ ...prev, [currentShort.id]: e.target.value }))
                }
                placeholder="Write a comment..."
                className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <button
                type="submit"
                className="min-h-[40px] px-3.5 rounded-xl bg-teal-700 text-white text-xs font-semibold"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {shorts.map((short, idx) => {
            const liked = short.likes.includes(currentUser.id);
            const following = currentUser.following.includes(short.authorId);

            return (
              <article
                key={short.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="relative h-72 bg-slate-950">
                  {short.videoUrl ? (
                    <video
                      src={short.videoUrl}
                      poster={short.posterUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <SafeImage
                        src={short.posterUrl}
                        alt={short.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                      <button
                        type="button"
                        onClick={() => {
                          setActiveIndex(idx);
                          setViewMode('stage');
                        }}
                        aria-label={`Open ${short.title} in vertical stage`}
                        className="absolute inset-0 flex items-center justify-center"
                      >
                        <span className="w-14 h-14 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
                          <Play className="w-6 h-6 ml-0.5" />
                        </span>
                      </button>
                    </>
                  )}

                  {!short.videoUrl && (
                    <div className="absolute bottom-3 left-3 right-3 text-white pointer-events-none">
                      <p className="text-sm font-semibold line-clamp-2">{short.title}</p>
                      <p className="text-xs text-slate-300 mt-1 tabular-nums">
                        {short.durationSec}s · {formatRelativeTime(short.createdAt)}
                      </p>
                    </div>
                  )}
                </div>

                {short.videoUrl && (
                  <div className="px-4 pt-3">
                    <p className="text-sm font-semibold line-clamp-1">{short.title}</p>
                  </div>
                )}

                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(short.authorId)}
                      className="flex items-center gap-2.5 min-w-0 text-left group"
                    >
                      <SafeImage
                        src={short.authorAvatar}
                        alt={short.authorName}
                        variant="avatar"
                        fallbackLabel={short.authorName}
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate group-hover:text-teal-700 dark:group-hover:text-teal-400">
                          {short.authorName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          @{short.authorUsername}
                        </p>
                      </div>
                    </button>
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
                        {following ? (
                          <UserCheck className="w-3.5 h-3.5" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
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
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
