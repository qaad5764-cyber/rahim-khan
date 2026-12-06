import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  Search,
  Share2,
  Shield,
  Store,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { BrandLogo, SafeImage } from './components/BrandAndMedia';
import { FeedView } from './components/FeedView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { MessagesView } from './components/MessagesView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  ActiveCallModal,
  CallsHistoryView,
  IncomingCallModal,
  PeopleView,
  type WebRtcSignalEvent,
} from './components/PeopleAndCallsView';
import { PlayStoreLaunchView } from './components/PlayStoreLaunchView';
import {
  AdminDashboardView,
  NotificationsView,
  ProfileView,
} from './components/ProfileAndAdminView';
import { ShortsView } from './components/ShortsView';
import { UserProfileView } from './components/UserProfileView';
import {
  api,
  ApiError,
  formatRelativeTime,
  getStoredToken,
  getStoredUser,
  setStoredToken,
  setStoredUser,
} from './lib/api';
import { initGlobalMediaExclusiveSync, pauseAllNonCallMedia } from './lib/mediaPlayerSync';
import {
  connectRealtimeWs,
  disconnectRealtimeWs,
  subscribeRealtimeWs,
  unlockSharedAudioContext,
} from './lib/realtimeWs';
import { clearVaultSession, loadVaultSession, saveVaultSession } from './lib/sessionVault';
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
  | 'user_profile'
  | 'playstore'
  | 'admin';

function readInitialDeepLink(): {
  tab: ActiveTab;
  searchOpen: boolean;
  userId: string | null;
} {
  if (typeof window === 'undefined') {
    return { tab: 'feed', searchOpen: false, userId: null };
  }
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get('tab');
  const allowedTabs: ActiveTab[] = [
    'feed',
    'shorts',
    'messages',
    'people',
    'calls',
    'notifications',
    'profile',
    'playstore',
    'admin',
  ];
  const targetUser = params.get('user');
  const openSearch = params.get('search') === '1';

  if (params.has('tab') || params.has('search') || params.has('user')) {
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // ignore history error
    }
  }

  if (targetUser) {
    return { tab: 'user_profile', searchOpen: false, userId: targetUser };
  }
  const tab = allowedTabs.includes(rawTab as ActiveTab) ? (rawTab as ActiveTab) : 'feed';
  return { tab, searchOpen: openSearch, userId: null };
}

