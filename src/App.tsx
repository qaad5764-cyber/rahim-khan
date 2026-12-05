import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Home,
  LogOut,
  MessageCircle,
  Moon,
  Phone,
  PlayCircle,
  Share2,
  Shield,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { BrandLogo, SafeImage } from './components/BrandAndMedia';
import { FeedView } from './components/FeedView';
import { MessagesView } from './components/MessagesView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  ActiveCallModal,
  CallsHistoryView,
  IncomingCallModal,
  PeopleView,
  type WebRtcSignalEvent,
} from './components/PeopleAndCallsView';
import {
  AdminDashboardView,
  NotificationsView,
  ProfileView,
} from './components/ProfileAndAdminView';
import { ShortsView } from './components/ShortsView';
import { api, formatRelativeTime, getStoredToken, setStoredToken } from './lib/api';
import type {
  AuthSession,
  CallLogItem,
  FriendRequestItem,
  NotificationItem,
  PostItem,
  ShortVideoItem,
  StoryItem,
  UserProfile,
} from './types/social';

type ActiveTab =
  | 'feed'
  | 'shorts'
  | 'messages'
  | 'people'
  | 'calls'
  | 'notifications'
  | 'profile'
  | 'admin';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ruk_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [shorts, setShorts] = useState<ShortVideoItem[]>([]);
  const [requests, setRequests] = useState<FriendRequestItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [calls, setCalls] = useState<CallLogItem[]>([]);

  const [activeCall, setActiveCall] = useState<{
    callId: string;
    peer: UserProfile;
    type: 'audio' | 'video';
    isCaller: boolean;
    incomingOffer?: RTCSessionDescriptionInit;
  } | null>(null);
  const [incomingCall, setIncomingCall] = useState<{
    callId: string;
    caller: UserProfile;
    type: 'audio' | 'video';
    offer: RTCSessionDescriptionInit;
  } | null>(null);
  const [latestSignal, setLatestSignal] = useState<WebRtcSignalEvent | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [toast, setToast] = useState<string>('');

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('ruk_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  const shareUrl =
    typeof window !== 'undefined'
      ? window.location.origin.replace('://ais-dev-', '://ais-pre-')
      : '';

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3000);
  }, []);

  const copyShareUrl = useCallback(async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
      showToast('Link copied! Ab WhatsApp par paste karke bhejein.');
    } catch {
      try {
        const el = document.createElement('textarea');
        el.value = shareUrl;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.focus();
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
        showToast('Link copied! Ab WhatsApp par paste karke bhejein.');
      } catch {
        showToast('Link box par click karke Copy karein.');
      }
    }
  }, [shareUrl, showToast]);

  const handleShareApp = useCallback(() => {
    setShowShareModal(true);
    copyShareUrl();
  }, [copyShareUrl]);

  const refreshAll = useCallback(async () => {
    if (!getStoredToken()) return;
    try {
      const [meRes, usersRes, postsRes, storiesRes, shortsRes, reqRes, notifRes, callsRes] =
        await Promise.all([
          api.me(),
          api.listUsers(),
          api.listPosts(),
          api.listStories(),
          api.listShorts(),
          api.listFriendRequests(),
          api.listNotifications(),
          api.listCalls(),
        ]);
      setCurrentUser(meRes.user);
      setUsers(usersRes.users);
      setPosts(postsRes.posts);
      setStories(storiesRes.stories);
      setShorts(shortsRes.shorts);
      setRequests(reqRes.requests);
      setNotifications(notifRes.notifications);
      setCalls(callsRes.calls);
    } catch {
      setStoredToken(null);
      setCurrentUser(null);
    }
  }, []);

  useEffect(() => {
    async function hydrate() {
      if (getStoredToken()) {
        await refreshAll();
      }
      setBooting(false);
    }
    hydrate();
  }, [refreshAll]);

  useEffect(() => {
    const token = getStoredToken();
    if (!currentUser || !token) return;

    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    es.addEventListener('feed_update', () => {
      refreshAll();
    });
    es.addEventListener('notification', () => {
      refreshAll();
    });
    es.addEventListener('chat_message', () => {
      refreshAll();
    });
    es.addEventListener('webrtc_signal', (ev) => {
      try {
        const sig = JSON.parse((ev as MessageEvent).data) as WebRtcSignalEvent;
        if (sig.signalType === 'offer' && sig.payload) {
          setIncomingCall({
            callId: sig.callId,
            caller: sig.fromUser,
            type: sig.callType,
            offer: sig.payload as RTCSessionDescriptionInit,
          });
        } else {
          setLatestSignal(sig);
        }
      } catch {
        // ignore malformed signal
      }
    });

    return () => es.close();
  }, [currentUser?.id, refreshAll]);

  function startOutgoingCall(peer: UserProfile, type: 'audio' | 'video') {
    const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setActiveCall({ callId, peer, type, isCaller: true });
  }

  function handleAuthSuccess(session: AuthSession) {
    setStoredToken(session.token);
    setCurrentUser(session.user);
    refreshAll();
  }

  function handleLogout() {
    setStoredToken(null);
    setCurrentUser(null);
    setActiveTab('feed');
  }

  async function handleEndCall(durationSec: number) {
    if (!activeCall) return;
    await api.logCall({
      calleeId: activeCall.peer.id,
      callType: activeCall.type,
      status: 'completed',
      durationSec,
    });
    setActiveCall(null);
    await refreshAll();
    showToast(`Call ended (${durationSec}s logged to history).`);
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center gap-3">
        <BrandLogo size={56} />
        <h1 className="font-display text-lg font-extrabold tracking-tight">RAHIM ULLAH KHAN</h1>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        onSuccess={handleAuthSuccess}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
      />
    );
  }

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const incomingRequests = requests.filter(
    (r) => r.toUserId === currentUser.id && r.status === 'pending'
  ).length;

  const isWideWorkspace = activeTab === 'messages' || activeTab === 'admin';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 lg:pb-10">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
          >
            <BrandLogo size={30} />
            <span className="font-display text-sm sm:text-base font-extrabold tracking-tight">
              RAHIM ULLAH KHAN
            </span>
          </button>

          {/* Zone 2: 5 concise single-line social nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                { id: 'feed', label: 'Feed' },
                { id: 'shorts', label: 'Shorts' },
                { id: 'messages', label: 'Messages' },
                { id: 'people', label: 'People' },
                { id: 'profile', label: 'Profile' },
              ] as { id: ActiveTab; label: string }[]
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleShareApp}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Invite Friends</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation & Account Rail */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4 sticky top-20">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="w-full flex items-center gap-3 text-left"
            >
              <SafeImage
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                variant="avatar"
                fallbackLabel={currentUser.name}
                className="w-11 h-11 rounded-full object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold truncate">{currentUser.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  @{currentUser.username} · {currentUser.role}
                </p>
              </div>
            </button>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span>{currentUser.friends.length} Friends</span>
              <span aria-hidden="true">·</span>
              <span>{currentUser.followers.length} Followers</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 space-y-1">
            {(
              [
                { id: 'feed', label: 'Home Feed', icon: Home },
                { id: 'messages', label: 'Messages', icon: MessageCircle },
                { id: 'shorts', label: 'Short Videos', icon: PlayCircle },
                {
                  id: 'people',
                  label: incomingRequests > 0 ? `People (${incomingRequests})` : 'People',
                  icon: Users,
                },
                { id: 'calls', label: 'Voice & Video Calls', icon: Phone },
                {
                  id: 'notifications',
                  label: unreadNotifs > 0 ? `Notifications (${unreadNotifs})` : 'Notifications',
                  icon: Bell,
                },
                { id: 'profile', label: 'My Profile', icon: User },
                ...(currentUser.role === 'admin'
                  ? ([{ id: 'admin', label: 'Admin Dashboard', icon: Shield }] as const)
                  : []),
              ] as { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
            ).map((nav) => {
              const Icon = nav.icon;
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`w-full min-h-[42px] px-3 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate tabular-nums">{nav.label}</span>
                </button>
              );
            })}

            <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
              <button
                type="button"
                onClick={() => setIsDark((v) => !v)}
                className="w-full min-h-[42px] px-3 rounded-xl text-sm font-medium flex items-center gap-3 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[42px] px-3 rounded-xl text-sm font-medium flex items-center gap-3 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Quick Utility Row */}
        <div className="lg:hidden flex items-center justify-between gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'calls', label: 'Calls' },
              { id: 'notifications', label: unreadNotifs > 0 ? `Alerts (${unreadNotifs})` : 'Alerts' },
              ...(currentUser.role === 'admin' ? ([{ id: 'admin', label: 'Admin' }] as const) : []),
            ] as { id: ActiveTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'bg-teal-700 border-teal-700 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setIsDark((v) => !v)}
            className="min-h-[38px] px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 whitespace-nowrap shrink-0"
          >
            {isDark ? 'Light' : 'Dark'}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[38px] px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-red-600 whitespace-nowrap shrink-0"
          >
            Logout
          </button>
        </div>

        {/* Center Content Area */}
        <section className={isWideWorkspace ? 'lg:col-span-9' : 'lg:col-span-6'}>
          {activeTab === 'feed' && (
            <FeedView
              currentUser={currentUser}
              posts={posts}
              stories={stories}
              onRefresh={refreshAll}
              onUserUpdated={setCurrentUser}
              onNotify={showToast}
            />
          )}
          {activeTab === 'shorts' && (
            <ShortsView
              currentUser={currentUser}
              shorts={shorts}
              onRefresh={refreshAll}
              onUserUpdated={setCurrentUser}
              onNotify={showToast}
            />
          )}
          {activeTab === 'messages' && (
            <MessagesView
              currentUser={currentUser}
              users={users}
              onStartCall={startOutgoingCall}
              onUserUpdated={setCurrentUser}
              onNotify={showToast}
            />
          )}
          {activeTab === 'people' && (
            <PeopleView
              currentUser={currentUser}
              users={users}
              requests={requests}
              onRefresh={refreshAll}
              onUserUpdated={setCurrentUser}
              onStartCall={startOutgoingCall}
              onNotify={showToast}
            />
          )}
          {activeTab === 'calls' && (
            <CallsHistoryView
              currentUser={currentUser}
              users={users}
              calls={calls}
              onStartCall={startOutgoingCall}
            />
          )}
          {activeTab === 'notifications' && (
            <NotificationsView notifications={notifications} onRefresh={refreshAll} />
          )}
          {activeTab === 'profile' && (
            <ProfileView
              currentUser={currentUser}
              posts={posts}
              onUserUpdated={setCurrentUser}
              onNotify={showToast}
            />
          )}
          {activeTab === 'admin' && currentUser.role === 'admin' && (
            <AdminDashboardView
              currentUser={currentUser}
              onRefresh={refreshAll}
              onNotify={showToast}
            />
          )}
        </section>

        {/* Right Community Activity Rail */}
        {!isWideWorkspace && (
          <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4 sticky top-20">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Recent Activity</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('notifications')}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400"
                >
                  View all
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500">All caught up.</p>
              ) : (
                <div className="space-y-3">
                  {notifications.slice(0, 4).map((n) => (
                    <div key={n.id} className="flex items-start gap-2.5 text-xs">
                      <SafeImage
                        src={n.actorAvatar}
                        alt={n.actorName}
                        variant="avatar"
                        fallbackLabel={n.actorName}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-slate-700 dark:text-slate-300 leading-snug">
                          <strong className="font-semibold">{n.actorName}</strong> {n.message}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {formatRelativeTime(n.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-display text-sm font-bold">Quick Voice & Video Call</h2>
              <div className="space-y-2.5">
                {users
                  .filter((u) => u.id !== currentUser.id)
                  .slice(0, 3)
                  .map((u) => (
                    <div key={u.id} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <SafeImage
                          src={u.avatarUrl}
                          alt={u.name}
                          variant="avatar"
                          fallbackLabel={u.name}
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                        <span className="text-xs font-medium truncate">{u.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => startOutgoingCall(u, 'video')}
                        className="min-h-[32px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-700 hover:text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                      >
                        Call
                      </button>
                    </div>
                  ))}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
              <h2 className="font-display text-sm font-bold">Install &amp; Share App</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Apne phone par app ka logo install karein ya doston ko invite karein.
              </p>
              <div className="flex flex-col gap-2">
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={handleShareApp}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-700 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Copy App Link</span>
                </button>
              </div>
            </div>
          </aside>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (56px height -> total sticky <= 15% of viewport) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center">
        {(
          [
            { id: 'feed', label: 'Feed', icon: Home },
            { id: 'shorts', label: 'Shorts', icon: PlayCircle },
            { id: 'messages', label: 'Chat', icon: MessageCircle },
            { id: 'people', label: 'People', icon: Users },
            { id: 'profile', label: 'Profile', icon: User },
          ] as { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 ${
                active
                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {incomingCall && !activeCall && (
        <IncomingCallModal
          caller={incomingCall.caller}
          callType={incomingCall.type}
          onAccept={() => {
            setActiveCall({
              callId: incomingCall.callId,
              peer: incomingCall.caller,
              type: incomingCall.type,
              isCaller: false,
              incomingOffer: incomingCall.offer,
            });
            setIncomingCall(null);
          }}
          onDecline={() => {
            api
              .sendWebRtcSignal({
                targetUserId: incomingCall.caller.id,
                callId: incomingCall.callId,
                signalType: 'decline',
                callType: incomingCall.type,
              })
              .catch(() => {});
            setIncomingCall(null);
          }}
        />
      )}

      {activeCall && (
        <ActiveCallModal
          callId={activeCall.callId}
          peer={activeCall.peer}
          callType={activeCall.type}
          isCaller={activeCall.isCaller}
          incomingOffer={activeCall.incomingOffer}
          latestSignal={latestSignal}
          onEnd={handleEndCall}
        />
      )}

      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold">Invite Friends (Share Live Link)</h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                aria-label="Close share dialog"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Yeh link copy karein aur WhatsApp, Facebook ya SMS par doston ko bhejein. Pehli dafa AI Studio ke upar <strong>Share App</strong> icon se app ko public zaroor karein.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onClick={(e) => e.currentTarget.select()}
                className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs select-all focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="button"
                onClick={copyShareUrl}
                className="min-h-[42px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
              >
                {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{linkCopied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />

      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold">
          {toast}
        </div>
      )}
    </div>
  );
}
