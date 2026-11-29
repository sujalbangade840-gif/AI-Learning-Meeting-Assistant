import React, { useState, useEffect } from 'react';
import {
  Mic,
  Monitor,
  Film,
  Search,
  Calendar,
  Clock,
  FileText,
  Download,
  Trash2,
  ChevronRight,
  Filter,
  CheckCircle2,
  Video,
  BookOpen,
  Users,
  Presentation,
  Plus,
  Play,
  Layers,
  Cpu
} from 'lucide-react';
import { getPDFDownloadUrl } from '../services/api';

export default function HomeView({
  onStartRecording,
  sessions = [],
  onOpenSession,
  onDeleteSession,
  loadingSessions,
  onOpenVideoAnalyzer = () => {},
  initialFilter = 'all'
}) {
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [sessionType, setSessionType] = useState('lecture'); // 'lecture' | 'meeting' | 'seminar'
  const [recordingMode, setRecordingMode] = useState('audio'); // 'audio' | 'screen' | 'screen_audio'
  const [includeMic, setIncludeMic] = useState(true);
  const [includeSystemAudio, setIncludeSystemAudio] = useState(true);
  
  // Search and filter
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState(initialFilter); // 'all' | 'audio' | 'screen' | 'video'

  useEffect(() => {
    if (initialFilter) {
      setActiveFilter(initialFilter);
    }
  }, [initialFilter]);

  const handleStart = () => {
    if (!consentConfirmed) {
      alert("Please confirm you have permission to record the session before proceeding.");
      return;
    }
    onStartRecording(sessionType, recordingMode, { includeMic, includeSystemAudio });
  };

  // Filtered sessions
  const filteredSessions = sessions.filter((s) => {
    // Category / mode filter
    if (activeFilter === 'audio') {
      if (s.recording_mode === 'screen' || s.recording_mode === 'screen_audio' || s.analysis_type === 'video') return false;
    } else if (activeFilter === 'screen') {
      if (s.recording_mode !== 'screen' && s.recording_mode !== 'screen_audio') return false;
    } else if (activeFilter === 'video') {
      if (s.analysis_type !== 'video') return false;
    } else if (activeFilter === 'lecture') {
      if (s.session_type !== 'lecture') return false;
    } else if (activeFilter === 'meeting') {
      if (s.session_type !== 'meeting') return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (s.title || '').toLowerCase().includes(q);
      const matchType = (s.session_type || '').toLowerCase().includes(q);
      const matchLang = (s.language_detected || '').toLowerCase().includes(q);
      return matchTitle || matchType || matchLang;
    }

    return true;
  });

  const isScreenMode = recordingMode === 'screen' || recordingMode === 'screen_audio';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">

      {/* 1. Quick Capture Action Panel (Clean, Functional SaaS Panel) */}
      <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              New Recording Session
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Select capture source and session context. 100% locally transcribed and summarized.
            </p>
          </div>

          <button
            onClick={onOpenVideoAnalyzer}
            className="flex items-center space-x-1.5 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 font-medium px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors w-fit"
          >
            <Film className="w-3.5 h-3.5" />
            <span>Have a video file or link? Open Video Analyzer &rarr;</span>
          </button>
        </div>

        {/* Configuration Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          
          {/* Mode Selector */}
          <div className="md:col-span-5 space-y-1.5">
            <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
              Capture Source
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/60 text-xs">
              <button
                type="button"
                onClick={() => {
                  setRecordingMode('audio');
                  setIncludeMic(true);
                }}
                className={`flex items-center justify-center space-x-1.5 py-1.5 rounded-md font-medium transition-colors ${
                  recordingMode === 'audio'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-100 font-semibold shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Microphone</span>
              </button>
              
              <button
                type="button"
                onClick={() => {
                  setRecordingMode('screen');
                  setIncludeMic(false);
                  setIncludeSystemAudio(true);
                }}
                className={`flex items-center justify-center space-x-1.5 py-1.5 rounded-md font-medium transition-colors ${
                  recordingMode === 'screen'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-100 font-semibold shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Screen Only</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRecordingMode('screen_audio');
                  setIncludeMic(true);
                  setIncludeSystemAudio(true);
                }}
                className={`flex items-center justify-center space-x-1.5 py-1.5 rounded-md font-medium transition-colors ${
                  recordingMode === 'screen_audio'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-100 font-semibold shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Screen + Mic</span>
              </button>
            </div>
          </div>

          {/* Session Type */}
          <div className="md:col-span-4 space-y-1.5">
            <label className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
              Context &amp; Intelligence Mode
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/60 text-xs">
              {[
                { id: 'lecture', label: 'Lecture' },
                { id: 'meeting', label: 'Meeting' },
                { id: 'seminar', label: 'Seminar' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSessionType(t.id)}
                  className={`py-1.5 rounded-md font-medium transition-colors text-center ${
                    sessionType === t.id
                      ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-100 font-semibold shadow-2xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Start Button */}
          <div className="md:col-span-3">
            <button
              onClick={handleStart}
              className="w-full h-9 flex items-center justify-center space-x-2 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-semibold shadow-xs transition-colors"
            >
              {isScreenMode ? (
                <Monitor className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
              <span>Start Recording</span>
            </button>
          </div>

        </div>

        {/* Consent & Options Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-zinc-500 dark:text-zinc-400">
          <label className="flex items-center space-x-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={consentConfirmed}
              onChange={(e) => setConsentConfirmed(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:ring-0"
            />
            <span>I confirm I have permission to record all attendees and audio in this session</span>
          </label>

          {isScreenMode && (
            <div className="flex items-center space-x-4 text-[11px]">
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMic}
                  onChange={(e) => setIncludeMic(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-zinc-300 dark:border-zinc-700 text-zinc-900"
                />
                <span>Include Microphone</span>
              </label>
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSystemAudio}
                  onChange={(e) => setIncludeSystemAudio(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-zinc-300 dark:border-zinc-700 text-zinc-900"
                />
                <span>Include System Meeting Audio</span>
              </label>
            </div>
          )}
        </div>
      </section>

      {/* 2. Sessions Library Section */}
      <section className="space-y-3">
        
        {/* Table Controls (Search & Tab Filters) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          
          {/* Tab Filter */}
          <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium">
            {[
              { id: 'all', label: 'All Sessions' },
              { id: 'audio', label: 'Audio' },
              { id: 'screen', label: 'Screen' },
              { id: 'video', label: 'Video Analyzer' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3 py-1 rounded-md transition-colors ${
                  activeFilter === tab.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-semibold shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sessions..."
              className="w-full pl-8.5 pr-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
            />
          </div>

        </div>

        {/* Sessions Table Container */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-2xs">
          
          {loadingSessions ? (
            <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Loading sessions...
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="w-9 h-9 mx-auto rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500">
                <FileText className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                {searchQuery ? 'No matching sessions found' : 'No sessions recorded yet'}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                {searchQuery
                  ? 'Try adjusting your search query or clear the filter.'
                  : 'Start your first audio or screen recording session above to synthesize notes.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {filteredSessions.map((sess) => {
                const durationMin = Math.round((sess.duration_seconds || 0) / 60);
                const isVideo = sess.analysis_type === 'video';
                const isScreen = sess.recording_mode === 'screen' || sess.recording_mode === 'screen_audio';
                const dateStr = sess.created_at
                  ? new Date(sess.created_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })
                  : 'Recent';

                return (
                  <div
                    key={sess.id}
                    onClick={() => onOpenSession(sess.id)}
                    className="group px-4 sm:px-5 py-3 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer flex items-center justify-between gap-4"
                  >
                    {/* Left: Icon & Title */}
                    <div className="flex items-center space-x-3 min-w-0 flex-1">
                      <div className="w-8 h-8 rounded-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
                        {isVideo ? (
                          <Film className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                        ) : isScreen ? (
                          <Monitor className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                        ) : (
                          <Mic className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate group-hover:text-zinc-950 dark:group-hover:text-white">
                            {sess.title || 'Untitled Session'}
                          </h3>
                          <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 capitalize shrink-0">
                            {sess.session_type || 'General'}
                          </span>
                        </div>
                        <div className="flex items-center space-x-3 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          <span>{dateStr}</span>
                          <span>&bull;</span>
                          <span>{durationMin > 0 ? `${durationMin} min` : `${Math.round(sess.duration_seconds || 0)}s`}</span>
                          {sess.language_detected && (
                            <>
                              <span>&bull;</span>
                              <span>{sess.language_detected}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div
                      className="flex items-center space-x-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {sess.pdf_path && (
                        <a
                          href={getPDFDownloadUrl(sess.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      )}
                      
                      <button
                        onClick={() => {
                          if (confirm('Delete this session permanently?')) {
                            onDeleteSession(sess.id);
                          }
                        }}
                        className="p-1.5 rounded text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title="Delete session"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </section>

    </div>
  );
}