export default function App() {
  const initialDeepLinkRef = useRef(readInitialDeepLink());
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

  const [currentUser, setCurrentUserState] = useState<UserProfile | null>(() => getStoredUser());
  const setCurrentUser = useCallback((next: UserProfile | null) => {
    setCurrentUserState(next);
    setStoredUser(next);
  }, []);
  const [booting, setBooting] = useState(() => !getStoredUser());
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialDeepLinkRef.current.tab);
  const [returnTab, setReturnTab] = useState<ActiveTab>('feed');
  const [viewedUserId, setViewedUserId] = useState<string | null>(initialDeepLinkRef.current.userId);
  const [searchOpen, setSearchOpen] = useState(initialDeepLinkRef.current.searchOpen);
  const [headerSearchInput, setHeaderSearchInput] = useState('');
  const [externalFeedQuery, setExternalFeedQuery] = useState('');
  const [focusedShortId, setFocusedShortId] = useState<string | null>(null);
  const [initialChatUserId, setInitialChatUserId] = useState<string | null>(null);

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
  const [signalsByCall, setSignalsByCall] = useState<Record<string, WebRtcSignalEvent[]>>({});
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const lastSignalSeqRef = useRef(0);
  const seenSignalSeqsRef = useRef<Set<number>>(new Set());
  const usersCountRef = useRef(0);
  usersCountRef.current = users.length;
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
    try {
      const meRes = await api.me();
      const activeToken = meRes.token || getStoredToken();
      if (meRes.token && !getStoredToken()) {
        setStoredToken(meRes.token);
      }
      setCurrentUser(meRes.user);
      if (activeToken) {
        saveVaultSession(activeToken, meRes.user).catch(() => {});
      }

      const [usersRes, postsRes, storiesRes, shortsRes, reqRes, notifRes, callsRes] =
        await Promise.allSettled([
          api.listUsers(),
          api.listPosts(),
          api.listStories(),
          api.listShorts(),
          api.listFriendRequests(),
          api.listNotifications(),
          api.listCalls(),
        ]);

      if (usersRes.status === 'fulfilled') setUsers(usersRes.value.users);
      if (postsRes.status === 'fulfilled') setPosts(postsRes.value.posts);
      if (storiesRes.status === 'fulfilled') setStories(storiesRes.value.stories);
      if (shortsRes.status === 'fulfilled') setShorts(shortsRes.value.shorts);
      if (reqRes.status === 'fulfilled') setRequests(reqRes.value.requests);
      if (notifRes.status === 'fulfilled') setNotifications(notifRes.value.notifications);
      if (callsRes.status === 'fulfilled') setCalls(callsRes.value.calls);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setStoredToken(null);
        setCurrentUser(null);
        clearVaultSession().catch(() => {});
      }
    }
  }, [setCurrentUser]);

  useEffect(() => {
    initGlobalMediaExclusiveSync();
    async function hydrate() {
      if (!getStoredToken() || !getStoredUser()) {
        const vault = await loadVaultSession();
        if (vault) {
          setStoredToken(vault.token);
          setCurrentUser(vault.user);
        }
      }
      await refreshAll();
      setBooting(false);
    }
    hydrate();
  }, [refreshAll, setCurrentUser]);

  const handleIncomingWebRtcSignal = useCallback((sig: WebRtcSignalEvent) => {
    if (typeof sig.seq === 'number') {
      if (seenSignalSeqsRef.current.has(sig.seq)) return;
      seenSignalSeqsRef.current.add(sig.seq);
      if (sig.seq > lastSignalSeqRef.current) {
        lastSignalSeqRef.current = sig.seq;
      }
    }

    if (sig.signalType === 'offer' && sig.payload) {
      pauseAllNonCallMedia();
      setIncomingCall({
        callId: sig.callId,
        caller: sig.fromUser,
        type: sig.callType,
        offer: sig.payload as RTCSessionDescriptionInit,
      });
      if (
        typeof document !== 'undefined' &&
        document.hidden &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        const title = `Incoming ${sig.callType === 'video' ? 'Video' : 'Voice'} Call`;
        const options: NotificationOptions = {
          body: `${sig.fromUser.name} is calling you on RAHIM ULLAH KHAN`,
          icon: '/pwa-192x192.png',
          tag: `call_${sig.callId}`,
        };
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready
            .then((reg) => reg.showNotification(title, options))
            .catch(() => {
              new Notification(title, options);
            });
        } else {
          new Notification(title, options);
        }
      }
    } else if (sig.signalType === 'hangup' || sig.signalType === 'decline') {
      setIncomingCall((prev) => (prev && prev.callId === sig.callId ? null : prev));
      setSignalsByCall((prev) => ({
        ...prev,
        [sig.callId]: [...(prev[sig.callId] || []), sig],
      }));
    } else {
      setSignalsByCall((prev) => ({
        ...prev,
        [sig.callId]: [...(prev[sig.callId] || []), sig],
      }));
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!currentUser) {
      disconnectRealtimeWs();
      return;
    }

    if (token) {
      connectRealtimeWs(token);
    }

    const unsubWs = subscribeRealtimeWs((packet) => {
      if (packet.type === 'webrtc_signal' && packet.data) {
        handleIncomingWebRtcSignal(packet.data as WebRtcSignalEvent);
      } else if (
        packet.type === 'presence_update' &&
        packet.data &&
        Array.isArray((packet.data as { onlineUserIds?: string[] }).onlineUserIds)
      ) {
        setOnlineUserIds((packet.data as { onlineUserIds: string[] }).onlineUserIds);
      } else if (
        packet.type === 'feed_update' ||
        packet.type === 'notification' ||
        packet.type === 'chat_message'
      ) {
        refreshAll();
      }
    });

    const esUrl = token ? `/api/events?token=${encodeURIComponent(token)}` : '/api/events';
    const es = new EventSource(esUrl);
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
        handleIncomingWebRtcSignal(sig);
      } catch {
        // ignore malformed signal
      }
    });

    return () => {
      unsubWs();
      es.close();
    };
  }, [currentUser?.id, refreshAll, handleIncomingWebRtcSignal]);

  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    async function pollSignals() {
      try {
        const res = await api.pollWebRtcSignals(lastSignalSeqRef.current);
        if (cancelled) return;
        setOnlineUserIds(res.onlineUserIds || []);
        if (
          typeof res.usersCount === 'number' &&
          usersCountRef.current > 0 &&
          res.usersCount !== usersCountRef.current
        ) {
          refreshAll();
        }
        for (const sig of res.signals) {
          handleIncomingWebRtcSignal(sig);
        }
      } catch {
        // ignore transient poll error
      }
    }
    pollSignals();
    const intervalMs = activeCall || incomingCall ? 700 : 4000;
    const timer = setInterval(pollSignals, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [currentUser?.id, activeCall, incomingCall, handleIncomingWebRtcSignal, refreshAll]);

  useEffect(() => {
    if (!currentUser) return;
    if (
      activeTab === 'people' ||
      activeTab === 'calls' ||
      activeTab === 'messages' ||
      activeTab === 'feed'
    ) {
      refreshAll();
    }
  }, [activeTab, currentUser?.id, refreshAll]);

  function startOutgoingCall(peer: UserProfile, type: 'audio' | 'video') {
    pauseAllNonCallMedia();
    unlockSharedAudioContext();
    const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setActiveCall({ callId, peer, type, isCaller: true });
  }

  function openUserProfile(userId: string) {
    if (!userId) return;
    if (currentUser && userId === currentUser.id) {
      setViewedUserId(null);
      setActiveTab('profile');
    } else {
      if (activeTab !== 'user_profile') {
        setReturnTab(activeTab);
      }
      setViewedUserId(userId);
      setActiveTab('user_profile');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openDirectChat(userId: string) {
    setInitialChatUserId(userId);
    setActiveTab('messages');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openShortById(shortId: string) {
    setFocusedShortId(shortId);
    setActiveTab('shorts');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAuthSuccess(session: AuthSession) {
    setStoredToken(session.token);
    setCurrentUser(session.user);
    saveVaultSession(session.token, session.user).catch(() => {});
    connectRealtimeWs(session.token);
    refreshAll();
  }

  function handleLogout() {
    api.logout().catch(() => {});
    disconnectRealtimeWs();
    clearVaultSession().catch(() => {});
    setStoredToken(null);
    setCurrentUser(null);
    setActiveCall(null);
    setIncomingCall(null);
    setSignalsByCall({});
    lastSignalSeqRef.current = 0;
    seenSignalSeqsRef.current.clear();
    setActiveTab('feed');
  }

  async function handleEndCall(durationSec: number) {
    if (!activeCall) return;
    const endedCall = activeCall;
    setActiveCall(null);
    setSignalsByCall((prev) => {
      const next = { ...prev };
      delete next[endedCall.callId];
      return next;
    });
    await api.logCall({
      calleeId: endedCall.peer.id,
      callType: endedCall.type,
      status: 'completed',
      durationSec,
    });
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

  const isWideWorkspace =
    activeTab === 'messages' || activeTab === 'admin' || activeTab === 'playstore';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 lg:pb-10">
      {/* Top Bar with Global Search */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-5">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setViewedUserId(null);
              setActiveTab('feed');
            }}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 text-left"
          >
            <BrandLogo size={28} />
            <span className="font-display text-sm sm:text-base font-extrabold tracking-tight hidden sm:inline">
              RAHIM ULLAH KHAN
            </span>
          </button>

          {/* Global Cross-Platform Search Bar */}
          <div className="relative flex-1 max-w-xs sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={headerSearchInput}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setHeaderSearchInput(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search IDs, people, posts, videos..."
              aria-label="Global search"
              className="w-full min-h-[38px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Zone 2: 5 concise single-line social nav links */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium">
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
                  onClick={() => {
                    setViewedUserId(null);
                    setActiveTab(item.id);
                  }}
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
              className="min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Invite Friends</span>
              <span className="sm:hidden">Invite</span>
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
              onClick={() => {
                setViewedUserId(null);
                setActiveTab('profile');
              }}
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
                { id: 'playstore', label: 'Play Store & APK', icon: Store },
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
                  onClick={() => {
                    setViewedUserId(null);
                    setActiveTab(nav.id);
                  }}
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
              { id: 'playstore', label: 'Play Store' },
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
          <PWAInstallButton compact onOpenPlayStoreHub={() => setActiveTab('playstore')} />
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
              externalSearchQuery={externalFeedQuery}
              onOpenProfile={openUserProfile}
              onRefresh={refreshAll}
              onUserUpdated={setCurrentUser}
              onNotify={showToast}
            />
          )}
          {activeTab === 'shorts' && (
            <ShortsView
              currentUser={currentUser}
              shorts={shorts}
              focusedShortId={focusedShortId}
              onOpenProfile={openUserProfile}
              onRefresh={refreshAll}
              onUserUpdated={setCurrentUser}
              onNotify={showToast}
            />
          )}
          {activeTab === 'messages' && (
            <MessagesView
              currentUser={currentUser}
              users={users}
              initialChatUserId={initialChatUserId}
              onClearInitialChat={() => setInitialChatUserId(null)}
              onOpenProfile={openUserProfile}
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
              onlineUserIds={onlineUserIds}
              onOpenProfile={openUserProfile}
              onOpenChat={openDirectChat}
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
              onlineUserIds={onlineUserIds}
              onOpenProfile={openUserProfile}
              onStartCall={startOutgoingCall}
            />
          )}
          {activeTab === 'notifications' && (
            <NotificationsView
              notifications={notifications}
              onOpenProfile={openUserProfile}
              onRefresh={refreshAll}
            />
          )}
          {activeTab === 'profile' && (
            <ProfileView
              currentUser={currentUser}
              posts={posts}
              onUserUpdated={setCurrentUser}
              onNotify={showToast}
            />
          )}
          {activeTab === 'user_profile' && (() => {
            const viewedUser = users.find((u) => u.id === viewedUserId);
            if (!viewedUser) {
              return (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
                  <p className="text-sm text-slate-500">User profile could not be found.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab(returnTab === 'user_profile' ? 'feed' : returnTab)}
                    className="min-h-[38px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                  >
                    Go Back
                  </button>
                </div>
              );
            }
            return (
              <UserProfileView
                profileUser={viewedUser}
                currentUser={currentUser}
                allUsers={users}
                posts={posts}
                shorts={shorts}
                requests={requests}
                onlineUserIds={onlineUserIds}
                onBack={() => {
                  setViewedUserId(null);
                  setActiveTab(returnTab === 'user_profile' ? 'feed' : returnTab);
                }}
                onRefresh={refreshAll}
                onUserUpdated={setCurrentUser}
                onOpenProfile={openUserProfile}
                onStartCall={startOutgoingCall}
                onOpenChat={openDirectChat}
                onOpenShort={openShortById}
                onNotify={showToast}
              />
            );
          })()}
          {activeTab === 'playstore' && (
            <PlayStoreLaunchView currentUser={currentUser} onNotify={showToast} />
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
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => openUserProfile(n.actorId)}
                      className="w-full flex items-start gap-2.5 text-xs text-left hover:opacity-80"
                    >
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
                    </button>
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
                  .map((u) => {
                    const isOnline = onlineUserIds.includes(u.id);
                    return (
                      <div key={u.id} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openUserProfile(u.id)}
                          className="flex items-center gap-2 min-w-0 text-left hover:text-teal-700 dark:hover:text-teal-400"
                        >
                          <div className="relative shrink-0">
                            <SafeImage
                              src={u.avatarUrl}
                              alt={u.name}
                              variant="avatar"
                              fallbackLabel={u.name}
                              className="w-8 h-8 rounded-full object-cover"
                            />
                            {isOnline && (
                              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                            )}
                          </div>
                          <span className="text-xs font-medium truncate">{u.name}</span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startOutgoingCall(u, 'audio')}
                            aria-label={`Voice call ${u.name}`}
                            className="min-h-[32px] px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-700 hover:text-white text-[11px] font-semibold transition-colors"
                          >
                            Voice
                          </button>
                          <button
                            type="button"
                            onClick={() => startOutgoingCall(u, 'video')}
                            aria-label={`Video call ${u.name}`}
                            className="min-h-[32px] px-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold transition-colors"
                          >
                            Video
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
              <h2 className="font-display text-sm font-bold">Mobile App &amp; Play Store</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Phone par install karein, Play Store .AAB/.APK banayein ya doston ko invite karein.
              </p>
              <div className="flex flex-col gap-2">
                <PWAInstallButton onOpenPlayStoreHub={() => setActiveTab('playstore')} />
                <button
                  type="button"
                  onClick={() => setActiveTab('playstore')}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Store className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  <span>Play Store Launch Hub</span>
                </button>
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

      {/* Mobile Bottom Tab Bar (Native Android/Play Store feel with safe-area padding & unread badges) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[56px] pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center">
        {(
          [
            { id: 'feed', label: 'Feed', icon: Home, badge: 0 },
            { id: 'shorts', label: 'Shorts', icon: PlayCircle, badge: 0 },
            { id: 'messages', label: 'Chat', icon: MessageCircle, badge: 0 },
            { id: 'people', label: 'People', icon: Users, badge: incomingRequests },
            { id: 'profile', label: 'Profile', icon: User, badge: unreadNotifs },
          ] as { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }>; badge: number }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setViewedUserId(null);
                  setActiveTab(tab.id);
                }}
                className={`h-14 flex flex-col items-center justify-center gap-0.5 relative ${
                active
                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {tab.badge > 9 ? '9+' : tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {incomingCall && !activeCall && (
        <IncomingCallModal
          caller={incomingCall.caller}
          callType={incomingCall.type}
          onAccept={(mode) => {
            setActiveCall({
              callId: incomingCall.callId,
              peer: incomingCall.caller,
              type: mode || incomingCall.type,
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

      <GlobalSearchModal
        isOpen={searchOpen}
        initialQuery={headerSearchInput}
        currentUser={currentUser}
        users={users}
        posts={posts}
        shorts={shorts}
        onlineUserIds={onlineUserIds}
        onClose={() => {
          setSearchOpen(false);
          setHeaderSearchInput('');
        }}
        onOpenProfile={openUserProfile}
        onStartCall={startOutgoingCall}
        onOpenChat={openDirectChat}
        onOpenShort={openShortById}
        onOpenFeedSearch={(q) => {
          setExternalFeedQuery(q);
          setActiveTab('feed');
        }}
      />

      {activeCall && (
        <ActiveCallModal
          callId={activeCall.callId}
          peer={activeCall.peer}
          callType={activeCall.type}
          isCaller={activeCall.isCaller}
          incomingOffer={activeCall.incomingOffer}
          signalsForCall={signalsByCall[activeCall.callId] || []}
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
