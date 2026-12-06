import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  RefreshCw,
  Search,
  SwitchCamera,
  UserCheck,
  UserPlus,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import { pauseAllNonCallMedia } from '../lib/mediaPlayerSync';
import {
  sendWsPacket,
  subscribeRealtimeWs,
  unlockSharedAudioContext,
} from '../lib/realtimeWs';
import {
  playRelayedAudioChunk,
  startMicRelayCapture,
  startVideoRelayCapture,
} from '../lib/wsCallMediaRelay';
import type { CallLogItem, FriendRequestItem, UserProfile } from '../types/social';
import { SafeImage } from './BrandAndMedia';

interface PeopleViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  requests: FriendRequestItem[];
  onlineUserIds?: string[];
  onOpenProfile: (userId: string) => void;
  onOpenChat: (userId: string) => void;
  onRefresh: () => Promise<void>;
  onUserUpdated: (user: UserProfile) => void;
  onStartCall: (targetUser: UserProfile, type: 'audio' | 'video') => void;
  onNotify: (msg: string) => void;
}

export function PeopleView({
  currentUser,
  users,
  requests,
  onlineUserIds = [],
  onOpenProfile,
  onOpenChat,
  onRefresh,
  onUserUpdated,
  onStartCall,
  onNotify,
}: PeopleViewProps) {
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const incoming = requests.filter((r) => r.toUserId === currentUser.id && r.status === 'pending');
  const outgoingIds = new Set(
    requests.filter((r) => r.fromUserId === currentUser.id && r.status === 'pending').map((r) => r.toUserId)
  );

  const filtered = users
    .filter((u) => u.id !== currentUser.id)
    .filter((u) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.location.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const aOnline = onlineUserIds.includes(a.id) ? 1 : 0;
      const bOnline = onlineUserIds.includes(b.id) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  return (
    <div className="space-y-6">
      {incoming.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-sm font-bold">
            Incoming Friend Requests · <span className="tabular-nums">{incoming.length}</span>
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {incoming.map((req) => {
              const sender = users.find((u) => u.id === req.fromUserId);
              if (!sender) return null;
              return (
                <div key={req.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(sender.id)}
                    className="flex items-center gap-3 text-left group"
                  >
                    <SafeImage
                      src={sender.avatarUrl}
                      alt={sender.name}
                      variant="avatar"
                      fallbackLabel={sender.name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    <div>
                      <p className="text-sm font-semibold group-hover:text-teal-700 dark:group-hover:text-teal-400">
                        {sender.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        @{sender.username} · {formatRelativeTime(req.createdAt)}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await api.respondFriendRequest(req.id, 'accept');
                        onUserUpdated(res.me);
                        await onRefresh();
                        onNotify(`You and ${sender.name} are now friends.`);
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.respondFriendRequest(req.id, 'reject');
                        await onRefresh();
                        onNotify('Friend request declined.');
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">People & Connections</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Search users, send friend requests, follow creators, or start a call
            </p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, @username, city..."
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={refreshing}
              onClick={async () => {
                setRefreshing(true);
                try {
                  await onRefresh();
                  onNotify('People list updated.');
                } finally {
                  setRefreshing(false);
                }
              }}
              aria-label="Refresh people list"
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-2">
          Naye accounts sab se upar dikhte hain. Agar dost abhi join hua ho to <strong>Refresh</strong> dabayein, aur yaqeen karein ke aap aur aapka dost dono ek hi <strong>Shared App Link</strong> par open hain.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((user) => {
            const isFriend = currentUser.friends.includes(user.id);
            const isFollowing = currentUser.following.includes(user.id);
            const isPending = outgoingIds.has(user.id);

            return (
              <div
                key={user.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
              >
                <button
                  type="button"
                  onClick={() => onOpenProfile(user.id)}
                  className="flex items-start gap-3 text-left group"
                >
                  <div className="relative shrink-0">
                    <SafeImage
                      src={user.avatarUrl}
                      alt={user.name}
                      variant="avatar"
                      fallbackLabel={user.name}
                      className="w-12 h-12 rounded-full object-cover ring-2 ring-transparent group-hover:ring-teal-500 transition-all"
                    />
                    {onlineUserIds.includes(user.id) && (
                      <span
                        title="Online now"
                        className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold truncate group-hover:text-teal-700 dark:group-hover:text-teal-400">
                      {user.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      @{user.username} · {onlineUserIds.includes(user.id) ? 'Online' : user.location}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2">
                      {user.bio}
                    </p>
                  </div>
                </button>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {isFriend ? (
                    <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 inline-flex items-center gap-1 mr-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Friends</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={async () => {
                        await api.sendFriendRequest(user.id);
                        await onRefresh();
                        onNotify(`Friend request sent to ${user.name}.`);
                      }}
                      className="min-h-[36px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{isPending ? 'Requested' : 'Add Friend'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.toggleFollow(user.id);
                      onUserUpdated(res.me);
                      await onRefresh();
                    }}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenProfile(user.id)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold"
                  >
                    View ID
                  </button>

                  <div className="flex items-center gap-1 ml-auto">
                    <button
                      type="button"
                      onClick={() => onOpenChat(user.id)}
                      aria-label={`Message ${user.name}`}
                      title="Message"
                      className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(user, 'audio')}
                      aria-label={`Voice call ${user.name}`}
                      title="Voice Call"
                      className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Phone className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(user, 'video')}
                      aria-label={`Video call ${user.name}`}
                      title="Video Call"
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center"
                    >
                      <Video className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

interface CallsViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  calls: CallLogItem[];
  onlineUserIds?: string[];
  onOpenProfile: (userId: string) => void;
  onStartCall: (targetUser: UserProfile, type: 'audio' | 'video') => void;
}

export function CallsHistoryView({
  currentUser,
  users,
  calls,
  onlineUserIds = [],
  onOpenProfile,
  onStartCall,
}: CallsViewProps) {
  const [callQuery, setCallQuery] = useState('');
  const q = callQuery.trim().toLowerCase();

  const peers = users
    .filter((u) => u.id !== currentUser.id && !u.suspended)
    .filter((u) => {
      if (!q) return true;
      return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      const aOnline = onlineUserIds.includes(a.id) ? 1 : 0;
      const bOnline = onlineUserIds.includes(b.id) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">Audio &amp; Video Calling</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Green dot wale contacts abhi online hain — Voice ya Video icon dabakar live call karein.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={callQuery}
              onChange={(e) => setCallQuery(e.target.value)}
              placeholder="Search contact to call..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {peers.map((u) => {
            const online = onlineUserIds.includes(u.id);
            return (
              <div
                key={u.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => onOpenProfile(u.id)}
                  className="flex items-center gap-2.5 min-w-0 text-left group"
                >
                  <div className="relative shrink-0">
                    <SafeImage
                      src={u.avatarUrl}
                      alt={u.name}
                      variant="avatar"
                      fallbackLabel={u.name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    {online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate group-hover:text-teal-700 dark:group-hover:text-teal-400">
                      {u.name}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {online ? 'Online now' : `@${u.username}`}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartCall(u, 'audio')}
                    aria-label={`Audio call ${u.name}`}
                    className="min-w-[36px] min-h-[36px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-700 hover:text-white flex items-center justify-center transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 hover:text-inherit" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCall(u, 'video')}
                    aria-label={`Video call ${u.name}`}
                    className="min-w-[36px] min-h-[36px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center transition-colors"
                  >
                    <Video className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
          <p className="font-semibold text-slate-900 dark:text-white">
            Live Call &amp; Video Call kaise karein?
          </p>
          <p>
            Jis friend ko call karni ho unka account unke mobile ya browser par khula hona chahiye (green dot nazar aayega). Phone ya Video button dabayein — saamne wali screen par ringtone bajegi aur Answer karte hi live audio/video chal jayegi.
          </p>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-sm font-bold">Recent Call History</h3>
        {calls.length === 0 ? (
          <p className="text-xs text-slate-500">No calls recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {calls.map((c) => {
              const peerId = c.callerId === currentUser.id ? c.calleeId : c.callerId;
              const peerObj = users.find((u) => u.id === peerId);
              const displayName = peerObj?.name || c.calleeName;
              const displayAvatar = peerObj?.avatarUrl || c.calleeAvatar;
              return (
                <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => peerObj && onOpenProfile(peerObj.id)}
                    className="flex items-center gap-3 min-w-0 text-left"
                  >
                    <SafeImage
                      src={displayAvatar}
                      alt={displayName}
                      variant="avatar"
                      fallbackLabel={displayName}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{displayName}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {c.callerId === currentUser.id ? 'Outgoing' : 'Incoming'} ·{' '}
                        {c.callType === 'video' ? 'Video call' : 'Voice call'} · {c.status}
                        {c.durationSec > 0 ? ` · ${c.durationSec}s` : ''} ·{' '}
                        {formatRelativeTime(c.createdAt)}
                      </p>
                    </div>
                  </button>
                  {peerObj && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onStartCall(peerObj, 'audio')}
                        aria-label={`Voice call ${displayName}`}
                        className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
                      >
                        <Phone className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(peerObj, 'video')}
                        aria-label={`Video call ${displayName}`}
                        className="min-w-[34px] min-h-[34px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center"
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export interface WebRtcSignalEvent {
  seq?: number;
  callId: string;
  signalType: 'offer' | 'answer' | 'ice' | 'hangup' | 'decline';
  callType: 'audio' | 'video';
  fromUser: UserProfile;
  payload?: unknown;
}

let activeToneCtx: AudioContext | null = null;

function stopSoftTone() {
  if (activeToneCtx) {
    activeToneCtx.close().catch(() => {});
    activeToneCtx = null;
  }
}

function playSoftTone(freq1: number, freq2: number) {
  try {
    stopSoftTone();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    activeToneCtx = ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq1, ctx.currentTime);
    osc.frequency.setValueAtTime(freq2, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
    setTimeout(() => {
      if (activeToneCtx === ctx) activeToneCtx = null;
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // ignore autoplay restriction
  }
}

interface IncomingCallModalProps {
  caller: UserProfile;
  callType: 'audio' | 'video';
  onAccept: (mode?: 'audio' | 'video') => void;
  onDecline: () => void;
}

export function IncomingCallModal({
  caller,
  callType,
  onAccept,
  onDecline,
}: IncomingCallModalProps) {
  useEffect(() => {
    pauseAllNonCallMedia();
    playSoftTone(523.25, 659.25);
    try {
      navigator.vibrate?.([280, 140, 280]);
    } catch {
      // ignore unsupported vibrate
    }
    const ring = setInterval(() => {
      playSoftTone(523.25, 659.25);
      try {
        navigator.vibrate?.([280, 140, 280]);
      } catch {
        // ignore unsupported vibrate
      }
    }, 2200);
    return () => {
      clearInterval(ring);
      stopSoftTone();
      try {
        navigator.vibrate?.(0);
      } catch {
        // ignore
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white text-center space-y-5 shadow-2xl">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/15 text-teal-300 text-xs font-semibold">
          <PhoneIncoming className="w-3.5 h-3.5 animate-bounce" />
          <span>Incoming {callType === 'video' ? 'Video' : 'Voice'} Call</span>
        </div>
        <SafeImage
          src={caller.avatarUrl}
          alt={caller.name}
          variant="avatar"
          fallbackLabel={caller.name}
          className="w-24 h-24 rounded-full object-cover mx-auto ring-4 ring-teal-500/40 animate-pulse"
        />
        <div>
          <h3 className="font-display text-xl font-bold">{caller.name}</h3>
          <p className="text-xs text-slate-400 mt-0.5">@{caller.username}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onDecline}
            className="min-h-[46px] px-5 rounded-full bg-red-600 hover:bg-red-700 text-xs font-semibold flex items-center gap-2"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Decline</span>
          </button>
          {callType === 'video' && (
            <button
              type="button"
              onClick={() => {
                stopSoftTone();
                unlockSharedAudioContext();
                onAccept('audio');
              }}
              className="min-h-[46px] px-4 rounded-full bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <Phone className="w-4 h-4 text-teal-400" />
              <span>Voice Only</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              stopSoftTone();
              unlockSharedAudioContext();
              onAccept(callType);
            }}
            className="min-h-[46px] px-5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold flex items-center gap-2 shadow-lg"
          >
            {callType === 'video' ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
            <span>Answer</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface ActiveCallModalProps {
  callId: string;
  peer: UserProfile;
  callType: 'audio' | 'video';
  isCaller: boolean;
  incomingOffer?: RTCSessionDescriptionInit;
  signalsForCall: WebRtcSignalEvent[];
  onEnd: (durationSec: number) => void;
}

export function ActiveCallModal({
  callId,
  peer,
  callType,
  isCaller,
  incomingOffer,
  signalsForCall,
  onEnd,
}: ActiveCallModalProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const remoteDescSetRef = useRef(false);
  const rtcQueueRef = useRef<Promise<void>>(Promise.resolve());
  const processedCountRef = useRef(0);
  const secondsRef = useRef(0);
  const endedRef = useRef(false);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const p2pConnectedRef = useRef(false);
  const relayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const relayAudioNextTimeRef = useRef(0);
  const mutedRef = useRef(false);
  const cameraOffRef = useRef(callType === 'audio');
  const stopRelayCaptureRef = useRef<(() => void) | null>(null);

  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(callType === 'audio');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [answeredByPeer, setAnsweredByPeer] = useState(!isCaller);
  const [p2pConnected, setP2pConnected] = useState(false);
  const [localMediaVersion, setLocalMediaVersion] = useState(0);
  const [hasRemoteAudio, setHasRemoteAudio] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [hasRemoteRelayMedia, setHasRemoteRelayMedia] = useState(false);
  const [remoteRelayFrame, setRemoteRelayFrame] = useState<string>('');
  const [peerCameraOff, setPeerCameraOff] = useState(false);
  const [peerMicMuted, setPeerMicMuted] = useState(false);
  const [relayActive, setRelayActive] = useState(false);
  const [remoteTrackVersion, setRemoteTrackVersion] = useState(0);
  const [audioPlayBlocked, setAudioPlayBlocked] = useState(false);
  const [mediaNotice, setMediaNotice] = useState(
    isCaller ? `Calling ${peer.name}...` : 'Connecting call...'
  );

  mutedRef.current = muted;
  cameraOffRef.current = cameraOff;
  const callConnected =
    answeredByPeer || p2pConnected || hasRemoteAudio || hasRemoteVideo || hasRemoteRelayMedia;

  function sendSignalDual(
    signalType: 'offer' | 'answer' | 'ice' | 'hangup' | 'decline',
    payload?: unknown
  ) {
    const sentViaWs = sendWsPacket({
      type: 'webrtc:signal',
      targetUserId: peer.id,
      callId,
      signalType,
      callType,
      payload,
    });
    if (!sentViaWs || signalType === 'offer' || signalType === 'hangup' || signalType === 'decline') {
      return api.sendWebRtcSignal({
        targetUserId: peer.id,
        callId,
        signalType,
        callType,
        payload,
      });
    }
    return Promise.resolve({ delivered: true, peerOnline: true });
  }

  const attachStreams = useRef<() => void>(() => {});
  attachStreams.current = () => {
    if (localVideoRef.current && streamRef.current && callType === 'video' && !cameraOff) {
      localVideoRef.current.muted = true;
      localVideoRef.current.volume = 0;
      if (localVideoRef.current.srcObject !== streamRef.current) {
        localVideoRef.current.srcObject = streamRef.current;
      }
      localVideoRef.current.play().catch(() => {});
    }
    if (remoteVideoRef.current && remoteStreamRef.current && callType === 'video') {
      // Video element stays muted so ONLY remoteAudioRef outputs voice (prevents double-audio echo)
      remoteVideoRef.current.muted = true;
      remoteVideoRef.current.volume = 0;
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      remoteVideoRef.current.play().catch(() => {});
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.muted = false;
      remoteAudioRef.current.volume = 1;
      if (remoteAudioRef.current.srcObject !== remoteStreamRef.current) {
        remoteAudioRef.current.srcObject = remoteStreamRef.current;
      }
      remoteAudioRef.current
        .play()
        .then(() => setAudioPlayBlocked(false))
        .catch(() => setAudioPlayBlocked(true));
    }
  };

  // Attach local & remote MediaStreams reliably across layout switches and arriving tracks
  useEffect(() => {
    attachStreams.current();
  }, [hasRemoteAudio, hasRemoteVideo, remoteTrackVersion, cameraOff, callType, remoteRelayFrame]);

  // Soft ringback sound while caller is waiting for peer audio/video
  useEffect(() => {
    if (!isCaller || hasRemoteAudio || hasRemoteVideo || hasRemoteRelayMedia) {
      stopSoftTone();
      return;
    }
    const tone = setInterval(() => playSoftTone(440, 440), 2600);
    return () => {
      clearInterval(tone);
      stopSoftTone();
    };
  }, [isCaller, hasRemoteAudio, hasRemoteVideo, hasRemoteRelayMedia]);

  // Listen to relayed WebSocket call audio/video packets strictly from peer.id
  useEffect(() => {
    const unsub = subscribeRealtimeWs((packet) => {
      if (packet.callId !== callId || packet.fromUserId !== peer.id) return;

      if (packet.type === 'call:relay_audio' && typeof packet.pcmBase64 === 'string') {
        if (p2pConnectedRef.current) return; // Avoid double playback if P2P is already connected
        setHasRemoteRelayMedia(true);
        stopSoftTone();
        setMediaNotice('Connected (Live Server Relay)');
        playRelayedAudioChunk(
          packet.pcmBase64,
          typeof packet.sampleRate === 'number' ? packet.sampleRate : 16000,
          relayAudioNextTimeRef
        );
      } else if (
        packet.type === 'call:relay_video' &&
        typeof packet.frameDataUrl === 'string' &&
        callType === 'video'
      ) {
        if (p2pConnectedRef.current) return;
        setHasRemoteRelayMedia(true);
        setPeerCameraOff(false);
        stopSoftTone();
        setMediaNotice('Connected (Live Server Relay)');
        setRemoteRelayFrame(packet.frameDataUrl);
      } else if (packet.type === 'call:relay_state') {
        setPeerMicMuted(Boolean(packet.micMuted));
        const off = Boolean(packet.cameraOff);
        setPeerCameraOff(off);
        if (off) setRemoteRelayFrame('');
      }
    });
    return unsub;
  }, [callId, peer.id, callType]);

  // Start/stop local mic + video relay capture when relayActive is toggled
  useEffect(() => {
    stopRelayCaptureRef.current?.();
    stopRelayCaptureRef.current = null;
    if (!relayActive || p2pConnectedRef.current || !streamRef.current) return;

    const stream = streamRef.current;
    const stopMic = startMicRelayCapture(stream, mutedRef, (pcmBase64, sampleRate) => {
      sendWsPacket({
        type: 'call:relay_audio',
        targetUserId: peer.id,
        callId,
        sampleRate,
        pcmBase64,
      });
    });
    const stopVideo =
      callType === 'video'
        ? startVideoRelayCapture(stream, cameraOffRef, (frameDataUrl) => {
            sendWsPacket({
              type: 'call:relay_video',
              targetUserId: peer.id,
              callId,
              frameDataUrl,
            });
          })
        : () => {};

    stopRelayCaptureRef.current = () => {
      stopMic();
      stopVideo();
    };

    return () => {
      stopRelayCaptureRef.current?.();
      stopRelayCaptureRef.current = null;
    };
  }, [relayActive, localMediaVersion, callId, peer.id, callType]);

  // Talk-time clock starts once connected; auto-end if unanswered for 45s
  useEffect(() => {
    if (!callConnected) {
      secondsRef.current = 0;
      setSeconds(0);
      if (!isCaller) return;
      const missTimer = setTimeout(() => {
        if (!endedRef.current) {
          endedRef.current = true;
          stopSoftTone();
          sendWsPacket({
            type: 'webrtc:signal',
            targetUserId: peer.id,
            callId,
            signalType: 'hangup',
            callType,
          });
          api
            .sendWebRtcSignal({
              targetUserId: peer.id,
              callId,
              signalType: 'hangup',
              callType,
            })
            .catch(() => {});
          onEndRef.current(0);
        }
      }, 45000);
      return () => clearTimeout(missTimer);
    }

    const timer = setInterval(() => {
      secondsRef.current += 1;
      setSeconds(secondsRef.current);
    }, 1000);
    return () => clearInterval(timer);
  }, [callConnected, isCaller, peer.id, callId, callType]);

  useEffect(() => {
    pauseAllNonCallMedia();
    unlockSharedAudioContext();
    let active = true;
    remoteDescSetRef.current = false;
    pendingIceRef.current = [];
    processedCountRef.current = 0;
    p2pConnectedRef.current = false;
    remoteStreamRef.current = new MediaStream();
    rtcQueueRef.current = Promise.resolve();

    function scheduleRelayFallback() {
      if (relayTimerRef.current || p2pConnectedRef.current) return;
      relayTimerRef.current = setTimeout(() => {
        if (active && !p2pConnectedRef.current) {
          setRelayActive(true);
          setMediaNotice('Connected via Live Server Relay');
        }
      }, 2200);
    }

    async function flushPendingIce(pc: RTCPeerConnection) {
      while (pendingIceRef.current.length > 0) {
        const cand = pendingIceRef.current.shift();
        if (cand) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
      }
    }

    function syncRemoteTrackFlags() {
      const stream = remoteStreamRef.current;
      if (!stream) return;
      const audioLive = stream.getAudioTracks().some((t) => t.readyState === 'live');
      const videoLive = stream
        .getVideoTracks()
        .some((t) => t.readyState === 'live' && !t.muted);
      setHasRemoteAudio(audioLive);
      setHasRemoteVideo(videoLive || stream.getVideoTracks().some((t) => t.readyState === 'live'));
      setRemoteTrackVersion((v) => v + 1);
    }

    async function setupWebRtc() {
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:stun3.l.google.com:19302' },
          { urls: 'stun:stun.cloudflare.com:3478' },
        ],
      });
      pcRef.current = pc;

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignalDual('ice', ev.candidate.toJSON()).catch(() => {});
        }
      };

      pc.ontrack = (ev) => {
        if (!active) return;
        let stream = remoteStreamRef.current;
        if (!stream) {
          stream = new MediaStream();
          remoteStreamRef.current = stream;
        }
        if (!stream.getTracks().some((t) => t.id === ev.track.id)) {
          stream.addTrack(ev.track);
        }
        ev.track.onunmute = () => syncRemoteTrackFlags();
        ev.track.onmute = () => syncRemoteTrackFlags();
        ev.track.onended = () => syncRemoteTrackFlags();
        syncRemoteTrackFlags();
        stopSoftTone();
        attachStreams.current();
      };

      pc.oniceconnectionstatechange = () => {
        if (!active) return;
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          p2pConnectedRef.current = true;
          setP2pConnected(true);
          if (relayTimerRef.current) {
            clearTimeout(relayTimerRef.current);
            relayTimerRef.current = null;
          }
          setRelayActive(false);
          setRemoteRelayFrame('');
          stopSoftTone();
          setMediaNotice('Connected (Live P2P)');
        } else if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
          p2pConnectedRef.current = false;
          setP2pConnected(false);
          setRelayActive(true);
          setMediaNotice('Connected via Live Server Relay');
        }
      };

      pc.onconnectionstatechange = () => {
        if (!active) return;
        if (pc.connectionState === 'connected') {
          p2pConnectedRef.current = true;
          setP2pConnected(true);
          setRelayActive(false);
          setRemoteRelayFrame('');
          stopSoftTone();
          setMediaNotice('Connected (Live P2P)');
        } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          p2pConnectedRef.current = false;
          setP2pConnected(false);
          setRelayActive(true);
          setMediaNotice('Connected via Live Server Relay');
        }
      };

      let addedAudio = false;
      let addedVideo = false;
      if (navigator.mediaDevices?.getUserMedia) {
        let stream: MediaStream | null = null;
        const audioConstraints: MediaTrackConstraints = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        };
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video:
              callType === 'video'
                ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
                : false,
          });
        } catch {
          if (callType === 'video') {
            try {
              stream = await navigator.mediaDevices.getUserMedia({
                audio: audioConstraints,
                video: false,
              });
              setMediaNotice('Camera unavailable — audio call active.');
            } catch {
              stream = null;
            }
          }
        }
        if (stream) {
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          setLocalMediaVersion((v) => v + 1);
          addedAudio = stream.getAudioTracks().length > 0;
          addedVideo = stream.getVideoTracks().length > 0;
          attachStreams.current();
          stream.getTracks().forEach((track) => pc.addTrack(track, stream!));
        } else {
          setMediaNotice('Mic/camera permission allow karein — listening mode active hai.');
        }
      }

      if (isCaller) {
        if (!addedAudio) {
          pc.addTransceiver('audio', { direction: 'recvonly' });
        }
        if (callType === 'video' && !addedVideo) {
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
        rtcQueueRef.current = rtcQueueRef.current.then(async () => {
          if (!active) return;
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          try {
            const res = await sendSignalDual('offer', offer);
            if (!res.peerOnline) {
              setMediaNotice(
                `${peer.name} abhi offline hain — doosre mobile/browser par unka account khula hona zaroori hai.`
              );
            } else {
              setMediaNotice(`Ringing ${peer.name}...`);
            }
          } catch (err) {
            setMediaNotice(err instanceof Error ? err.message : 'Unable to reach peer.');
          }
        });
      } else if (incomingOffer) {
        rtcQueueRef.current = rtcQueueRef.current.then(async () => {
          if (!active) return;
          await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer));
          remoteDescSetRef.current = true;
          await flushPendingIce(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignalDual('answer', answer).catch(() => {});
          scheduleRelayFallback();
        });
      }
    }

    setupWebRtc();

    return () => {
      active = false;
      if (relayTimerRef.current) clearTimeout(relayTimerRef.current);
      stopRelayCaptureRef.current?.();
      stopSoftTone();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      remoteStreamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
    };
  }, [callId, callType, incomingOffer, isCaller, peer.id, peer.name]);

  useEffect(() => {
    if (signalsForCall.length <= processedCountRef.current) return;

    const nextSignals = signalsForCall.slice(processedCountRef.current);
    processedCountRef.current = signalsForCall.length;

    rtcQueueRef.current = rtcQueueRef.current.then(async () => {
      const pc = pcRef.current;
      for (const sig of nextSignals) {
        if (sig.signalType === 'answer' && sig.payload && pc) {
          if (pc.signalingState !== 'stable') {
            await pc
              .setRemoteDescription(
                new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
              )
              .catch(() => {});
            remoteDescSetRef.current = true;
            while (pendingIceRef.current.length > 0) {
              const cand = pendingIceRef.current.shift();
              if (cand) await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
          }
          stopSoftTone();
          setAnsweredByPeer(true);
          setMediaNotice('Connected — syncing audio & video...');
          if (!relayTimerRef.current && !p2pConnectedRef.current) {
            relayTimerRef.current = setTimeout(() => {
              if (!p2pConnectedRef.current) {
                setRelayActive(true);
                setMediaNotice('Connected via Live Server Relay');
              }
            }, 2200);
          }
        } else if (sig.signalType === 'ice' && sig.payload) {
          const cand = sig.payload as RTCIceCandidateInit;
          if (remoteDescSetRef.current && pc) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          } else {
            pendingIceRef.current.push(cand);
          }
        } else if (sig.signalType === 'decline') {
          stopSoftTone();
          setMediaNotice(`${peer.name} declined the call.`);
          if (!endedRef.current) {
            endedRef.current = true;
            setTimeout(() => onEndRef.current(secondsRef.current), 900);
          }
        } else if (sig.signalType === 'hangup') {
          stopSoftTone();
          if (!endedRef.current) {
            endedRef.current = true;
            onEndRef.current(secondsRef.current);
          }
        }
      }
    });
  }, [signalsForCall, peer.name]);

  function handleHangup() {
    if (endedRef.current) return;
    endedRef.current = true;
    stopSoftTone();
    sendSignalDual('hangup').catch(() => {});
    onEndRef.current(secondsRef.current);
  }

  function toggleMute() {
    setMuted((prev) => {
      const next = !prev;
      streamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
      sendWsPacket({
        type: 'call:relay_state',
        targetUserId: peer.id,
        callId,
        micMuted: next,
        cameraOff: cameraOffRef.current,
      });
      return next;
    });
  }

  function toggleCamera() {
    setCameraOff((prev) => {
      const next = !prev;
      streamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = !next;
      });
      sendWsPacket({
        type: 'call:relay_state',
        targetUserId: peer.id,
        callId,
        micMuted: mutedRef.current,
        cameraOff: next,
      });
      return next;
    });
  }

  async function switchCamera() {
    if (callType !== 'video' || switchingCamera || !navigator.mediaDevices?.getUserMedia) return;
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setSwitchingCamera(true);
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: nextMode, width: { ideal: 640 }, height: { ideal: 480 } },
      });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return;

      const currentStream = streamRef.current || new MediaStream();
      currentStream.getVideoTracks().forEach((t) => {
        currentStream.removeTrack(t);
        t.stop();
      });
      newTrack.enabled = !cameraOffRef.current;
      currentStream.addTrack(newTrack);
      streamRef.current = currentStream;

      const videoSender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        await videoSender.replaceTrack(newTrack).catch(() => {});
      }
      setFacingMode(nextMode);
      setLocalMediaVersion((v) => v + 1);
      attachStreams.current();
    } catch {
      // ignore if device only has one camera
    } finally {
      setSwitchingCamera(false);
    }
  }

  function resumeBlockedAudio() {
    unlockSharedAudioContext();
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = false;
      remoteAudioRef.current.volume = 1;
      remoteAudioRef.current
        .play()
        .then(() => setAudioPlayBlocked(false))
        .catch(() => {});
    }
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  const showingRemoteVideo =
    callType === 'video' && (hasRemoteVideo || (!peerCameraOff && Boolean(remoteRelayFrame)));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden text-white">
        <audio ref={remoteAudioRef} data-call-media="true" autoPlay playsInline className="hidden" />
        <div className="relative h-80 bg-slate-950 flex flex-col items-center justify-center">
          <video
            ref={remoteVideoRef}
            data-call-media="true"
            autoPlay
            muted
            playsInline
            className={
              callType === 'video' && hasRemoteVideo ? 'w-full h-full object-cover' : 'hidden'
            }
          />

          {callType === 'video' && !hasRemoteVideo && !peerCameraOff && remoteRelayFrame && (
            <img
              src={remoteRelayFrame}
              alt={peer.name}
              className="w-full h-full object-cover"
            />
          )}

          {!showingRemoteVideo &&
            (callType === 'video' && !cameraOff ? (
              <video
                ref={localVideoRef}
                data-call-media="true"
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 px-4 text-center">
                <SafeImage
                  src={peer.avatarUrl}
                  alt={peer.name}
                  variant="avatar"
                  fallbackLabel={peer.name}
                  className="w-24 h-24 rounded-full object-cover ring-4 ring-teal-500/40"
                />
                <span className="text-xs text-slate-300 leading-relaxed">{mediaNotice}</span>
              </div>
            ))}

          {callType === 'video' && showingRemoteVideo && !cameraOff && (
            <video
              ref={localVideoRef}
              data-call-media="true"
              autoPlay
              muted
              playsInline
              className="absolute bottom-3 right-3 w-24 h-32 rounded-xl object-cover border border-slate-700 bg-black"
            />
          )}

          {callType === 'video' && !showingRemoteVideo && (
            <div className="absolute bottom-3 left-3 right-3 text-center">
              <span className="inline-block bg-black/65 px-3 py-1 rounded-lg text-[11px] text-slate-200">
                {peerCameraOff ? `${peer.name} turned off camera` : mediaNotice}
              </span>
            </div>
          )}

          {peerMicMuted && (
            <div className="absolute bottom-3 left-3 bg-black/70 px-2.5 py-1 rounded-lg text-[11px] text-amber-300 flex items-center gap-1">
              <MicOff className="w-3 h-3" />
              <span>Muted</span>
            </div>
          )}

          {audioPlayBlocked && (
            <button
              type="button"
              onClick={resumeBlockedAudio}
              className="absolute bottom-12 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-teal-600 hover:bg-teal-700 text-xs font-semibold flex items-center gap-1.5 shadow-lg"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Tap to Hear Audio</span>
            </button>
          )}

          <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-xs bg-black/55 px-3 py-1.5 rounded-xl">
            <span className="font-semibold truncate">{peer.name}</span>
            <span className="font-mono tabular-nums text-teal-300">
              {callConnected ? `${mm}:${ss}` : isCaller ? 'Ringing...' : 'Connecting...'}
            </span>
          </div>
        </div>

        <div className="p-6 flex items-center justify-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              muted ? 'bg-amber-600' : 'bg-slate-800 hover:bg-slate-700'
            }`}
          >
            {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {callType === 'video' && (
            <>
              <button
                type="button"
                onClick={toggleCamera}
                aria-label={cameraOff ? 'Enable camera' : 'Disable camera'}
                className={`w-12 h-12 rounded-full flex items-center justify-center ${
                  cameraOff ? 'bg-amber-600' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                {cameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </button>
              <button
                type="button"
                disabled={switchingCamera}
                onClick={switchCamera}
                aria-label="Switch front/back camera"
                title="Switch Camera"
                className="w-12 h-12 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-50 flex items-center justify-center"
              >
                <SwitchCamera className="w-5 h-5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleHangup}
            aria-label="End call"
            className="w-14 h-12 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
