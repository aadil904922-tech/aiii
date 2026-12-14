import React, { useState } from 'react';
import { Check, Copy, Download, Package, Smartphone, Terminal, X } from 'lucide-react';
import {
  buildCapacitorConfig,
  buildTwaManifest,
  normalizeAppUrl,
  triggerJsonDownload,
} from '../lib/apkBuilder';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  canPromptNative: boolean;
  isIOS: boolean;
  onNativeInstall: () => Promise<boolean>;
}

type ModalTab = 'apk-online' | 'instant-phone' | 'developer-kit';

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  onClose,
  canPromptNative,
  isIOS,
  onNativeInstall,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('apk-online');
  const [packageId, setPackageId] = useState('com.lullaai.study');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const liveAppUrl =
    typeof window !== 'undefined' ? normalizeAppUrl(window.location.origin) : 'https://localhost:3000';

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleInstallClick = async () => {
    const accepted = await onNativeInstall();
    if (accepted) {
      onClose();
    }
  };

  const handleDownloadCapacitor = () => {
    const json = buildCapacitorConfig({
      appName: 'Lulla AI',
      packageId: packageId.trim() || 'com.lullaai.study',
      appUrl: liveAppUrl,
    });
    triggerJsonDownload(json, 'capacitor.config.json');
  };

  const handleDownloadTwa = () => {
    const json = buildTwaManifest({
      appName: 'Lulla AI',
      packageId: packageId.trim() || 'com.lullaai.study',
      appUrl: liveAppUrl,
    });
    triggerJsonDownload(json, 'twa-manifest.json');
  };

  const capacitorCommands = `npm install @capacitor/core @capacitor/cli @capacitor/android\nnpx cap add android\nnpx cap sync android\ncd android && ./gradlew assembleDebug`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shrink-0">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="install-modal-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Get Lulla AI on Android (APK &amp; App)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Build a real .apk file or install directly on your phone in 1 tap
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Android APK dialog"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode selector tabs */}
        <div
          role="tablist"
          aria-label="Android App Options"
          className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1"
        >
          {(
            [
              ['apk-online', 'Build .APK Online'],
              ['instant-phone', '1-Tap Install'],
              ['developer-kit', 'APK Config Kit'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                activeTab === id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'apk-online' && (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Lulla AI is already configured with a full PWA Web App Manifest, 512px maskable
              Android icons, and service worker. Follow these 4 steps to generate a real installable{' '}
              <strong>.apk</strong> file for free (no Android Studio needed):
            </p>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Your Live Lulla AI App URL
                </span>
                <button
                  type="button"
                  onClick={() => copyText('url', liveAppUrl)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  {copiedKey === 'url' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy URL
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1.5 font-mono text-xs text-blue-700 dark:text-blue-400 break-all">
                {liveAppUrl}
              </p>
            </div>

            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              <li>
                First, publish or share this app (use the <strong>Share</strong> URL in AI Studio so
                it is publicly reachable over HTTPS).
              </li>
              <li>
                Open <span className="font-mono text-xs font-semibold">pwabuilder.com</span> in a
                browser tab and paste your Shared App URL.
              </li>
              <li>
                Click <strong>Start</strong> → select <strong>Android (Google Play / APK)</strong> →{' '}
                <strong>Package for Stores</strong>.
              </li>
              <li>
                Download the ZIP — inside you will find the ready-to-install{' '}
                <span className="font-mono text-xs font-semibold">LullaAI.apk</span> file for your
                Android phone.
              </li>
            </ol>

            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              APK Ready Checklist: Manifest configured · 192px &amp; 512px PNG icons included ·
              Maskable Android icon included · Service worker enabled.
            </div>
          </div>
        )}

        {activeTab === 'instant-phone' && (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              On Android Chrome, installing Lulla AI directly creates a real standalone WebAPK on
              your home screen and app drawer — zero downloads or unknown-source warnings.
            </p>

            {canPromptNative ? (
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                <Download className="h-4 w-4" />
                Install Lulla AI Directly
              </button>
            ) : (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 text-sm text-slate-700 dark:text-slate-200">
                {isIOS ? (
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      On iPhone / iPad (Safari)
                    </p>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      <li>Tap the Share icon at the bottom of Safari.</li>
                      <li>Scroll down and tap Add to Home Screen.</li>
                      <li>Tap Add to launch Lulla AI full-screen.</li>
                    </ol>
                  </div>
                ) : (
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      On Android Chrome (Creates Native WebAPK)
                    </p>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      <li>Open your Lulla AI Shared URL in Chrome on your Android phone.</li>
                      <li>Tap the three-dot menu (⋮) in the top-right corner.</li>
                      <li>
                        Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) —
                        Android installs Lulla AI right into your app drawer!
                      </li>
                    </ol>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'developer-kit' && (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Want to compile a custom signed APK locally with Android Studio, Capacitor, or Google
              Bubblewrap? Download pre-filled Lulla AI Android config files below:
            </p>

            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Android Package ID
              </span>
              <input
                type="text"
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleDownloadCapacitor}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                <Package className="h-4 w-4" />
                Download capacitor.config.json
              </button>
              <button
                type="button"
                onClick={handleDownloadTwa}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <Download className="h-4 w-4" />
                Download twa-manifest.json
              </button>
            </div>

            <div className="rounded-xl bg-slate-950 p-3.5 text-slate-100">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                  <Terminal className="h-3.5 w-3.5" />
                  Build Debug APK via Capacitor
                </span>
                <button
                  type="button"
                  onClick={() => copyText('cmd', capacitorCommands)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  {copiedKey === 'cmd' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-2 overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
                {capacitorCommands}
              </pre>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end border-t border-slate-100 dark:border-slate-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
