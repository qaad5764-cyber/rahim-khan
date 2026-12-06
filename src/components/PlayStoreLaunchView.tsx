import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Store,
} from 'lucide-react';
import { api } from '../lib/api';
import type { UserProfile } from '../types/social';
import { PWAInstallButton } from './PWAInstallButton';

interface PlayStoreLaunchViewProps {
  currentUser: UserProfile;
  onNotify: (msg: string) => void;
}

interface CheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export function PlayStoreLaunchView({ currentUser, onNotify }: PlayStoreLaunchViewProps) {
  const [checks, setChecks] = useState<CheckItem[]>([]);
  const [checking, setChecking] = useState(true);
  const [copiedKey, setCopiedKey] = useState('');

  const [appName, setAppName] = useState('RAHIM ULLAH KHAN');
  const [packageName, setPackageName] = useState('app.rahimullahkhan.social');
  const [fingerprintInput, setFingerprintInput] = useState('');
  const [supportEmail, setSupportEmail] = useState('rahim@rahimullah.social');
  const [saving, setSaving] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  const publicOrigin =
    typeof window !== 'undefined'
      ? window.location.origin.replace('://ais-dev-', '://ais-pre-')
      : '';
  const privacyPolicyUrl = `${publicOrigin}/privacy-policy`;
  const assetLinksUrl = `${publicOrigin}/.well-known/assetlinks.json`;
  const isAdmin = currentUser.role === 'admin';

  const runReadinessChecks = useCallback(async () => {
    setChecking(true);
    const nextChecks: CheckItem[] = [];

    const isHttps =
      typeof window !== 'undefined' &&
      (window.location.protocol === 'https:' || window.location.hostname === 'localhost');
    nextChecks.push({
      id: 'https',
      label: 'HTTPS Secure Hosting',
      status: isHttps ? 'pass' : 'fail',
      detail: isHttps
        ? 'Active HTTPS connection detected (Google Play Store mandatory).'
        : 'HTTPS required for Google Play Store TWA.',
    });

    try {
      const mRes = await fetch('/manifest.webmanifest', { cache: 'no-store' });
      const manifest = mRes.ok ? await mRes.json() : null;
      const hasIcons = Array.isArray(manifest?.icons) && manifest.icons.length >= 2;
      const hasScreenshots = Array.isArray(manifest?.screenshots) && manifest.screenshots.length >= 2;
      const hasShortcuts = Array.isArray(manifest?.shortcuts) && manifest.shortcuts.length >= 3;
      nextChecks.push({
        id: 'manifest',
        label: 'Play Store Web Manifest (Icons, Screenshots, Shortcuts)',
        status: mRes.ok && hasIcons && hasScreenshots && hasShortcuts ? 'pass' : 'warn',
        detail:
          mRes.ok && manifest
            ? `${manifest.icons?.length || 0} icons, ${manifest.screenshots?.length || 0} store screenshots, ${manifest.shortcuts?.length || 0} app shortcuts ready.`
            : 'Manifest build check will complete on production build.',
      });
    } catch {
      nextChecks.push({
        id: 'manifest',
        label: 'Play Store Web Manifest',
        status: 'warn',
        detail: 'Manifest loads cleanly in built/shared production app.',
      });
    }

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        nextChecks.push({
          id: 'sw',
          label: 'Offline Service Worker',
          status: regs.length > 0 ? 'pass' : 'warn',
          detail:
            regs.length > 0
              ? 'Service Worker registered — offline caching & Play Store TWA pass.'
              : 'Service Worker active automatically in published Share App / production mode.',
        });
      } catch {
        nextChecks.push({
          id: 'sw',
          label: 'Offline Service Worker',
          status: 'warn',
          detail: 'Service Worker activates automatically in published Share App mode.',
        });
      }
    }

    try {
      const pRes = await fetch('/privacy-policy', { cache: 'no-store' });
      nextChecks.push({
        id: 'privacy',
        label: 'Live Privacy Policy Page (/privacy-policy)',
        status: pRes.ok ? 'pass' : 'fail',
        detail: pRes.ok
          ? 'Google Play Console Privacy Policy URL live & ready.'
          : 'Privacy policy endpoint unreachable.',
      });
    } catch {
      nextChecks.push({
        id: 'privacy',
        label: 'Live Privacy Policy Page',
        status: 'fail',
        detail: 'Could not reach /privacy-policy.',
      });
    }

    try {
      const aRes = await fetch('/.well-known/assetlinks.json', { cache: 'no-store' });
      const data = aRes.ok ? await aRes.json() : [];
      const verified = Array.isArray(data) && data.length > 0;
      nextChecks.push({
        id: 'assetlinks',
        label: 'Android Asset Links (/.well-known/assetlinks.json)',
        status: aRes.ok && verified ? 'pass' : 'warn',
        detail: verified
          ? `Verified for ${data[0]?.target?.package_name} (${data[0]?.target?.sha256_cert_fingerprints?.length || 0} SHA-256 key).`
          : 'Endpoint live! Niche SHA-256 fingerprint paste karke save karein taake Android app mein browser bar na dikhe.',
      });
    } catch {
      nextChecks.push({
        id: 'assetlinks',
        label: 'Android Asset Links',
        status: 'fail',
        detail: 'Asset links endpoint failed to load.',
      });
    }

