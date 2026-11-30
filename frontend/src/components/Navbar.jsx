import React, { useState, useEffect } from 'react';
import { Sparkles, Settings, Moon, Sun, Smartphone, Film, Mic, Radio } from 'lucide-react';

export default function Navbar({
  onOpenSettings,
  isDark,
  toggleTheme,
  isConnected,
  currentView = 'home',
  onSelectView = () => {}
}) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const isRunningStandalone = 
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (isRunningStandalone) {
      setIsStandalone(true);
      return;
    }

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstallable(false);
        setDeferredPrompt(null);
      }
    } else {
      alert('To install on Mobile/Desktop:\n\n• Android: Tap browser Menu (⋮) → "Install app" or "Add to Home Screen"\n• iPhone/iPad: Tap Safari Share button → "Add to Home Screen"\n• Desktop: Click the install icon in the browser address bar');
    }
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm border-b border-zinc-200 dark:border-zinc-800 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        
        {/* Brand Logo & Name */}
        <div
          className="flex items-center space-x-3 cursor-pointer select-none"
          onClick={() => onSelectView('home')}
        >
          <div className="w-9 h-9 rounded-lg bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-900 shadow-sm shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-sm sm:text-base tracking-tight text-zinc-900 dark:text-zinc-100">
                AI Learning &amp; Meeting Assistant
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-medium hidden md:inline">
                Embarko '26
              </span>
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:block font-medium">
              Record Anything. Understand Everything.
            </p>
          </div>
        </div>

        {/* Center View Switcher */}
        <div className="flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700/60 text-xs font-medium">
          <button
            onClick={() => onSelectView('home')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md transition-all ${
              currentView !== 'video_analyzer'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs font-semibold'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Dashboard &amp; Record</span>
          </button>
          <button
            onClick={() => onSelectView('video_analyzer')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md transition-all ${
              currentView === 'video_analyzer'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs font-semibold'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Upload &amp; Links</span>
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          
          {/* Subtle Connection Status pill (click opens settings) */}
          <button
            onClick={onOpenSettings}
            className="flex items-center space-x-1.5 text-xs px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700/60 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            title={isConnected ? "Local AI Backend is Connected" : "Backend disconnected (click to configure tunnel URL)"}
          >
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            <span className="font-medium hidden sm:inline">{isConnected ? 'AI Connected' : 'Remote Config'}</span>
          </button>

          {/* Install App Button */}
          {!isStandalone && (
            <button
              onClick={handleInstallClick}
              className="hidden md:flex items-center space-x-1 text-xs font-medium px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              title="Install app on mobile or desktop"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Install</span>
            </button>
          )}

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 transition-colors"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Settings */}
          <button
            onClick={onOpenSettings}
            className="p-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 transition-colors"
            title="Settings &amp; AI Models"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

      </div>
    </header>
  );
}
