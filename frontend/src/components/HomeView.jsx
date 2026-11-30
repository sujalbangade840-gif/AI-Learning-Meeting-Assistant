import React, { useState } from 'react';
import {
  Mic,
  Monitor,
  Film,
  Search,
  Clock,
  Calendar,
  FileText,
  Download,
  Trash2,
  Play,
  CheckCircle2,
  ShieldCheck,
  Video,
  AlertCircle,
  ArrowRight,
  Laptop,
  Pencil,
  Check,
  X,
  Tag
} from 'lucide-react';
import { getPDFDownloadUrl, updateSession } from '../services/api';

export default function HomeView({
  onStartRecording,
  sessions = [],
  onOpenSession,
  onDeleteSession,
  loadingSessions,
  onOpenVideoAnalyzer = () => {},
  onRefreshSessions = () => {}
}) {
  const [activeTab, setActiveTab] = useState('audio'); // 'audio' | 'screen' | 'video'
  const [sessionType, setSessionType] = useState('lecture'); // 'lecture' | 'meeting' | 'seminar'
  const [includeMic, setIncludeMic] = useState(true);
  const [includeSystemAudio, setIncludeSystemAudio] = useState(true);
  const [consentConfirmed, setConsentConfirmed] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [isSavingTitle, setIsSavingTitle] = useState(false);

  const handleStart = () => {
    if (!consentConfirmed) {
      alert("Please confirm you have consent to record this session.");
      return;
    }

    if (activeTab === 'video') {
      onOpenVideoAnalyzer();
      return;
    }

    const recordingMode = activeTab === 'screen'
      ? (includeMic ? 'screen_audio' : 'screen')
      : 'audio';

    onStartRecording(sessionType, recordingMode, { includeMic, includeSystemAudio });
  };

  const startEditing = (sess, e) => {
    e.stopPropagation();
    setEditingId(sess.id);
    setEditTitle(sess.notes?.session_title || sess.title || '');
  };

  const saveEditing = async (sessId, e) => {
    e.stopPropagation();
    if (!editTitle.trim()) {
      setEditingId(null);
      return;
    }
    setIsSavingTitle(true);
    try {
      await updateSession(sessId, { title: editTitle.trim() });
      if (onRefreshSessions) onRefreshSessions();
    } catch (err) {
      alert('Failed to update title: ' + err.message);
    } finally {
      setIsSavingTitle(false);
      setEditingId(null);
    }
  };

  const cancelEditing = (e) => {
    e.stopPropagation();
    setEditingId(null);
  };

  // Filter sessions by search query and category
  const filteredSessions = sessions.filter(sess => {
    const isVideo = sess.analysis_type === 'video' || sess.recording_mode === 'video';
    const isScreen = sess.recording_mode === 'screen' || sess.recording_mode === 'screen_audio';
    const cat = (sess.session_type || '').toLowerCase();

    if (selectedCategory !== 'all') {
      if (selectedCategory === 'video' && !isVideo) return false;
      if (selectedCategory === 'screen' && !isScreen) return false;
      if (selectedCategory === 'lecture' && !cat.includes('lecture')) return false;
      if (selectedCategory === 'meeting' && !cat.includes('meeting')) return false;
      if (selectedCategory === 'tutorial' && !cat.includes('tutorial')) return false;
    }

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const titleMatch = (sess.title || '').toLowerCase().includes(q);
    const typeMatch = (sess.session_type || '').toLowerCase().includes(q);
    const notesMatch = (sess.notes?.session_title || '').toLowerCase().includes(q);
    return titleMatch || typeMatch || notesMatch;
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-in fade-in duration-150">
      
      {/* Welcome & Simple Capture Console */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 sm:p-8 shadow-xs space-y-6">
        
        {/* Header */}
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Start a New Session
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            Capture audio, record screens, or analyze video with private offline AI notes.
          </p>
        </div>

        {/* 3 Simple Mode Tabs */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700/60">
          <button
            type="button"
            onClick={() => setActiveTab('audio')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'audio'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs font-semibold'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Mic className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <span>Audio Record</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('screen')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'screen'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs font-semibold'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Monitor className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <span>Screen Record</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('video')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'video'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs font-semibold'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Film className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <span>Video Analyzer</span>
          </button>
        </div>

        {/* Options for Selected Mode */}
        {activeTab !== 'video' ? (
          <div className="space-y-4 pt-1">
            
            {/* Session Context Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Session Type
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'lecture', label: 'College Lecture' },
                  { id: 'meeting', label: 'Team Meeting' },
                  { id: 'seminar', label: 'Webinar / Seminar' }
                ].map(type => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setSessionType(type.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      sessionType === type.id
                        ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Screen Recording Specific Audio Checkboxes */}
            {activeTab === 'screen' && (
              <div className="flex flex-wrap gap-4 pt-1 text-xs text-zinc-700 dark:text-zinc-300">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeMic}
                    onChange={(e) => setIncludeMic(e.target.checked)}
                    className="rounded border-zinc-300 dark:border-zinc-700 text-zinc-900 focus:ring-0"
                  />
                  <span>Include Microphone Voice</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeSystemAudio}
                    onChange={(e) => setIncludeSystemAudio(e.target.checked)}
                    className="rounded border-zinc-300 dark:border-zinc-700 text-zinc-900 focus:ring-0"
                  />
                  <span>Include System Audio (Tab / App sound)</span>
                </label>
              </div>
            )}

            {/* Consent confirmation */}
            <div className="flex items-center gap-2 pt-2 text-xs text-zinc-600 dark:text-zinc-400">
              <input
                type="checkbox"
                id="consentCheck"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                className="rounded border-zinc-300 dark:border-zinc-700 text-zinc-900 focus:ring-0 cursor-pointer"
              />
              <label htmlFor="consentCheck" className="cursor-pointer select-none">
                I have consent to record this session (GDPR &amp; privacy compliant).
              </label>
            </div>

            {/* Primary Action Button or Mobile Screen Fallback */}
            <div className="pt-2">
              {activeTab === 'screen' && typeof navigator !== 'undefined' && (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') ? (
                <div className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 text-xs space-y-2.5">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-medium">
                    <Laptop className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Live screen capture is only supported in Desktop browsers (PC / Mac).</span>
                  </div>
                  <p className="text-amber-800 dark:text-amber-300 leading-relaxed text-[11px]">
                    Mobile operating systems (Android / iOS) block web browsers from capturing the device screen directly for security reasons.
                  </p>
                  <div className="text-amber-800 dark:text-amber-300 text-[11px] space-y-1">
                    <p className="font-semibold text-amber-900 dark:text-amber-200">How to analyze your mobile screen:</p>
                    <ol className="list-decimal list-inside space-y-0.5 pl-1 text-[11px]">
                      <li>Record your screen with your phone's built-in Screen Recorder (Quick Settings / Control Center).</li>
                      <li>Click the button below to upload your recorded screen video directly!</li>
                    </ol>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenVideoAnalyzer()}
                    className="w-full sm:w-auto px-4 py-2 rounded-md bg-amber-700 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white font-medium text-xs transition-colors flex items-center justify-center gap-2 shadow-2xs"
                  >
                    <span>Upload Mobile Screen Video</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStart}
                  className="w-full sm:w-auto px-8 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 font-semibold text-sm transition-colors flex items-center justify-center gap-2 shadow-xs"
                >
                  {activeTab === 'screen' ? <Monitor className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>
                    {activeTab === 'screen' ? 'Start Screen Recording' : 'Start Audio Recording'}
                  </span>
                </button>
              )}
            </div>

          </div>
        ) : (
          /* Video Analyzer Quick Card */
          <div className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 space-y-3">
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Upload a recorded video (MP4, MKV, WebM) or paste a public video URL to extract keyframes, sync audio transcripts, and generate structured notes.
            </p>
            <button
              type="button"
              onClick={onOpenVideoAnalyzer}
              className="px-5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 font-semibold text-xs transition-colors flex items-center gap-2"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Open Video Analyzer</span>
            </button>
          </div>
        )}

      </div>

      {/* Recent Sessions Section */}
      <div className="space-y-4">
        
        {/* Title and Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Recent Sessions
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-medium">
              {sessions.length}
            </span>
          </div>

          {/* Search Bar */}
          {sessions.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sessions..."
                className="w-full text-xs pl-9 pr-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-400"
              />
            </div>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: 'all', label: 'All Sessions' },
            { id: 'lecture', label: 'Lectures' },
            { id: 'meeting', label: 'Meetings' },
            { id: 'tutorial', label: 'Tutorials' },
            { id: 'video', label: 'Videos' },
            { id: 'screen', label: 'Screen Recordings' }
          ].map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-2xs font-semibold'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Sessions List */}
        {loadingSessions ? (
          <div className="text-center py-12 text-xs text-zinc-500">
            Loading sessions...
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-2 bg-white/50 dark:bg-zinc-900/50">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No sessions found
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
              {searchQuery ? 'No recordings matched your search.' : 'Start your first audio or screen recording above to generate notes.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredSessions.map((sess) => {
              const isVideo = sess.analysis_type === 'video' || sess.recording_mode === 'video';
              const isScreen = sess.recording_mode === 'screen' || sess.recording_mode === 'screen_audio';
              const durationMin = Math.round((sess.duration_seconds || 0) / 60);
              const formattedDate = sess.created_at
                ? new Date(sess.created_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                : 'Recent';

              return (
                <div
                  key={sess.id}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-lg p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                >
                  {/* Left: Info */}
                  <div
                    onClick={() => onOpenSession(sess.id)}
                    className="flex-1 cursor-pointer space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
                        {isVideo ? 'Video' : isScreen ? 'Screen' : (sess.session_type || 'Lecture')}
                      </span>
                      <span className="text-xs text-zinc-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {durationMin > 0 ? `${durationMin} mins` : `${Math.round(sess.duration_seconds || 0)}s`}
                      </span>
                      <span className="text-xs text-zinc-400">&bull;</span>
                      <span className="text-xs text-zinc-400">{formattedDate}</span>
                    </div>

                    {editingId === sess.id ? (
                      <div className="flex items-center gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="text-xs px-2 py-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500 w-full max-w-sm font-medium"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEditing(sess.id, e);
                            if (e.key === 'Escape') cancelEditing(e);
                          }}
                        />
                        <button
                          onClick={(e) => saveEditing(sess.id, e)}
                          disabled={isSavingTitle}
                          className="p-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                          title="Save title"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={cancelEditing}
                          className="p-1 rounded bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 text-zinc-700 dark:text-zinc-300 transition-colors"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 group">
                        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors">
                          {sess.notes?.session_title || sess.title || 'Untitled Session'}
                        </h3>
                        <button
                          onClick={(e) => startEditing(sess, e)}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-all"
                          title="Edit title"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onOpenSession(sess.id)}
                      className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors flex items-center gap-1.5"
                    >
                      <Play className="w-3 h-3 text-zinc-500" />
                      <span>Open Notes</span>
                    </button>

                    {sess.pdf_path && (
                      <a
                        href={getPDFDownloadUrl(sess.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 transition-colors"
                        title="Download PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm('Delete this session permanently?')) {
                          onDeleteSession(sess.id);
                        }
                      }}
                      className="p-1.5 rounded-md border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-rose-600 transition-colors"
                      title="Delete session"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

    </div>
  );
}