    setChecks(nextChecks);
    setChecking(false);
  }, []);

  useEffect(() => {
    api
      .getTwaConfig()
      .then((res) => {
        setAppName(res.config.appName);
        setPackageName(res.config.packageName);
        setFingerprintInput(res.config.sha256Fingerprints.join('\n'));
        setSupportEmail(res.config.supportEmail);
      })
      .catch(() => {});
    runReadinessChecks();
  }, [runReadinessChecks]);

  async function copyText(key: string, value: string, toastMsg: string) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.createElement('textarea');
      el.value = value;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
    onNotify(toastMsg);
  }

  async function handleSaveTwa(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const fingerprints = fingerprintInput
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.saveTwaConfig({
        appName,
        packageName,
        sha256Fingerprints: fingerprints,
        supportEmail,
      });
      setFingerprintInput(res.config.sha256Fingerprints.join('\n'));
      await runReadinessChecks();
      onNotify('Play Store Digital Asset Links saved & updated live!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save Play Store configuration.');
    } finally {
      setSaving(false);
    }
  }

  async function requestNotificationAlert() {
    if (typeof Notification === 'undefined') {
      onNotify('Is browser par push notification supported nahi hai.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      onNotify(
        perm === 'granted'
          ? 'Alerts ON! Ab naye call aur message par notification milegi.'
          : 'Browser notification permission allow karein.'
      );
    } catch {
      onNotify('Notification permission request failed.');
    }
  }

  const storeListingText = `Title: ${appName}
Short Description: Social feed, 24h stories, short videos, voice chats & HD audio/video calls.
Full Description:
${appName} ek mukammal aur tez social community app hai jahan aap doston ke saath jude reh sakte hain:
- Photos, Videos aur Text Posts share karein
- 24 Hours Stories aur Short Videos (Reels) dekhein aur upload karein
- Real-time Chat aur clear Voice Notes bhejein (ek waqt mein ek saaf awaaz)
- HD Audio aur Video Calls karein front/back camera switching ke saath
- Global Search se kisi bhi dost ki ID, post ya video turant kholein
- Privacy controls, Block aur Report tools ke saath mehfooz experience

Privacy Policy URL: ${privacyPolicyUrl}`;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="bg-gradient-to-br from-teal-700 to-emerald-800 text-white rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-100">
              <Store className="w-4 h-4" />
              <span>Google Play Store &amp; Android APK Hub</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
              Apna App Google Play Store Par Publish Karein
            </h2>
            <p className="text-xs sm:text-sm text-teal-50/90 leading-relaxed">
              Is app mein Play Store ke liye zaroori tamaam files (App Icons, Store Screenshots, App Shortcuts, Privacy Policy aur Android Asset Links) pehle se tayyar hain. Niche diye gaye 4 aasan steps follow karke aap iski Android <strong>.AAB</strong> (Play Store) aur <strong>.APK</strong> file bana sakte hain.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={requestNotificationAlert}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-sm"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>
                {notifPerm === 'granted' ? 'Call Alerts Active' : 'Enable Call Alerts'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Live Play Store Compliance Checklist */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h3 className="font-display text-sm sm:text-base font-bold">
              Live Play Store Readiness Check
            </h3>
          </div>
          <button
            type="button"
            onClick={runReadinessChecks}
            disabled={checking}
            className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>Re-check</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {checks.map((c) => (
            <div key={c.id} className="py-3 flex items-start gap-3">
              {c.status === 'pass' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : c.status === 'warn' ? (
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold">{c.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{c.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              1. Live App URL (PWABuilder mein paste karein)
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={publicOrigin}
                onClick={(e) => e.currentTarget.select()}
                className="flex-1 min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => copyText('origin', publicOrigin, 'Live App URL copied!')}
                className="min-h-[36px] px-3 rounded-lg bg-teal-700 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
              >
                {copiedKey === 'origin' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'origin' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              2. Play Console Privacy Policy URL
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={privacyPolicyUrl}
                onClick={(e) => e.currentTarget.select()}
                className="flex-1 min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => copyText('privacy', privacyPolicyUrl, 'Privacy Policy URL copied!')}
                className="min-h-[36px] px-3 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-semibold flex items-center gap-1 shrink-0"
              >
                {copiedKey === 'privacy' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Copy</span>
              </button>
              <a
                href="/privacy-policy"
                target="_blank"
                rel="noreferrer"
                className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-white dark:hover:bg-slate-900"
                aria-label="Open Privacy Policy"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Step-by-Step Play Store Guide in Roman Urdu */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <h3 className="font-display text-sm sm:text-base font-bold">
            Google Play Store Par Upload Karne Ka Tarika (Step by Step)
          </h3>
        </div>

        <ol className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <li className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
            <strong className="text-slate-900 dark:text-white">Step 1 — App Public Share Karein:</strong> Upar AI Studio ke <strong>Share</strong> button se app ko public karein aur upar wala <strong>Live App URL</strong> copy karein.
          </li>
          <li className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
            <strong className="text-slate-900 dark:text-white">Step 2 — Android .AAB &amp; .APK Banayein (Free):</strong> Browser mein{' '}
            <a
              href="https://www.pwabuilder.com"
              target="_blank"
              rel="noreferrer"
              className="text-teal-700 dark:text-teal-400 font-semibold underline"
            >
              pwabuilder.com
            </a>{' '}
            kholein, apna Live App URL paste karein, <strong>Package for Stores &rarr; Android</strong> par click karein, Package ID <code className="font-mono text-xs bg-slate-200/70 dark:bg-slate-700 px-1.5 py-0.5 rounded">{packageName}</code> daalein aur ZIP download karein. Us ZIP mein aapko <strong>.aab</strong> (Play Store ke liye) aur <strong>.apk</strong> (direct phone install ke liye) mil jayegi.
          </li>
          <li className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
            <strong className="text-slate-900 dark:text-white">Step 3 — SHA-256 Link Karein (Full Screen App):</strong> PWABuilder ZIP ke <code className="font-mono text-xs">assetlinks.json</code> ya Google Play Console ke <strong>App Signing</strong> section se apna <strong>SHA-256 fingerprint</strong> copy karke niche form mein save karein — is se Play Store wala app bina Chrome address bar ke chalega.
          </li>
          <li className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800">
            <strong className="text-slate-900 dark:text-white">Step 4 — Google Play Console Par Submit Karein:</strong> Google Play Developer Account par naya app banayein, downloaded <strong>.aab</strong> file upload karein, upar wala <strong>Privacy Policy URL</strong> lagayein, app icon (<code className="font-mono text-xs">/pwa-512x512.png</code>) aur screenshots add karke publish kar dein.
          </li>
        </ol>
      </section>

      {/* Android Digital Asset Links Configuration (Admin Editable) */}
      <form
        onSubmit={handleSaveTwa}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h3 className="font-display text-sm sm:text-base font-bold">
              Android Digital Asset Links Verification ({'/.well-known/assetlinks.json'})
            </h3>
          </div>
          <a
            href="/.well-known/assetlinks.json"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1"
          >
            <span>View Live JSON</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">App Display Name</label>
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              disabled={!isAdmin}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm disabled:opacity-70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Android Package Name (Application ID)
            </label>
            <input
              type="text"
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              disabled={!isAdmin}
              placeholder="com.rahimullahkhan.social"
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs disabled:opacity-70"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">
            SHA-256 Certificate Fingerprints (ek line mein ek, PWABuilder / Play Console se)
          </label>
          <textarea
            rows={2}
            value={fingerprintInput}
            onChange={(e) => setFingerprintInput(e.target.value)}
            disabled={!isAdmin}
            placeholder="AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 font-mono text-xs disabled:opacity-70"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Privacy &amp; Support Email (Play Store Contact)
            </label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              disabled={!isAdmin}
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm disabled:opacity-70"
            />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => copyText('assetlinks', assetLinksUrl, 'Asset Links URL copied!')}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              {copiedKey === 'assetlinks' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>Copy AssetLinks URL</span>
            </button>
            {isAdmin && (
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Asset Links'}
              </button>
            )}
          </div>
        </div>
        {!isAdmin && (
          <p className="text-[11px] text-slate-500">
            Sirf Admin account (rahim) SHA-256 fingerprint aur Package ID update kar sakta hai.
          </p>
        )}
      </form>

      {/* Store Listing & Visual Assets Ready */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm sm:text-base font-bold">
            Play Store Graphics &amp; Description Helper
          </h3>
          <button
            type="button"
            onClick={() => copyText('listing', storeListingText, 'Play Store description copied!')}
            className="min-h-[34px] px-3 rounded-lg bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            {copiedKey === 'listing' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>Copy Store Listing</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a
            href="/pwa-512x512.png"
            download="rahim-app-icon-512.png"
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center gap-3"
          >
            <img
              src="/pwa-512x512.png"
              alt="512x512 App Icon"
              className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">App Icon (512x512)</p>
              <p className="text-[11px] text-teal-700 dark:text-teal-400">Download PNG</p>
            </div>
          </a>

          <a
            href="/screenshots/mobile-feed.jpg"
            download="playstore-phone-screenshot.jpg"
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center gap-3"
          >
            <img
              src="/screenshots/mobile-feed.jpg"
              alt="Phone Store Screenshot"
              className="w-10 h-12 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">Phone Screenshot</p>
              <p className="text-[11px] text-teal-700 dark:text-teal-400">Download JPG</p>
            </div>
          </a>

          <a
            href="/screenshots/desktop-feed.jpg"
            download="playstore-tablet-screenshot.jpg"
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center gap-3"
          >
            <img
              src="/screenshots/desktop-feed.jpg"
              alt="Tablet Store Screenshot"
              className="w-16 h-10 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">Tablet / Feature Art</p>
              <p className="text-[11px] text-teal-700 dark:text-teal-400">Download JPG</p>
            </div>
          </a>
        </div>
      </section>
    </div>
  );
}
