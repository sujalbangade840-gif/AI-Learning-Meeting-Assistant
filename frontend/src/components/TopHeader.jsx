import React from 'react';
import { Menu, Mic, Film, Smartphone, Settings, Sun, Moon } from 'lucide-react';

export default function TopHeader({
  title = 'Dashboard',
  subtitle = null,
  onOpenMobileSidebar = () => {},
  onOpenSettings = () => {},
  onQuickRecord = () => {},
  onOpenVideoAnalyzer = () => {},
  isConnected = false,
  isDark = false,
  toggleTheme = () => {},
  showActions = true
}) {
  return (
    <header className="h-14 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xs px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
      
      {/* Left: Mobile hamburger & Breadcrumb title */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onOpenMobileSidebar}
          className="p-1.5 -ml-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 md:hidden"
          title="Open Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <h1 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Right: Quick actions & Connection pill */}
      <div className="flex items-center space-x-2">
        
        {/* Hardware Status indicator */}
        <div className="hidden sm:flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700/60">
          <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span>{isConnected ? '100% Offline AI' : 'Connecting...'}</span>
        </div>

        {/* Action buttons */}
        {showActions && (
          <div className="flex items-center space-x-1.5">
            <button
              onClick={onQuickRecord}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold shadow-xs transition-colors"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Record</span>
            </button>
            <button
              onClick={onOpenVideoAnalyzer}
              className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700/60 text-xs font-medium transition-colors"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Analyze Video</span>
            </button>
          </div>
        )}

      </div>
    </header>
  );
}
