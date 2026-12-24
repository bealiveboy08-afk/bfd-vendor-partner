import { useEffect, useState } from 'react';

const GMP_QUOTA_EVENT = 'gmp-quota-exceeded';

// Idempotent module-level bootstrap so global auth/quota failures are always caught once.
let listenersInstalled = false;
export function installMapsQuotaListeners() {
  if (listenersInstalled || typeof window === 'undefined') return;
  listenersInstalled = true;

  const w = window as Window & { gm_authFailure?: () => void };
  const prevAuthFail = w.gm_authFailure;
  w.gm_authFailure = () => {
    if (typeof prevAuthFail === 'function') prevAuthFail();
    window.dispatchEvent(new CustomEvent(GMP_QUOTA_EVENT));
  };

  const origError = console.error;
  console.error = (...args: unknown[]) => {
    origError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent(GMP_QUOTA_EVENT));
    }
  };
}

installMapsQuotaListeners();

export function MapsQuotaBanner() {
  const [quotaReached, setQuotaReached] = useState(false);

  useEffect(() => {
    installMapsQuotaListeners();
    const handler = () => setQuotaReached(true);
    window.addEventListener(GMP_QUOTA_EVENT, handler);
    return () => window.removeEventListener(GMP_QUOTA_EVENT, handler);
  }, []);

  if (!quotaReached) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  );
}
