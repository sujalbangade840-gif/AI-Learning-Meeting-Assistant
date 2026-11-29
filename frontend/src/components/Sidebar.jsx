import React from 'react';
import {
  Home,
  Mic,
  Monitor,
  Film,
  Folder,
  BookOpen,
  Users,
  Settings,
  Sun,
  Moon,
  Plus,
  Sparkles,
  ChevronRight,
  HardDrive,
  Cpu,
  X,
  Smartphone
} from 'lucide-react';

export default function Sidebar({
  currentView,
  onSelectView,
  activeFilter = 'all',
  onSelectFilter = () => {},
  sessionsCount = 0,
  categoryCounts = {},
  isConnected = false,
  isDark = false,
  toggleTheme = () => {},
  onOpenSettings = () => {},
  onQuickRecord = () => {},
  onQuickScreen = () => {},
  onOpenVideoAnalyzer = () => {},
  isOpenMobile = false,
  onCloseMobile = () => {}
}) {
  const navItems = [
    { id: 'home', label: 'Dashboard', icon: Home },
    { id: 'video_analyzer', label: 'AI Video Analyzer', icon: Film }
  ];

  const libraryItems = [
    { id: 'all', label: 'All Sessions', icon: Folder, count: sessionsCount },
    { id: 'lecture', label: 'Lectures & Classes', icon: BookOpen, count: categoryCounts.lecture || 0 },
    { id: 'meeting', label: 'Team Meetings', icon: Users, count: categoryCounts.meeting || 0 },
    { id: 'video', label: 'Video Analyses', icon: Film, count: categoryCounts.video || 0 }
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-zinc-900/50 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-zinc-900 text-zinc-300 border-r border-zinc-800 flex flex-col transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Workspace Brand Header */}
        <div className="h-14 px-4 border-b border-zinc-800 flex items-center justify-between">
          <div
            className="flex items-center space-x-2.5 cursor-pointer"
            onClick={() => {
              onSelectView('home');
              onCloseMobile();
            }}
          >
            <div className="w-7 h-7 rounded-md bg-zinc-100 text-zinc-950 flex items-center justify-center font-bold text-xs tracking-tight">
              OS
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-semibold text-sm text-zinc-100 tracking-tight">OmniScribe</span>
                <span className="text-[10px] px-1 py-0.2 rounded bg-zinc-800 text-zinc-400 font-mono">v2.0</span>
              </div>
            </div>
          </div>

          <button
            onClick={onCloseMobile}
            className="p-1 rounded text-zinc-400 hover:text-zinc-200 md:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Action Button */}
        <div className="p-3 border-b border-zinc-800/80">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                onQuickRecord();
                onCloseMobile();
              }}
              className="flex items-center justify-center space-x-1.5 px-2.5 py-1.5 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-zinc-900" />
              <span>Record</span>
            </button>
            <button
              onClick={() => {
                onOpenVideoAnalyzer();
                onCloseMobile();
              }}
              className="flex items-center justify-center space-x-1.5 px-2.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700/80 text-zinc-200 text-xs font-medium border border-zinc-700/60 transition-colors"
            >
              <Film className="w-3.5 h-3.5 text-zinc-300" />
              <span>Analyze</span>
            </button>
          </div>
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5 text-xs">
          
          {/* Main Views */}
          <div className="space-y-0.5">
            <p className="px-2 pb-1 text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
              Capture &amp; Intelligence
            </p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectView(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                    isActive
                      ? 'bg-zinc-800 text-white font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-zinc-100' : 'text-zinc-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Session Library Filter */}
          <div className="space-y-0.5">
            <p className="px-2 pb-1 text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
              Library
            </p>
            {libraryItems.map((item) => {
              const Icon = item.icon;
              const isFilterActive = currentView === 'home' && activeFilter === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectView('home');
                    onSelectFilter(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                    isFilterActive
                      ? 'bg-zinc-800 text-white font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className={`w-4 h-4 ${isFilterActive ? 'text-zinc-100' : 'text-zinc-400'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.count != null && (
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* System Hardware Attribution */}
          <div className="px-2.5 py-3 rounded-md bg-zinc-950/60 border border-zinc-800/80 space-y-1.5 text-[11px]">
            <div className="flex items-center space-x-1.5 text-zinc-300 font-semibold">
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              <span>RTX 3060 CUDA Acceleration</span>
            </div>
            <p className="text-[10px] text-zinc-400 leading-normal">
              Whisper float16 (RTF 0.004x) &amp; Ollama Qwen 2.5 local offline inference.
            </p>
          </div>

        </div>

        {/* Footer Settings & Status */}
        <div className="p-2 border-t border-zinc-800 space-y-1 text-xs">
          
          {/* Connection status */}
          <div className="flex items-center justify-between px-2 py-1.5 rounded text-[11px] text-zinc-400">
            <div className="flex items-center space-x-2">
              <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <span>{isConnected ? 'Engine Ready' : 'Connecting...'}</span>
            </div>
            <span className="text-[10px] font-mono text-zinc-400">Localhost</span>
          </div>

          {/* Theme & Settings actions */}
          <div className="flex items-center justify-between pt-1 border-t border-zinc-800/60">
            <button
              onClick={toggleTheme}
              className="flex items-center space-x-1.5 p-1.5 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors"
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span className="text-xs">{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <button
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              className="flex items-center space-x-1.5 p-1.5 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors"
              title="Settings &amp; Hardware Configuration"
            >
              <Settings className="w-4 h-4" />
              <span className="text-xs">Settings</span>
            </button>
          </div>

        </div>
      </aside>
    </>
  );
}
