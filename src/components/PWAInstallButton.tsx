import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onOpenPlayStoreHub?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  onOpenPlayStoreHub,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled && !onOpenPlayStoreHub) {
    return null;
  }

  const publicUrl =
    typeof window !== 'undefined'
      ? window.location.origin.replace('://ais-dev-', '://ais-pre-')
      : '';

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(publicUrl);
    } catch {
      const el = document.createElement('textarea');
      el.value = publicUrl;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleClick() {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setShowGuide(true);
      return;
    }
    setShowGuide(true);
  }

  return (
    <>
      {!isInstalled && (
        <button
          type="button"
          onClick={handleClick}
          className={
            compact
              ? 'min-h-[38px] px-3 rounded-lg border border-teal-700/30 dark:border-teal-500/40 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0'
              : 'min-h-[40px] px-3.5 rounded-xl border border-teal-700/30 dark:border-teal-500/40 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-950/70 text-teal-800 dark:text-teal-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0'
          }
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install Mobile App</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-bold">
                  {isIOS ? 'iPhone / iPad par Install Karein' : 'Android / PC par App Install Karein'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>1. Niche diya gaya link copy karke <strong>Safari</strong> browser mein kholein.</p>
                <p>2. Safari mein <strong>Share</strong> icon dabakar <strong>Add to Home Screen</strong> select karein.</p>
                <p>3. Top right par <strong>Add</strong> dabayein — RAHIM ULLAH KHAN ka icon home screen par aa jayega!</p>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>1. Niche diya gaya link copy karke seedha <strong>Chrome browser</strong> mein kholein.</p>
                <p>2. Chrome ke upar right side par <strong>⋮ (3 dots)</strong> menu dabayein.</p>
                <p>3. <strong>Install app</strong> ya <strong>Add to Home screen</strong> select karein — phone mein full-screen native app ki tarah khulega!</p>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={publicUrl}
                onClick={(e) => e.currentTarget.select()}
                className="flex-1 min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px] select-all"
              />
              <button
                type="button"
                onClick={handleCopyUrl}
                className="min-h-[38px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1 shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {onOpenPlayStoreHub && (
              <button
                type="button"
                onClick={() => {
                  setShowGuide(false);
                  onOpenPlayStoreHub();
                }}
                className="w-full min-h-[38px] rounded-xl border border-teal-700/30 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/40"
              >
                Google Play Store (.AAB / .APK) Setup Kholein
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
            >
              Samajh Aa Gaya
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-16 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      <span>Offline Mode — Internet reconnect hone par sync hoga.</span>
    </div>
  );
};
