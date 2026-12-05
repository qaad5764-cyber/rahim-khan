import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Search,
  UserCheck,
  UserPlus,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type { CallLogItem, FriendRequestItem, UserProfile } from '../types/social';
import { SafeImage } from './BrandAndMedia';

interface PeopleViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  requests: FriendRequestItem[];
  onRefresh: () => Promise<void>;
  onUserUpdated: (user: UserProfile) => void;
  onStartCall: (targetUser: UserProfile, type: 'audio' | 'video') => void;
  onNotify: (msg: string) => void;
}

export function PeopleView({
  currentUser,
  users,
  requests,
  onRefresh,
  onUserUpdated,
  onStartCall,
  onNotify,
}: PeopleViewProps) {
  const [query, setQuery] = useState('');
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
                  <div className="flex items-center gap-3">
                    <SafeImage
                      src={sender.avatarUrl}
                      alt={sender.name}
                      variant="avatar"
                      fallbackLabel={sender.name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    <div>
                      <p className="text-sm font-semibold">{sender.name}</p>
                      <p className="text-xs text-slate-500">
                        @{sender.username} · {formatRelativeTime(req.createdAt)}
                      </p>
                    </div>
                  </div>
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
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, @username, city..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
        </div>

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
                <div className="flex items-start gap-3">
                  <SafeImage
                    src={user.avatarUrl}
                    alt={user.name}
                    variant="avatar"
                    fallbackLabel={user.name}
                    className="w-12 h-12 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold truncate">{user.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      @{user.username} · {user.location}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2">
                      {user.bio}
                    </p>
                  </div>
                </div>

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
                    onClick={() => onStartCall(user, 'audio')}
                    aria-label={`Voice call ${user.name}`}
                    className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 ml-auto"
                  >
                    <Phone className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCall(user, 'video')}
                    aria-label={`Video call ${user.name}`}
                    className="min-w-[36px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Video className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  </button>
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
  onStartCall: (targetUser: UserProfile, type: 'audio' | 'video') => void;
}

export function CallsHistoryView({ currentUser, users, calls, onStartCall }: CallsViewProps) {
  const peers = users.filter((u) => u.id !== currentUser.id);

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold">WebRTC Audio & Video Calling</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Select a contact to launch an encrypted peer-to-peer WebRTC media session preview.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {peers.map((u) => (
            <div
              key={u.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <SafeImage
                  src={u.avatarUrl}
                  alt={u.name}
                  variant="avatar"
                  fallbackLabel={u.name}
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <span className="text-xs font-semibold truncate">{u.name}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onStartCall(u, 'audio')}
                  aria-label={`Audio call ${u.name}`}
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                >
                  <Phone className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartCall(u, 'video')}
                  aria-label={`Video call ${u.name}`}
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-teal-700 text-white flex items-center justify-center"
                >
                  <Video className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
          <p className="font-semibold text-slate-900 dark:text-white">
            WebRTC Signaling & Free Hosting Architecture
          </p>
          <p>
            Mobile Flutter clients use <span className="font-mono">flutter_webrtc</span> with Cloud Firestore (<span className="font-mono">calls/&#123;callId&#125;/offerCandidates</span>) or a lightweight Node.js Socket.IO signaling server. Google STUN (<span className="font-mono">stun:stun.l.google.com:19302</span>) is free; strict NAT/mobile networks require a TURN relay (Metered.ca free 50 GB/mo or self-hosted Coturn on Oracle Always Free).
          </p>
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-sm font-bold">Recent Call History</h3>
        {calls.length === 0 ? (
          <p className="text-xs text-slate-500">No calls recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {calls.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <SafeImage
                    src={c.calleeAvatar}
                    alt={c.calleeName}
                    variant="avatar"
                    fallbackLabel={c.calleeName}
                    className="w-9 h-9 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-sm font-semibold">{c.calleeName}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {c.callType === 'video' ? 'Video call' : 'Voice call'} · {c.status}
                      {c.durationSec > 0 ? ` · ${c.durationSec}s` : ''} ·{' '}
                      {formatRelativeTime(c.createdAt)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export interface WebRtcSignalEvent {
  callId: string;
  signalType: 'offer' | 'answer' | 'ice' | 'hangup' | 'decline';
  callType: 'audio' | 'video';
  fromUser: UserProfile;
  payload?: unknown;
}

interface IncomingCallModalProps {
  caller: UserProfile;
  callType: 'audio' | 'video';
  onAccept: () => void;
  onDecline: () => void;
}

export function IncomingCallModal({
  caller,
  callType,
  onAccept,
  onDecline,
}: IncomingCallModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white text-center space-y-5">
        <SafeImage
          src={caller.avatarUrl}
          alt={caller.name}
          variant="avatar"
          fallbackLabel={caller.name}
          className="w-20 h-20 rounded-full object-cover mx-auto ring-4 ring-teal-500/40"
        />
        <div>
          <p className="text-xs text-teal-400 font-semibold">
            Incoming {callType === 'video' ? 'Video' : 'Voice'} Call
          </p>
          <h3 className="font-display text-xl font-bold mt-1">{caller.name}</h3>
          <p className="text-xs text-slate-400 mt-0.5">@{caller.username}</p>
        </div>
        <div className="flex items-center justify-center gap-4 pt-2">
          <button
            type="button"
            onClick={onDecline}
            className="min-h-[46px] px-5 rounded-full bg-red-600 hover:bg-red-700 text-xs font-semibold flex items-center gap-2"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Decline</span>
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="min-h-[46px] px-5 rounded-full bg-teal-600 hover:bg-teal-700 text-xs font-semibold flex items-center gap-2"
          >
            <Phone className="w-4 h-4" />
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
  latestSignal?: WebRtcSignalEvent | null;
  onEnd: (durationSec: number) => void;
}

export function ActiveCallModal({
  callId,
  peer,
  callType,
  isCaller,
  incomingOffer,
  latestSignal,
  onEnd,
}: ActiveCallModalProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const secondsRef = useRef(0);

  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(callType === 'audio');
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [mediaNotice, setMediaNotice] = useState(
    isCaller ? 'Ringing peer...' : 'Connecting call...'
  );

  useEffect(() => {
    let active = true;
    const timer = setInterval(() => {
      secondsRef.current += 1;
      setSeconds(secondsRef.current);
    }, 1000);

    async function setupWebRtc() {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      pcRef.current = pc;

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          api
            .sendWebRtcSignal({
              targetUserId: peer.id,
              callId,
              signalType: 'ice',
              callType,
              payload: ev.candidate.toJSON(),
            })
            .catch(() => {});
        }
      };

      pc.ontrack = (ev) => {
        const [remoteStream] = ev.streams;
        if (!remoteStream) return;
        setHasRemoteStream(true);
        setMediaNotice('Connected (Live P2P)');
        if (remoteVideoRef.current && callType === 'video') {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setMediaNotice('Connected (Live P2P)');
        }
      };

      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: callType === 'video',
          });
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          if (localVideoRef.current && callType === 'video') {
            localVideoRef.current.srcObject = stream;
          }
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        } catch {
          setMediaNotice('Camera/mic blocked — signaling active without local media.');
        }
      }

      if (isCaller) {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await api
          .sendWebRtcSignal({
            targetUserId: peer.id,
            callId,
            signalType: 'offer',
            callType,
            payload: offer,
          })
          .catch((err) => {
            setMediaNotice(err instanceof Error ? err.message : 'Unable to reach peer.');
          });
      } else if (incomingOffer) {
        await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await api
          .sendWebRtcSignal({
            targetUserId: peer.id,
            callId,
            signalType: 'answer',
            callType,
            payload: answer,
          })
          .catch(() => {});
      }
    }

    setupWebRtc();

    return () => {
      active = false;
      clearInterval(timer);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
    };
  }, [callId, callType, incomingOffer, isCaller, peer.id]);

  useEffect(() => {
    if (!latestSignal || latestSignal.callId !== callId) return;
    const pc = pcRef.current;
    if (!pc) return;

    if (latestSignal.signalType === 'answer' && latestSignal.payload) {
      pc.setRemoteDescription(
        new RTCSessionDescription(latestSignal.payload as RTCSessionDescriptionInit)
      ).catch(() => {});
      setMediaNotice('Connected');
    } else if (latestSignal.signalType === 'ice' && latestSignal.payload) {
      pc.addIceCandidate(new RTCIceCandidate(latestSignal.payload as RTCIceCandidateInit)).catch(
        () => {}
      );
    } else if (latestSignal.signalType === 'decline') {
      setMediaNotice(`${peer.name} declined the call.`);
      setTimeout(() => onEnd(secondsRef.current), 900);
    } else if (latestSignal.signalType === 'hangup') {
      onEnd(secondsRef.current);
    }
  }, [latestSignal, callId, onEnd, peer.name]);

  function handleHangup() {
    api
      .sendWebRtcSignal({
        targetUserId: peer.id,
        callId,
        signalType: 'hangup',
        callType,
      })
      .catch(() => {});
    onEnd(secondsRef.current);
  }

  function toggleMute() {
    setMuted((prev) => {
      const next = !prev;
      streamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !next;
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
      return next;
    });
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden text-white">
        <audio ref={remoteAudioRef} autoPlay className="hidden" />
        <div className="relative h-80 bg-slate-950 flex flex-col items-center justify-center">
          {callType === 'video' && hasRemoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
          ) : callType === 'video' && !cameraOff ? (
            <video
              ref={localVideoRef}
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
              <span className="text-xs text-slate-300">{mediaNotice}</span>
            </div>
          )}

          {callType === 'video' && hasRemoteStream && !cameraOff && (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="absolute bottom-3 right-3 w-24 h-32 rounded-xl object-cover border border-slate-700 bg-black"
            />
          )}

          <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-xs bg-black/55 px-3 py-1.5 rounded-xl">
            <span className="font-semibold truncate">{peer.name}</span>
            <span className="font-mono tabular-nums text-teal-300">
              {mm}:{ss}
            </span>
          </div>
        </div>

        <div className="p-6 flex items-center justify-center gap-4">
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
