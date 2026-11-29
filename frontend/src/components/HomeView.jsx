import React, { useState } from 'react';
import {
  Mic,
  Calendar,
  Clock,
  FileText,
  Trash2,
  Download,
  ChevronRight,
  ShieldAlert,
  Sparkles,
  BookOpen,
  Users,
  Presentation,
  CheckCircle2,
  Monitor,
  Video,
  Volume2,
  Film
} from 'lucide-react';
import { getPDFDownloadUrl } from '../services/api';

export default function HomeView({
  onStartRecording,
  sessions,
  onOpenSession,
  onDeleteSession,
  loadingSessions,
  onOpenVideoAnalyzer = () => {}
}) {
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [sessionType, setSessionType] = useState('lecture'); // 'lecture' | 'meeting' | 'seminar'
  const [recordingMode, setRecordingMode] = useState('audio'); // 'audio' | 'screen' | 'screen_audio'
  const [includeMic, setIncludeMic] = useState(true);
  const [includeSystemAudio, setIncludeSystemAudio] = useState(true);

  const getBadgeIcon = (type) => {
    switch (type) {
      case 'meeting':
        return <Users className="w-3.5 h-3.5" />;
      case 'seminar':
      case 'workshop':
        return <Presentation className="w-3.5 h-3.5" />;
      default:
        return <BookOpen className="w-3.5 h-3.5" />;
    }
  };

  const getBadgeColor = (type) => {
    switch (type) {
      case 'meeting':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'seminar':
      case 'workshop':
        return 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      default:
        return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
    }
  };

  const handleStart = () => {
    if (!consentConfirmed) {
      alert("Please confirm you have permission to record the session before proceeding.");
      return;
    }
    onStartRecording(sessionType, recordingMode, { includeMic, includeSystemAudio });
  };

  const isScreenMode = recordingMode === 'screen' || recordingMode === 'screen_audio';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-10">

      {/* Hero & Recording Trigger */}
      <section className="text-center space-y-6 pt-2 pb-4">
        <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-brand-50 dark:bg-brand-950/70 border border-brand-200 dark:border-brand-800 text-brand-700 dark:text-brand-300 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Multilingual Speech &bull; Screen Capture &bull; English &bull; Hindi &bull; Marathi &bull; Hinglish</span>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Listen. Capture. <span className="text-brand-600 dark:text-brand-400">Master.</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            One tap to capture lectures, online meetings, screen shares, and webinars. The AI synthesizes structured notes, decisions, and action items.
          </p>
        </div>

        {/* AI Video Analyzer Callout */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-brand-500/10 border border-rose-200/80 dark:border-rose-900/40 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3 text-left">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white shadow-md shadow-rose-500/20 shrink-0">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  AI Video Analyzer
                </span>
                <span className="px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 uppercase tracking-wider">
                  New
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Analyze local MP4/WEBM videos or public video links with scene keyframe extraction, transcript &amp; purpose intelligence.
              </p>
            </div>
          </div>
          <button
            onClick={onOpenVideoAnalyzer}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-md shadow-rose-500/20 flex items-center justify-center space-x-1.5 transition-all whitespace-nowrap"
          >
            <Video className="w-4 h-4" />
            <span>Open Video Analyzer</span>
          </button>
        </div>

        {/* 1. Primary Recording Mode Selector (Audio vs Screen) */}
        <div className="flex flex-col items-center space-y-3">
          <div className="inline-flex p-1.5 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/60 dark:border-slate-700/60 text-xs font-semibold shadow-inner">
            <button
              onClick={() => {
                setRecordingMode('audio');
                setIncludeMic(true);
              }}
              className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl transition-all ${
                recordingMode === 'audio'
                  ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>Audio Recording</span>
            </button>
            <button
              onClick={() => {
                setRecordingMode('screen');
                setIncludeMic(false);
                setIncludeSystemAudio(true);
              }}
              className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl transition-all ${
                recordingMode === 'screen'
                  ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Monitor className="w-4 h-4" />
              <span>Screen Recording</span>
            </button>
            <button
              onClick={() => {
                setRecordingMode('screen_audio');
                setIncludeMic(true);
                setIncludeSystemAudio(true);
              }}
              className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl transition-all ${
                recordingMode === 'screen_audio'
                  ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Video className="w-4 h-4" />
              <span>Screen + Audio</span>
            </button>
          </div>

          {/* Screen Recording Options Checkboxes */}
          {isScreenMode && (
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100/70 dark:bg-slate-800/50 p-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700/60 animate-in fade-in duration-150">
              <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeMic}
                  onChange={(e) => setIncludeMic(e.target.checked)}
                  className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <span>Include Microphone</span>
              </label>
              <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSystemAudio}
                  onChange={(e) => setIncludeSystemAudio(e.target.checked)}
                  className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <span>Include System Audio</span>
              </label>
            </div>
          )}
        </div>

        {/* 2. Session Context (Lecture vs Meeting vs Seminar) */}
        <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 border border-slate-300/60 dark:border-slate-700/60 text-xs font-medium">
          <button
            onClick={() => setSessionType('lecture')}
            className={`px-4 py-1.5 rounded-xl transition-all ${
              sessionType === 'lecture'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Lecture / Class
          </button>
          <button
            onClick={() => setSessionType('meeting')}
            className={`px-4 py-1.5 rounded-xl transition-all ${
              sessionType === 'meeting'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Team Meeting
          </button>
          <button
            onClick={() => setSessionType('seminar')}
            className={`px-4 py-1.5 rounded-xl transition-all ${
              sessionType === 'seminar'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Seminar / Workshop
          </button>
        </div>

        {/* 3. Dynamic Large Start Recording Button */}
        <div className="flex flex-col items-center justify-center pt-2">
          <button
            onClick={handleStart}
            className={`relative group flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32 rounded-full transition-all duration-300 active:scale-95 shadow-xl ${
              consentConfirmed
                ? isScreenMode
                  ? 'bg-gradient-to-tr from-indigo-600 via-purple-600 to-brand-500 text-white shadow-purple-500/30 hover:shadow-purple-500/50 hover:scale-105 ring-8 ring-purple-500/20'
                  : 'bg-gradient-to-tr from-brand-600 via-indigo-600 to-brand-500 text-white shadow-brand-500/30 hover:shadow-brand-500/50 hover:scale-105 ring-8 ring-brand-500/20'
                : 'bg-slate-300 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer hover:bg-slate-400'
            }`}
          >
            <div className="flex flex-col items-center space-y-1">
              {isScreenMode ? (
                <Monitor className="w-10 h-10 sm:w-12 sm:h-12 transition-transform group-hover:scale-110" />
              ) : (
                <Mic className="w-10 h-10 sm:w-12 sm:h-12 transition-transform group-hover:scale-110" />
              )}
              <span className="text-[10px] sm:text-xs font-bold tracking-wider uppercase text-center px-1">
                {isScreenMode ? 'Screen' : 'Start'}
              </span>
            </div>
          </button>

          {/* Ethics & Security Consent Notice */}
          <label className="mt-5 flex items-center space-x-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer max-w-md mx-auto select-none">
            <input
              type="checkbox"
              checked={consentConfirmed}
              onChange={(e) => setConsentConfirmed(e.target.checked)}
              className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <span className="text-left">
              I confirm I have permission to record this session <span className="text-slate-400 text-[11px]">(Required by security policy)</span>
            </span>
          </label>
        </div>
      </section>

      {/* Previous Sessions Section */}
      <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileText className="w-5 h-5 text-brand-600 dark:text-brand-400" />
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Previous Sessions
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
              {sessions.length}
            </span>
          </div>
        </div>

        {loadingSessions ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading previous sessions...
          </div>
        ) : sessions.length === 0 ? (
          <div className="p-10 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl text-center space-y-3 bg-white/50 dark:bg-slate-900/40">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center">
              <Mic className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-800 dark:text-slate-200 text-base">
              No sessions recorded yet
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Select an Audio or Screen recording mode above to begin your first session. The AI will take care of the rest.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {sessions.map((sess) => {
              const durationMin = Math.round(sess.duration_seconds / 60);
              const dateStr = sess.created_at ? new Date(sess.created_at).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              }) : 'Recent';

              const hasVideo = sess.has_video || sess.recording_mode === 'screen' || sess.recording_mode === 'screen_audio';

              return (
                <div
                  key={sess.id}
                  onClick={() => onOpenSession(sess.id)}
                  className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-500/50 dark:hover:border-brand-500/50 rounded-2xl p-4 sm:p-5 transition-all shadow-sm hover:shadow-md cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center space-x-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getBadgeColor(sess.session_type)}`}>
                        {getBadgeIcon(sess.session_type)}
                        <span className="capitalize">{sess.session_type || 'General'}</span>
                      </span>

                      {sess.analysis_type === 'video' ? (
                        <span className="inline-flex items-center space-x-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                          <Film className="w-3 h-3" />
                          <span>Video Analyzer</span>
                        </span>
                      ) : hasVideo ? (
                        <span className="inline-flex items-center space-x-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300">
                          <Video className="w-3 h-3" />
                          <span>Screen Video</span>
                        </span>
                      ) : null}

                      {sess.language_detected && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                          {sess.language_detected}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                      {sess.title || 'Untitled Recording'}
                    </h3>
                    <div className="flex items-center space-x-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{dateStr}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{durationMin > 0 ? `${durationMin} mins` : `${Math.round(sess.duration_seconds)}s`}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 self-end sm:self-center" onClick={(e) => e.stopPropagation()}>
                    {sess.pdf_path && (
                      <a
                        href={getPDFDownloadUrl(sess.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-brand-50 dark:hover:bg-brand-950/60 text-slate-600 dark:text-slate-300 hover:text-brand-600 transition-colors"
                        title="Download PDF"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this session?')) {
                          onDeleteSession(sess.id);
                        }
                      }}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 transition-colors"
                      title="Delete Session"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

    </div>
  );
}
