import { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isWebkit = /WebKit/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  return isIos && isWebkit;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(isStandaloneMode);
  const [iosGuide, setIosGuide] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const canInstall = !installed && (Boolean(deferredPrompt) || isIosSafari());

  const triggerInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    if (isIosSafari()) {
      setIosGuide(true);
    }
  };

  return { canInstall, installed, triggerInstall, iosGuide, setIosGuide };
}

export function useOnlineStatus() {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return online;
}

export function PWAInstallButton({
  variant = 'button',
  className = '',
}: {
  variant?: 'button' | 'icon';
  className?: string;
}) {
  const { canInstall, triggerInstall, iosGuide, setIosGuide } = usePWAInstall();

  if (!canInstall) return null;

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={() => void triggerInstall()}
          className={`min-h-[40px] px-2.5 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 text-[#E85D04] text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 ${className}`}
          aria-label="Install BFD App"
          title="Install BFD App"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Install</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void triggerInstall()}
          className={`min-h-[44px] px-4 rounded-xl bg-[#E85D04] hover:bg-[#d15203] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors ${className}`}
        >
          <Download className="w-4 h-4" />
          Install BFD App
        </button>
      )}

      {iosGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install BFD App on iPhone"
        >
          <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-stone-900">Install BFD on iPhone</h3>
              <button
                type="button"
                onClick={() => setIosGuide(false)}
                className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-stone-500 hover:bg-stone-100"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-3 text-sm text-stone-700">
              <li className="flex items-start gap-2.5">
                <Share className="w-4 h-4 text-[#E85D04] mt-0.5 shrink-0" />
                <span>Tap the <strong>Share</strong> button in Safari&apos;s bottom toolbar.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <PlusSquare className="w-4 h-4 text-[#E85D04] mt-0.5 shrink-0" />
                <span>Select <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setIosGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-stone-900 text-white text-sm font-bold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-stone-900 text-white text-xs font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400" />
      You are offline — showing saved view
    </div>
  );
}
