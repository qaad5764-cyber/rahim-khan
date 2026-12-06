import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  CheckCheck,
  Flag,
  Image as ImageIcon,
  Mic,
  Pause,
  Phone,
  Play,
  Send,
  Square,
  Users,
  Video,
  X,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import {
  claimExclusiveMedia,
  getLatestMediaClaimToken,
  pauseAllNonCallMedia,
} from '../lib/mediaPlayerSync';
import type { ChatMessage, ConversationItem, UserProfile } from '../types/social';
import { SafeImage } from './BrandAndMedia';

function formatAudioClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function VoiceNotePlayer({ src, mine }: { src: string; mine: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState<1 | 1.5 | 2>(1);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = rate;
  }, [rate]);

  async function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      const token = claimExclusiveMedia(el);
      try {
        await el.play();
        if (getLatestMediaClaimToken() !== token) {
          el.pause();
          setPlaying(false);
        }
      } catch {
        setPlaying(false);
      }
    } else {
      el.pause();
    }
  }

  function cycleRate() {
    setRate((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  }

  const maxDuration = duration > 0 && Number.isFinite(duration) ? duration : 1;

  return (
    <div
      className={`flex items-center gap-2.5 min-w-[210px] sm:min-w-[240px] px-2.5 py-1.5 rounded-xl ${
        mine ? 'bg-teal-800/70 text-white' : 'bg-slate-100 dark:bg-slate-900/70 text-slate-900 dark:text-slate-100'
      }`}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => {
          if (audioRef.current) claimExclusiveMedia(audioRef.current);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        className="hidden"
      />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
          mine
            ? 'bg-white text-teal-800 hover:bg-teal-50'
            : 'bg-teal-700 text-white hover:bg-teal-800'
        }`}
      >
        {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        <input
          type="range"
          min={0}
          max={maxDuration}
          step={0.05}
          value={Math.min(currentTime, maxDuration)}
          onChange={(e) => {
            const next = Number(e.target.value);
            if (audioRef.current && Number.isFinite(next)) {
              audioRef.current.currentTime = next;
              setCurrentTime(next);
            }
          }}
          aria-label="Seek voice note"
          className={`w-full h-1.5 rounded-lg cursor-pointer ${
            mine ? 'accent-white' : 'accent-teal-700'
          }`}
        />
        <div className="flex items-center justify-between text-[10px] tabular-nums opacity-85">
          <span>{formatAudioClock(playing || currentTime > 0 ? currentTime : duration)}</span>
          <button
            type="button"
            onClick={cycleRate}
            className={`px-1.5 py-0.5 rounded font-semibold ${
              mine ? 'bg-teal-900/80 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            {rate}x
          </button>
        </div>
      </div>
    </div>
  );
}

interface MessagesViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  initialChatUserId?: string | null;
  onClearInitialChat?: () => void;
  onOpenProfile: (userId: string) => void;
  onStartCall: (targetUser: UserProfile, type: 'audio' | 'video') => void;
  onUserUpdated: (user: UserProfile) => void;
  onNotify: (msg: string) => void;
}

export function MessagesView({
  currentUser,
  users,
  initialChatUserId,
  onClearInitialChat,
  onOpenProfile,
  onStartCall,
  onUserUpdated,
  onNotify,
}: MessagesViewProps) {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  async function toggleVoiceRecording() {
    if (!selectedId) return;
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify('Voice recording is unavailable in this browser.');
      return;
    }
    try {
      pauseAllNonCallMedia();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        try {
          const uploaded = await api.uploadMedia(blob);
          await api.sendMessage(selectedId, { text: '', audioUrl: uploaded.url });
          await loadMessages(selectedId);
          await loadConversations();
        } catch (err) {
          onNotify(err instanceof Error ? err.message : 'Failed to send voice note.');
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      onNotify('Microphone permission denied.');
    }
  }

  async function loadConversations() {
    const res = await api.listConversations();
    setConversations(res.conversations);
    if (!selectedId && res.conversations.length > 0) {
      setSelectedId(res.conversations[0].id);
    }
  }

  async function loadMessages(convId: string) {
    if (!convId) return;
    const res = await api.listMessages(convId);
    setMessages(res.messages);
  }

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (!initialChatUserId) return;
    handleStartDirectChat(initialChatUserId).finally(() => {
      onClearInitialChat?.();
    });
  }, [initialChatUserId]);

  useEffect(() => {
    if (!selectedId) return;
    loadMessages(selectedId);
    const timer = setInterval(() => {
      loadMessages(selectedId);
      loadConversations();
    }, 3500);
    return () => clearInterval(timer);
  }, [selectedId]);

  const selectedConv = conversations.find((c) => c.id === selectedId);
  const otherUsers = users.filter((u) => u.id !== currentUser.id);

  function getConversationLabel(conv: ConversationItem): { name: string; avatar?: string; peer?: UserProfile } {
    if (conv.isGroup) {
      return { name: conv.title || 'Group Conversation' };
    }
    const peerId = conv.participantIds.find((id) => id !== currentUser.id);
    const peer = users.find((u) => u.id === peerId);
    return {
      name: peer?.name || 'Direct Chat',
      avatar: peer?.avatarUrl,
      peer,
    };
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || (!text.trim() && !imageUrl)) return;
    try {
      await api.sendMessage(selectedId, { text, imageUrl: imageUrl || undefined });
      setText('');
      setImageUrl('');
      await loadMessages(selectedId);
      await loadConversations();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to send message.');
    }
  }

  async function handleStartDirectChat(peerId: string) {
    const res = await api.createConversation({ participantIds: [peerId], isGroup: false });
    await loadConversations();
    setSelectedId(res.conversation.id);
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (selectedMembers.length === 0) return;
    const res = await api.createConversation({
      participantIds: selectedMembers,
      title: groupTitle || 'Community Group',
      isGroup: true,
    });
    setShowNewGroup(false);
    setGroupTitle('');
    setSelectedMembers([]);
    await loadConversations();
    setSelectedId(res.conversation.id);
  }

  const activeMeta = selectedConv ? getConversationLabel(selectedConv) : null;
  const isPeerBlocked = activeMeta?.peer
    ? currentUser.blockedUsers.includes(activeMeta.peer.id)
    : false;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[580px]">
      {/* Conversations List */}
      <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold">Messages</h2>
          <button
            type="button"
            onClick={() => setShowNewGroup(true)}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5" />
            <span>New Group</span>
          </button>
        </div>

        <div className="p-3 border-b border-slate-100 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
            Start direct chat
          </p>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {otherUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => handleStartDirectChat(u.id)}
                className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs"
              >
                <SafeImage
                  src={u.avatarUrl}
                  alt={u.name}
                  variant="avatar"
                  fallbackLabel={u.name}
                  className="w-5 h-5 rounded-full object-cover"
                />
                <span className="truncate max-w-[90px]">{u.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {conversations.map((conv) => {
            const meta = getConversationLabel(conv);
            const active = conv.id === selectedId;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => setSelectedId(conv.id)}
                className={`w-full p-3.5 text-left flex items-center gap-3 transition-colors ${
                  active
                    ? 'bg-teal-50/70 dark:bg-teal-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                {conv.isGroup ? (
                  <div className="w-10 h-10 rounded-full bg-teal-700 text-white flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                ) : (
                  <SafeImage
                    src={meta.avatar}
                    alt={meta.name}
                    variant="avatar"
                    fallbackLabel={meta.name}
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{meta.name}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                      {formatRelativeTime(conv.lastMessageAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {conv.lastMessageText}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Active Chat Thread */}
      <section className="md:col-span-8 flex flex-col">
        {selectedConv && activeMeta ? (
          <>
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              {activeMeta.peer ? (
                <button
                  type="button"
                  onClick={() => onOpenProfile(activeMeta.peer!.id)}
                  className="min-w-0 flex items-center gap-2.5 text-left group"
                >
                  <SafeImage
                    src={activeMeta.peer.avatarUrl}
                    alt={activeMeta.peer.name}
                    variant="avatar"
                    fallbackLabel={activeMeta.peer.name}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold truncate group-hover:text-teal-700 dark:group-hover:text-teal-400">
                      {activeMeta.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      @{activeMeta.peer.username} · View ID
                    </p>
                  </div>
                </button>
              ) : (
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold truncate">{activeMeta.name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedConv.isGroup
                      ? `${selectedConv.participantIds.length} participants`
                      : 'Direct message'}
                  </p>
                </div>
              )}
              {activeMeta.peer && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartCall(activeMeta.peer!, 'audio')}
                    aria-label="Start audio call"
                    className="min-w-[40px] min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Phone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCall(activeMeta.peer!, 'video')}
                    aria-label="Start video call"
                    className="min-w-[40px] min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Video className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.toggleBlock(activeMeta.peer!.id);
                      onUserUpdated(res.me);
                      onNotify(res.blocked ? 'User blocked.' : 'User unblocked.');
                    }}
                    aria-label={isPeerBlocked ? 'Unblock user' : 'Block user'}
                    title={isPeerBlocked ? 'Unblock user' : 'Block user'}
                    className={`min-w-[40px] min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center ${
                      isPeerBlocked ? 'text-red-600 bg-red-50 dark:bg-red-950/30' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.submitReport({
                        targetType: 'user',
                        targetId: activeMeta.peer!.id,
                        targetSummary: activeMeta.peer!.name,
                        reason: 'Reported from direct chat',
                      });
                      onNotify('User reported to moderation team.');
                    }}
                    aria-label="Report user"
                    className="min-w-[40px] min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[400px] bg-slate-50/50 dark:bg-slate-950/30">
              {messages.map((m) => {
                const mine = m.senderId === currentUser.id;
                const sender = users.find((u) => u.id === m.senderId);
                const readByOther = m.readBy.some((id) => id !== currentUser.id);
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    {!mine && selectedConv.isGroup && (
                      <span className="text-[11px] text-slate-500 mb-1">{sender?.name || 'Member'}</span>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm space-y-2 ${
                        mine
                          ? 'bg-teal-700 text-white'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {m.imageUrl && (
                        <SafeImage
                          src={m.imageUrl}
                          alt="Shared attachment"
                          className="rounded-xl max-h-52 object-cover"
                        />
                      )}
                      {m.audioUrl && <VoiceNotePlayer src={m.audioUrl} mine={mine} />}
                      {m.text && <p className="leading-relaxed">{m.text}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-400 tabular-nums">
                      <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {mine && (
                        <span className="inline-flex items-center gap-0.5">
                          <CheckCheck className={`w-3.5 h-3.5 ${readByOther ? 'text-teal-500' : 'text-slate-400'}`} />
                          <span>{readByOther ? 'Read' : 'Sent'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSend} className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
              {imageUrl && (
                <div className="relative inline-block">
                  <SafeImage src={imageUrl} alt="Pending upload" className="h-20 rounded-lg object-cover" />
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <label className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0">
                  <ImageIcon className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const uploaded = await api.uploadMedia(file);
                        setImageUrl(uploaded.url);
                      }
                    }}
                  />
                </label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={isPeerBlocked ? 'Unblock user to send messages' : 'Write a message...'}
                  disabled={isPeerBlocked}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="button"
                  disabled={isPeerBlocked}
                  onClick={toggleVoiceRecording}
                  aria-label={recording ? 'Stop and send voice note' : 'Record voice note'}
                  title={recording ? 'Stop & send voice note' : 'Record voice note'}
                  className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                    recording
                      ? 'bg-red-600 border-red-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {recording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-4 h-4" />}
                </button>
                <button
                  type="submit"
                  disabled={isPeerBlocked || (!text.trim() && !imageUrl)}
                  className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
            Select a conversation or start a direct chat.
          </div>
        )}
      </section>

      {showNewGroup && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateGroup}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="font-display text-base font-bold">Create Group Conversation</h3>
            <input
              type="text"
              required
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="Group title (e.g. Flutter Builders)"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {otherUsers.map((u) => {
                const checked = selectedMembers.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedMembers((prev) =>
                          checked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                        )
                      }
                    />
                    <span className="text-sm font-medium">{u.name}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewGroup(false)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={selectedMembers.length === 0}
                className="min-h-[40px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold"
              >
                Create Group
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
