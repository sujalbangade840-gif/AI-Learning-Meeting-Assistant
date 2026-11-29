import React, { useState, useEffect } from 'react';
import { Download, Smartphone, X, CheckCircle, Share2, PlusSquare } from 'lucide-react';

export default function PWAInstallPrompt({ isDark }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showBanner, setShowBanner] = useState(true);
  const [showIOSModal, setShowIOSModal] = useState(false);

  useEffect(() => {
    // Check if already running as standalone PWA
    const isRunningStandalone = 
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      document.referrer.includes('android-app://');

    if (isRunningStandalone) {
      setIsStandalone(true);
      return;
    }

    // Detect iOS devices
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent) && !window.MSStream;
    setIsIOS(isIosDevice);

    // Capture standard PWA install event (Chrome, Edge, Android)
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Check if user previously dismissed banner in this session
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
      // If prompt isn't ready or supported, show instruction tooltip
      alert('To install this app on your device:\n\n• On Chrome/Edge: Click the install icon in the address bar or Menu (⋮) → "Install app"\n• On Mobile: Tap Menu (⋮) → "Add to Home screen"');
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

  // If already running standalone, no need to show install banner
  if (isStandalone) return null;

  return (
    <>
      {/* Top Banner on Mobile / Uninstalled devices */}
      {showBanner && (isInstallable || isIOS) && (
        <aside 
          aria-label="App installation notice"
          className="bg-gradient-to-r from-blue-600 via-indigo-600 to-brand-600 text-white px-4 py-2.5 shadow-md flex items-center justify-between transition-all text-xs sm:text-sm"
        >
          <div className="flex items-center space-x-2.5 truncate mr-2">
            <div className="p-1.5 bg-white/20 rounded-lg shrink-0">
              <Smartphone className="w-4 h-4 text-white" />
            </div>
            <div className="truncate">
              <span className="font-semibold">Install Mobile App:</span>{' '}
              <span className="text-blue-100 hidden sm:inline">Use OmniScribe offline with home screen access</span>
              <span className="text-blue-100 sm:hidden">Use offline on home screen</span>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={handleInstallClick}
              className="px-3 py-1 rounded-lg bg-white text-blue-700 font-semibold hover:bg-blue-50 transition-colors shadow-sm flex items-center space-x-1"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install</span>
            </button>
            <button
              onClick={dismissBanner}
              className="p-1 text-white/70 hover:text-white rounded-md transition-colors"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {/* iOS Safari Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl relative text-slate-900 dark:text-slate-100">
            <button
              onClick={() => setShowIOSModal(false)}
              className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base">Install on iOS</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Add to iPhone or iPad Home Screen</p>
              </div>
            </div>

            <ol className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 mb-6">
              <li className="flex items-start space-x-2.5">
                <span className="font-bold text-blue-600 shrink-0">1.</span>
                <span className="flex items-center flex-wrap gap-1">
                  In Safari, tap the <Share2 className="w-4 h-4 text-blue-500 inline mx-0.5" /> <strong>Share</strong> button at the bottom bar.
                </span>
              </li>
              <li className="flex items-start space-x-2.5">
                <span className="font-bold text-blue-600 shrink-0">2.</span>
                <span className="flex items-center flex-wrap gap-1">
                  Scroll down and tap <PlusSquare className="w-4 h-4 text-blue-500 inline mx-0.5" /> <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start space-x-2.5">
                <span className="font-bold text-blue-600 shrink-0">3.</span>
                <span>
                  Tap <strong>Add</strong> in the top right corner. The app icon will appear on your home screen!
                </span>
              </li>
            </ol>

            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-colors shadow-md shadow-blue-500/20"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </>
  );
}
