import React, { useState, useEffect } from 'react';
import { Download, Smartphone, X, Share2, PlusSquare } from 'lucide-react';

export default function PWAInstallPrompt({ isDark }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showBanner, setShowBanner] = useState(true);
  const [showIOSModal, setShowIOSModal] = useState(false);

  useEffect(() => {
    const isRunningStandalone = 
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      document.referrer.includes('android-app://');

    if (isRunningStandalone) {
      setIsStandalone(true);
      return;
    }

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent) && !window.MSStream;
    setIsIOS(isIosDevice);

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    const dismissed = sessionStorage.getItem('omniscribe_pwa_dismissed');
    if (dismissed) {
      setShowBanner(false);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSModal(true);
      return;
    }

    if (!deferredPrompt) {
      alert('To install this app on your device:\n\n• On Desktop (Chrome/Edge): Click the install icon in your address bar or browser menu.\n• On Mobile: Tap browser menu (⋮) → "Add to Home screen".');
      return;
    }

    try {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setIsInstallable(false);
        setDeferredPrompt(null);
        setShowBanner(false);
      }
    } catch (err) {
      console.warn('Install prompt error:', err);
    }
  };

  const dismissBanner = () => {
    setShowBanner(false);
    sessionStorage.setItem('omniscribe_pwa_dismissed', 'true');
  };

  if (isStandalone) return null;

  return (
    <>
      {/* Discreet utility notice banner */}
      {showBanner && (isInstallable || isIOS) && (
        <aside 
          aria-label="App installation notice"
          className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 px-4 py-2 text-xs flex items-center justify-between transition-all"
        >
          <div className="flex items-center gap-2 truncate mr-3">
            <Smartphone className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <span className="truncate text-zinc-600 dark:text-zinc-400">
              <strong className="text-zinc-900 dark:text-zinc-100 font-medium">Install App:</strong> Run offline with native home screen access.
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleInstallClick}
              className="px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-medium flex items-center gap-1 transition-colors"
            >
              <Download className="w-3 h-3" />
              <span>Install</span>
            </button>
            <button
              onClick={dismissBanner}
              className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded transition-colors"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      )}

      {/* iOS Safari Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg max-w-sm w-full p-5 shadow-xl relative text-zinc-900 dark:text-zinc-100">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
                <h3 className="text-sm font-semibold">Install on iOS</h3>
              </div>
              <button
                onClick={() => setShowIOSModal(false)}
                className="p-1 rounded text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-400 my-4">
              <li className="flex items-start gap-2">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">1.</span>
                <span>In Safari, tap the <Share2 className="w-3.5 h-3.5 inline mx-0.5 text-zinc-700 dark:text-zinc-300" /> <strong>Share</strong> button on the bottom bar.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">2.</span>
                <span>Scroll down and select <PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-zinc-700 dark:text-zinc-300" /> <strong>Add to Home Screen</strong>.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">3.</span>
                <span>Tap <strong>Add</strong> at top right to install.</span>
              </li>
            </ol>

            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 font-medium text-xs transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}
