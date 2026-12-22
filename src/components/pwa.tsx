'use client';
import { useEffect, useState } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

function hasFlag(key: string) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
function setFlag(key: string) {
  try {
    localStorage.setItem(key, '1');
  } catch {
    /* Browser privacy settings can block storage. */
  }
}
function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function Pwa() {
  const [offline, setOffline] = useState(false),
    [update, setUpdate] = useState<ServiceWorker | null>(null),
    [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null),
    [installing, setInstalling] = useState(false);
  useEffect(() => {
    const network = () => setOffline(!navigator.onLine);
    network();
    const before = (e: Event) => {
      e.preventDefault();
      if (isStandalone() || hasFlag('ih-installed') || hasFlag('ih-install-dismissed')) return;
      setInstallPrompt(e as InstallPromptEvent);
    };
    const installed = () => {
      setFlag('ih-installed');
      setInstallPrompt(null);
    };
    window.addEventListener('online', network);
    window.addEventListener('offline', network);
    window.addEventListener('beforeinstallprompt', before);
    window.addEventListener('appinstalled', installed);
    let reload = false;
    const changed = () => {
      if (reload) window.location.reload();
    };
    const updating = () => {
      reload = true;
    };
    window.addEventListener('ih-update', updating);
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.addEventListener('controllerchange', changed);
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((reg) => {
          if (reg.waiting) setUpdate(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const worker = reg.installing;
            worker?.addEventListener('statechange', () => {
              if (worker.state === 'installed' && navigator.serviceWorker.controller)
                setUpdate(worker);
            });
          });
        })
        .catch(() => {
          /* App remains usable when browser policy blocks PWA. */
        });
    }
    return () => {
      window.removeEventListener('online', network);
      window.removeEventListener('offline', network);
      window.removeEventListener('beforeinstallprompt', before);
      window.removeEventListener('appinstalled', installed);
      window.removeEventListener('ih-update', updating);
      navigator.serviceWorker?.removeEventListener('controllerchange', changed);
    };
  }, []);
  async function installApp() {
    if (!installPrompt || installing) return;
    setInstalling(true);
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setFlag('ih-installed');
      setInstallPrompt(null);
    } catch {
      setInstallPrompt(null);
    } finally {
      setInstalling(false);
    }
  }
  function dismissInstall() {
    setFlag('ih-install-dismissed');
    setInstallPrompt(null);
  }
  const showInstall = !!installPrompt && !offline && !update;
  if (!offline && !update && !showInstall) return null;
  return (
    <>
      {showInstall && (
        <aside className="install-bubble" aria-label="Pasang aplikasi">
          <img src="/icon-192.png" alt="" width={36} height={36} />
          <span>Pasang aplikasi di perangkat ini?</span>
          <button className="button blue" onClick={installApp} disabled={installing}>
            {installing ? 'Memproses…' : 'Install'}
          </button>
          <button
            type="button"
            className="dismiss"
            aria-label="Tutup"
            onClick={dismissInstall}
            disabled={installing}
          >
            ×
          </button>
        </aside>
      )}
      {offline || update ? (
        <aside className="pwa-bar" aria-live="polite">
          {offline ? (
            <span>Koneksi terputus. Laporan memerlukan internet.</span>
          ) : (
            <>
              <span>Versi baru tersedia. Simpan perubahan sebelum memperbarui.</span>
              <button
                onClick={() => {
                  window.dispatchEvent(new Event('ih-update'));
                  update?.postMessage({ type: 'SKIP_WAITING' });
                }}
                className="button primary"
              >
                Perbarui
              </button>
            </>
          )}
        </aside>
      ) : null}
    </>
  );
}
