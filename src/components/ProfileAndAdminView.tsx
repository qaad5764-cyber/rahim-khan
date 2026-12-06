import React, { useEffect, useState } from 'react';
import {
  Bell,
  Camera,
  CheckCircle2,
  ShieldAlert,
  Store,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type {
  NotificationItem,
  PostItem,
  ReportItem,
  UserProfile,
} from '../types/social';
import { SafeImage } from './BrandAndMedia';
import { FlutterGuideView } from './FlutterGuideView';
import { PlayStoreLaunchView } from './PlayStoreLaunchView';

interface ProfileViewProps {
  currentUser: UserProfile;
  posts: PostItem[];
  onUserUpdated: (user: UserProfile) => void;
  onNotify: (msg: string) => void;
}

export function ProfileView({
  currentUser,
  posts,
  onUserUpdated,
  onNotify,
}: ProfileViewProps) {
  const [name, setName] = useState(currentUser.name);
  const [bio, setBio] = useState(currentUser.bio);
  const [location, setLocation] = useState(currentUser.location);
  const [privacy, setPrivacy] = useState(currentUser.privacy);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(currentUser.name);
    setBio(currentUser.bio);
    setLocation(currentUser.location);
    setPrivacy(currentUser.privacy);
  }, [currentUser.id, currentUser.name, currentUser.bio, currentUser.location, currentUser.privacy]);

  const myPosts = posts.filter((p) => p.authorId === currentUser.id);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({ name, bio, location, privacy });
      onUserUpdated(res.user);
      onNotify('Profile and privacy settings saved.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'avatarUrl' | 'coverUrl'
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const uploaded = await api.uploadMedia(file);
    const res = await api.updateProfile({ [field]: uploaded.url });
    onUserUpdated(res.user);
    onNotify(field === 'avatarUrl' ? 'Profile photo updated.' : 'Cover photo updated.');
  }

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="relative h-48 sm:h-56 bg-slate-200 dark:bg-slate-800">
          <SafeImage
            src={currentUser.coverUrl}
            alt="Profile cover"
            className="w-full h-full object-cover"
          />
          <label className="absolute bottom-3 right-3 min-h-[38px] px-3 rounded-lg bg-black/65 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-black/80">
            <Camera className="w-3.5 h-3.5" />
            <span>Change Cover</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e, 'coverUrl')}
            />
          </label>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-14 sm:-mt-16 mb-4">
            <div className="relative w-24 h-24 rounded-2xl overflow-hidden ring-4 ring-white dark:ring-slate-900 bg-white dark:bg-slate-800">
              <SafeImage
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                variant="avatar"
                fallbackLabel={currentUser.name}
                className="w-full h-full object-cover"
              />
              <label
                aria-label="Update profile picture"
                className="absolute bottom-1 right-1 w-7 h-7 rounded-lg bg-black/70 text-white flex items-center justify-center cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e, 'avatarUrl')}
                />
              </label>
            </div>

            <div className="flex items-center gap-5 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  {currentUser.followers.length}
                </strong>{' '}
                Followers
              </span>
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  {currentUser.following.length}
                </strong>{' '}
                Following
              </span>
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  {currentUser.friends.length}
                </strong>{' '}
                Friends
              </span>
              <span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  {myPosts.length}
                </strong>{' '}
                Posts
              </span>
            </div>
          </div>

          <h2 className="font-display text-xl font-bold">{currentUser.name}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            @{currentUser.username} · {currentUser.location} · Role: {currentUser.role}
          </p>
          <p className="text-sm text-slate-700 dark:text-slate-300 mt-3">{currentUser.bio}</p>
        </div>
      </section>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <h3 className="font-display text-sm font-bold">Edit Profile & Privacy Settings</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Profile Visibility</label>
            <select
              value={privacy.profileVisibility}
              onChange={(e) =>
                setPrivacy((p) => ({
                  ...p,
                  profileVisibility: e.target.value as 'public' | 'friends',
                }))
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="public">Public</option>
              <option value="friends">Friends Only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Allow Calls From</label>
            <select
              value={privacy.allowCallsFrom}
              onChange={(e) =>
                setPrivacy((p) => ({
                  ...p,
                  allowCallsFrom: e.target.value as 'everyone' | 'friends' | 'nobody',
                }))
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="everyone">Everyone</option>
              <option value="friends">Friends Only</option>
              <option value="nobody">Nobody</option>
            </select>
          </div>
          <label className="flex items-center gap-2.5 pt-5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={privacy.showOnlineStatus}
              onChange={(e) =>
                setPrivacy((p) => ({ ...p, showOnlineStatus: e.target.checked }))
              }
            />
            <span>Show active status</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onOpenProfile: (userId: string) => void;
  onRefresh: () => Promise<void>;
}

export function NotificationsView({
  notifications,
  onOpenProfile,
  onRefresh,
}: NotificationsViewProps) {
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  async function enableAlerts() {
    if (typeof Notification === 'undefined') return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
    } catch {
      // ignore
    }
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <h2 className="font-display text-base font-bold">Notifications</h2>
        </div>
        <div className="flex items-center gap-2">
          {typeof Notification !== 'undefined' && notifPerm !== 'granted' && (
            <button
              type="button"
              onClick={enableAlerts}
              className="min-h-[36px] px-3 rounded-lg bg-teal-700 text-white text-xs font-semibold"
            >
              Enable Phone Alerts
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await api.markAllNotificationsRead();
              await onRefresh();
            }}
            className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Mark All Read
          </button>
        </div>
      </div>

      {notifications.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">No notifications yet.</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onOpenProfile(n.actorId)}
              className={`w-full py-3 px-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                n.read ? 'opacity-75' : 'bg-teal-50/40 dark:bg-teal-950/20'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <SafeImage
                  src={n.actorAvatar}
                  alt={n.actorName}
                  variant="avatar"
                  fallbackLabel={n.actorName}
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <p className="text-sm truncate">
                  <strong className="font-semibold">{n.actorName}</strong> {n.message}
                </p>
              </div>
              <span className="text-xs text-slate-400 tabular-nums shrink-0">
                {formatRelativeTime(n.createdAt)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface AdminDashboardViewProps {
  currentUser: UserProfile;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function AdminDashboardView({
  currentUser,
  onRefresh,
  onNotify,
}: AdminDashboardViewProps) {
  const [data, setData] = useState<{
    analytics: {
      totalUsers: number;
      activeUsers: number;
      totalPosts: number;
      totalMessages: number;
      openReports: number;
      activeStories: number;
    };
    users: UserProfile[];
    reports: ReportItem[];
    posts: PostItem[];
  } | null>(null);
  const [adminSubTab, setAdminSubTab] = useState<'moderation' | 'playstore' | 'database'>('moderation');
  const [error, setError] = useState('');

  async function loadAdmin() {
    try {
      const res = await api.getAdminOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin overview unavailable.');
    }
  }

  useEffect(() => {
    loadAdmin();
  }, []);

  if (currentUser.role !== 'admin') {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="font-display text-base font-bold">Administrator Access Required</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Switch to the Rahim (Admin) demo account to manage users, review reports, and inspect platform analytics.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-sm text-red-600">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-sm text-slate-500">
        Loading platform analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setAdminSubTab('moderation')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
              adminSubTab === 'moderation'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Moderation &amp; Users
          </button>
          <button
            type="button"
            onClick={() => setAdminSubTab('playstore')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              adminSubTab === 'playstore'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Play Store &amp; APK</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSubTab('database')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
              adminSubTab === 'database'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            SQL Backup &amp; Flutter Code
          </button>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 px-2">
          Admin Only
        </span>
      </div>

      {adminSubTab === 'playstore' ? (
        <PlayStoreLaunchView currentUser={currentUser} onNotify={onNotify} />
      ) : adminSubTab === 'database' ? (
        <FlutterGuideView />
      ) : (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Users', value: data.analytics.totalUsers },
          { label: 'Active Accounts', value: data.analytics.activeUsers },
          { label: 'Total Posts', value: data.analytics.totalPosts },
          { label: 'Messages Sent', value: data.analytics.totalMessages },
          { label: 'Active Stories', value: data.analytics.activeStories },
          { label: 'Open Reports', value: data.analytics.openReports },
        ].map((metric) => (
          <div
            key={metric.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{metric.label}</p>
            <p className="font-display text-2xl font-bold mt-1 tabular-nums">{metric.value}</p>
          </div>
        ))}
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-sm font-bold">Moderation Reports Queue</h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.reports.map((rep) => (
            <div key={rep.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {rep.targetType.toUpperCase()} · {rep.reason}
                </p>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  Reported by {rep.reporterName} · Target: "{rep.targetSummary}" · Status:{' '}
                  <strong className="text-slate-800 dark:text-slate-200">{rep.status}</strong>
                </p>
              </div>
              {rep.status === 'open' && (
                <div className="flex items-center gap-2">
                  {rep.targetType === 'post' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.resolveReport(rep.id, 'remove_content');
                        await loadAdmin();
                        await onRefresh();
                        onNotify('Harmful post removed and report closed.');
                      }}
                      className="min-h-[36px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Content</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await api.resolveReport(rep.id, 'dismiss');
                      await loadAdmin();
                      onNotify('Report dismissed.');
                    }}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Dismiss</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="font-display text-sm font-bold">User Accounts Management</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-2.5 pr-4">User</th>
                <th className="py-2.5 pr-4">Email</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4 font-medium">{u.name}</td>
                  <td className="py-3 pr-4 text-xs text-slate-500">{u.email}</td>
                  <td className="py-3 pr-4 text-xs">{u.role}</td>
                  <td className="py-3 pr-4 text-xs font-semibold">
                    {u.suspended ? (
                      <span className="text-red-600">Suspended</span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">Active</span>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    {u.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.toggleSuspendUser(u.id);
                          await loadAdmin();
                          await onRefresh();
                          onNotify(u.suspended ? 'Account restored.' : 'Account suspended.');
                        }}
                        className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        {u.suspended ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                        <span>{u.suspended ? 'Restore' : 'Suspend'}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}
    </div>
  );
}
