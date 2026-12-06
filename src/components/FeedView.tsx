import React, { useState } from 'react';
import {
  Bookmark,
  Edit3,
  Flag,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  Search,
  Share2,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type { PostItem, StoryItem, UserProfile } from '../types/social';
import { SafeImage } from './BrandAndMedia';

interface FeedViewProps {
  currentUser: UserProfile;
  posts: PostItem[];
  stories: StoryItem[];
  externalSearchQuery?: string;
  onOpenProfile: (userId: string) => void;
  onRefresh: () => Promise<void>;
  onUserUpdated: (user: UserProfile) => void;
  onNotify: (msg: string) => void;
}

export function FeedView({
  currentUser,
  posts,
  stories,
  externalSearchQuery = '',
  onOpenProfile,
  onRefresh,
  onUserUpdated,
  onNotify,
}: FeedViewProps) {
  const [feedFilter, setFeedFilter] = useState<'all' | 'friends' | 'videos' | 'saved'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  React.useEffect(() => {
    if (externalSearchQuery) {
      setSearchQuery(externalSearchQuery);
    }
  }, [externalSearchQuery]);
  const [composerText, setComposerText] = useState('');
  const [composerMedia, setComposerMedia] = useState<string>('');
  const [composerMediaType, setComposerMediaType] = useState<'image' | 'video'>('image');
  const [visibility, setVisibility] = useState<'public' | 'friends'>('public');
  const [submitting, setSubmitting] = useState(false);

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});

  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [showStoryComposer, setShowStoryComposer] = useState(false);
  const [storyImage, setStoryImage] = useState('');
  const [storyCaption, setStoryCaption] = useState('');

  const [reportTarget, setReportTarget] = useState<PostItem | null>(null);
  const [reportReason, setReportReason] = useState('');

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>, target: 'post' | 'story') {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      onNotify('Please select a file smaller than 10 MB.');
      return;
    }
    try {
      const uploaded = await api.uploadMedia(file);
      if (target === 'post') {
        setComposerMedia(uploaded.url);
        setComposerMediaType(uploaded.mime.startsWith('video/') ? 'video' : 'image');
      } else {
        setStoryImage(uploaded.url);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.');
    }
  }

  async function handlePublishPost(e: React.FormEvent) {
    e.preventDefault();
    if (!composerText.trim() && !composerMedia) return;
    setSubmitting(true);
    try {
      await api.createPost({
        content: composerText,
        mediaUrl: composerMedia || undefined,
        mediaType: composerMedia ? composerMediaType : undefined,
        visibility,
      });
      setComposerText('');
      setComposerMedia('');
      await onRefresh();
      onNotify('Post published.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublishStory(e: React.FormEvent) {
    e.preventDefault();
    if (!storyImage) return;
    try {
      await api.createStory({ imageUrl: storyImage, caption: storyCaption });
      setStoryImage('');
      setStoryCaption('');
      setShowStoryComposer(false);
      await onRefresh();
      onNotify('Story added (expires in 24 hours).');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not publish story.');
    }
  }

  async function handleOpenStory(story: StoryItem) {
    setActiveStory(story);
    if (!story.viewedBy.includes(currentUser.id)) {
      await api.markStoryViewed(story.id);
      await onRefresh();
    }
  }

  async function handleSaveEdit(postId: string) {
    if (!editingText.trim()) return;
    try {
      await api.updatePost(postId, editingText);
      setEditingPostId(null);
      await onRefresh();
      onNotify('Post updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update post.');
    }
  }

  async function handleDeletePost(postId: string) {
    try {
      await api.deletePost(postId);
      await onRefresh();
      onNotify('Post deleted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete post.');
    }
  }

  async function handleComment(postId: string, e: React.FormEvent) {
    e.preventDefault();
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    await api.commentPost(postId, text);
    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));
    await onRefresh();
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    await api.submitReport({
      targetType: 'post',
      targetId: reportTarget.id,
      targetSummary: reportTarget.content.slice(0, 120) || 'Media post',
      reason: reportReason,
    });
    setReportTarget(null);
    setReportReason('');
    onNotify('Report submitted for admin review.');
  }

  return (
    <div className="space-y-6">
      {/* 24-Hour Stories Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-sm font-bold">24-Hour Stories</h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stories.length} active
          </span>
        </div>
        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setShowStoryComposer(true)}
            className="shrink-0 w-24 h-36 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-600 dark:hover:border-teal-400 flex flex-col items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors"
          >
            <span className="w-9 h-9 rounded-full bg-teal-700 text-white flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </span>
            <span>Add Story</span>
          </button>

          {stories.map((story) => {
            const seen = story.viewedBy.includes(currentUser.id);
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => handleOpenStory(story)}
                className="relative shrink-0 w-24 h-36 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 group text-left"
              >
                <SafeImage
                  src={story.imageUrl}
                  alt={story.authorName}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div
                  className={`absolute top-2 left-2 w-7 h-7 rounded-full overflow-hidden ring-2 ${
                    seen ? 'ring-slate-400' : 'ring-teal-400'
                  }`}
                >
                  <SafeImage
                    src={story.authorAvatar}
                    alt={story.authorName}
                    variant="avatar"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="absolute bottom-2 left-2 right-2 text-[11px] font-medium text-white truncate">
                  {story.authorName}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Post Composer */}
      <form
        onSubmit={handlePublishPost}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          <SafeImage
            src={currentUser.avatarUrl}
            alt={currentUser.name}
            variant="avatar"
            fallbackLabel={currentUser.name}
            className="w-10 h-10 rounded-full object-cover shrink-0"
          />
          <textarea
            rows={3}
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            placeholder={`Share an update with the community, ${currentUser.name.split(' ')[0]}...`}
            className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        {composerMedia && (
          <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
            {composerMediaType === 'video' ? (
              <video src={composerMedia} controls playsInline className="w-full max-h-72 bg-black" />
            ) : (
              <SafeImage src={composerMedia} alt="Selected upload" className="w-full max-h-72 object-cover" />
            )}
            <button
              type="button"
              onClick={() => setComposerMedia('')}
              aria-label="Remove attachment"
              className="absolute top-2 right-2 min-w-[36px] min-h-[36px] rounded-full bg-black/70 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <label className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-2 cursor-pointer">
              <ImageIcon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Photo</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelect(e, 'post')}
              />
            </label>
            <label className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-2 cursor-pointer">
              <Video className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Video</span>
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => handleFileSelect(e, 'post')}
              />
            </label>
            <select
              aria-label="Post audience"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'friends')}
              className="min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
            >
              <option value="public">Public</option>
              <option value="friends">Friends Only</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting || (!composerText.trim() && !composerMedia)}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            {submitting ? 'Posting...' : 'Publish Post'}
          </button>
        </div>
      </form>

      {/* Feed Filter & Search Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All Posts' },
              { id: 'friends', label: 'Friends' },
              { id: 'videos', label: 'Videos' },
              { id: 'saved', label: 'Saved' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFeedFilter(tab.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                feedFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search posts or authors..."
            className="w-full min-h-[36px] pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          />
        </div>
      </div>

      {/* Feed List */}
      {(() => {
        const savedSet = new Set(currentUser.savedPosts || []);
        const q = searchQuery.trim().toLowerCase();
        const visiblePosts = posts.filter((p) => {
          if (feedFilter === 'friends' && p.authorId !== currentUser.id && !currentUser.friends.includes(p.authorId)) {
            return false;
          }
          if (feedFilter === 'videos' && p.mediaType !== 'video') {
            return false;
          }
          if (feedFilter === 'saved' && !savedSet.has(p.id)) {
            return false;
          }
          if (!q) return true;
          return (
            p.content.toLowerCase().includes(q) ||
            p.authorName.toLowerCase().includes(q) ||
            p.authorUsername.toLowerCase().includes(q)
          );
        });

        if (visiblePosts.length === 0) {
          return (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
              No matching posts found.
            </div>
          );
        }

        return (
        <div className="space-y-5">
          {visiblePosts.map((post) => {
            const isLiked = post.likes.includes(currentUser.id);
            const isSaved = savedSet.has(post.id);
            const canModify = post.authorId === currentUser.id || currentUser.role === 'admin';
            const showComments = Boolean(expandedComments[post.id]);

            return (
              <article
                key={post.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(post.authorId)}
                    className="flex items-center gap-3 min-w-0 text-left group"
                  >
                    <SafeImage
                      src={post.authorAvatar}
                      alt={post.authorName}
                      variant="avatar"
                      fallbackLabel={post.authorName}
                      className="w-10 h-10 rounded-full object-cover shrink-0 ring-2 ring-transparent group-hover:ring-teal-500 transition-all"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold truncate group-hover:text-teal-700 dark:group-hover:text-teal-400">
                        {post.authorName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        <span>@{post.authorUsername}</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>{formatRelativeTime(post.createdAt)}</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>{post.visibility === 'friends' ? 'Friends' : 'Public'}</span>
                        {post.updatedAt ? ' · Edited' : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {canModify && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPostId(post.id);
                            setEditingText(post.content);
                          }}
                          aria-label="Edit post"
                          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          aria-label="Delete post"
                          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {post.authorId !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => setReportTarget(post)}
                        aria-label="Report post"
                        className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="px-4 sm:px-5 pb-4 space-y-3">
                  {editingPostId === post.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-sm"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(post.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPostId(null)}
                          className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    post.content && (
                      <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                        {post.content}
                      </p>
                    )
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

                {/* Action Bar */}
                <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await api.toggleLikePost(post.id);
                        await onRefresh();
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        isLiked
                          ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{post.likes.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span className="tabular-nums">{post.comments.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await api.sharePost(post.id);
                        await onRefresh();
                        onNotify('Post shared to community feed counter.');
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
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
                    aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      isSaved
                        ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>
                </div>

                {/* Comments Drawer */}
                {showComments && (
                  <div className="px-4 sm:px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-3">
                    {post.comments.map((c) => (
                      <div key={c.id} className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(c.authorId)}
                          className="shrink-0 mt-0.5"
                        >
                          <SafeImage
                            src={c.authorAvatar}
                            alt={c.authorName}
                            variant="avatar"
                            fallbackLabel={c.authorName}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs">
                            <button
                              type="button"
                              onClick={() => onOpenProfile(c.authorId)}
                              className="font-semibold hover:text-teal-700 dark:hover:text-teal-400 hover:underline"
                            >
                              {c.authorName}
                            </button>
                            <span aria-hidden="true" className="mx-1.5 text-slate-400">·</span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {formatRelativeTime(c.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">{c.text}</p>
                        </div>
                      </div>
                    ))}

                    <form onSubmit={(e) => handleComment(post.id, e)} className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={commentInputs[post.id] || ''}
                        onChange={(e) =>
                          setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder="Write a comment..."
                        className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <button
                        type="submit"
                        className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Reply
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        );
      })()}

      {/* Story Viewer Modal */}
      {activeStory && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md rounded-2xl overflow-hidden bg-slate-900 border border-slate-700">
            <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const id = activeStory.authorId;
                  setActiveStory(null);
                  onOpenProfile(id);
                }}
                className="flex items-center gap-2.5 text-white text-left"
              >
                <SafeImage
                  src={activeStory.authorAvatar}
                  alt={activeStory.authorName}
                  variant="avatar"
                  className="w-8 h-8 rounded-full object-cover"
                />
                <div>
                  <p className="text-xs font-bold hover:underline">{activeStory.authorName}</p>
                  <p className="text-[11px] text-slate-300">
                    {formatRelativeTime(activeStory.createdAt)} · 24h story
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                aria-label="Close story"
                className="min-w-[40px] min-h-[40px] rounded-full bg-black/50 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <SafeImage
              src={activeStory.imageUrl}
              alt={activeStory.caption || activeStory.authorName}
              className="w-full h-[520px] object-cover"
            />
            {activeStory.caption && (
              <div className="p-4 bg-gradient-to-t from-black via-black/80 to-transparent text-white text-sm">
                {activeStory.caption}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Story Modal */}
      {showStoryComposer && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handlePublishStory}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Add 24-Hour Story</h3>
              <button
                type="button"
                onClick={() => setShowStoryComposer(false)}
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center cursor-pointer hover:border-teal-600">
              {storyImage ? (
                <SafeImage src={storyImage} alt="Story preview" className="w-full h-56 object-cover rounded-lg" />
              ) : (
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Choose an image from your device
                </span>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileSelect(e, 'story')}
              />
            </label>
            <input
              type="text"
              value={storyCaption}
              onChange={(e) => setStoryCaption(e.target.value)}
              placeholder="Write a short caption..."
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStoryComposer(false)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!storyImage}
                className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold"
              >
                Share Story
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Post Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-display text-base font-bold">Report Post</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reporting content by {reportTarget.authorName}. Administrators will review this item.
            </p>
            <textarea
              required
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explain why this post violates community guidelines..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
