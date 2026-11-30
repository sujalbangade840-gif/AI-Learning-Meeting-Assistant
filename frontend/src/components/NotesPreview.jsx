import React, { useState } from 'react';
import {
  ArrowLeft,
  FileDown,
  Globe,
  FileText,
  Clock,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Video,
  CheckCircle2,
  ListTodo,
  Calendar,
  Sparkles,
  HelpCircle,
  Copy,
  Check,
  Zap,
  Image,
  Scale,
  GraduationCap,
  Briefcase,
  Wrench,
  Radio,
  BookOpen
} from 'lucide-react';
import DiagramRenderer from './DiagramRenderer';
import { getPDFDownloadUrl, getVideoStreamUrl } from '../services/api';

export default function NotesPreview({
  session,
  onBack,
  onGeneratePDF,
  onTranslateLanguage,
  isGeneratingPDF,
  isTranslating
}) {
  const [selectedLanguage, setSelectedLanguage] = useState(session?.output_language || 'original');
  const [activeTab, setActiveTab] = useState('all');
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const notes = session?.notes || {};
  const classification = notes?.classification || {};
  const category = (classification?.category || session?.session_type || 'general').toLowerCase();
  const isMeeting = category.includes('meeting') || category.includes('standup');
  const isLecture = category.includes('lecture') || category.includes('class');
  const isTutorial = category.includes('tutorial') || category.includes('demo');

  const keyframes = session?.keyframes || notes?.keyframes || [];

  const handleLanguageChange = (lang) => {
    setSelectedLanguage(lang);
    if (onTranslateLanguage) {
      onTranslateLanguage(lang);
    }
  };

  const handleCopyText = () => {
    const textToCopy = notes?.transcript_summary || notes?.full_transcript || '';
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const durationMin = Math.round((session?.duration_seconds || 0) / 60);
  const formattedDate = session?.created_at
    ? new Date(session.created_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : 'Recently';

  const getCategoryIcon = () => {
    if (isLecture) return <GraduationCap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />;
    if (isMeeting) return <Briefcase className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
    if (isTutorial) return <Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
    return <BookOpen className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />;
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* Top Document Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors w-fit"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Sessions</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Language Selector */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs">
            <Globe className="w-3.5 h-3.5 text-zinc-400" />
            <select
              value={selectedLanguage}
              onChange={(e) => handleLanguageChange(e.target.value)}
              disabled={isTranslating}
              className="bg-transparent font-medium text-zinc-700 dark:text-zinc-200 focus:outline-none cursor-pointer"
            >
              <option value="original">Natural / Original</option>
              <option value="English">English</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Hindi">Hindi (हिंदी)</option>
              <option value="Marathi">Marathi (मराठी)</option>
            </select>
            {isTranslating && <Loader2 className="w-3 h-3 text-zinc-500 animate-spin" />}
          </div>

          {/* Copy Summary Button */}
          <button
            onClick={handleCopyText}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
            title="Copy summary to clipboard"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-zinc-500" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {/* Direct Download if existing */}
          {session?.pdf_path && (
            <a
              href={getPDFDownloadUrl(session.id)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
              title="Download compiled PDF"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              <span>Download PDF</span>
            </a>
          )}

          {/* Generate / Re-compile PDF */}
          <button
            onClick={onGeneratePDF}
            disabled={isGeneratingPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-medium transition-colors disabled:opacity-60"
          >
            {isGeneratingPDF ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Compiling PDF...</span>
              </>
            ) : (
              <>
                <FileDown className="w-3.5 h-3.5" />
                <span>{session?.pdf_path ? 'Recompile PDF' : 'Generate PDF'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Document Body */}
      <article className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-6 sm:p-8 space-y-6">
        
        {/* Document Header & Metadata */}
        <header className="space-y-3 pb-6 border-b border-zinc-100 dark:border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-medium px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 capitalize">
              {getCategoryIcon()}
              <span>{category.replace('_', ' ')}</span>
            </span>
            <span className="text-zinc-400">&bull;</span>
            <span className="text-zinc-500 dark:text-zinc-400">
              {formattedDate}
            </span>
            <span className="text-zinc-400">&bull;</span>
            <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
              <Clock className="w-3 h-3 text-zinc-400" />
              {durationMin > 0 ? `${durationMin} mins` : `${Math.round(session?.duration_seconds || 0)}s`}
            </span>
            <span className="text-zinc-400">&bull;</span>
            <span className="text-zinc-500 dark:text-zinc-400">
              Lang: {notes?.detected_language || session?.language_detected || 'Auto'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {notes?.session_title || session?.title || 'Session Notes'}
          </h1>

          {/* Classification Rationale Banner */}
          {classification?.rationale && (
            <div className="p-2.5 rounded-md bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 flex items-start gap-2">
              <Sparkles className="w-3.5 h-3.5 text-blue-500 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">AI Content Understanding: </span>
                <span>{classification.rationale}</span>
              </div>
            </div>
          )}
        </header>

        {/* Video Player (if session has video capture) */}
        {session?.has_video && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              <Video className="w-3.5 h-3.5 text-zinc-500" />
              <span>Session Video Recording</span>
            </div>
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-black">
              <video
                controls
                src={getVideoStreamUrl(session.id)}
                className="w-full max-h-[380px] object-contain"
              />
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs border-b border-zinc-100 dark:border-zinc-800/80">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
              activeTab === 'all'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            All Notes
          </button>
          <button
            onClick={() => setActiveTab('summary')}
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
              activeTab === 'summary'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Summary
          </button>
          <button
            onClick={() => setActiveTab('notes')}
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
              activeTab === 'notes'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Detailed Content
          </button>
          {keyframes.length > 0 && (
            <button
              onClick={() => setActiveTab('keyframes')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                activeTab === 'keyframes'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              Visual Keyframes ({keyframes.length})
            </button>
          )}
          {notes?.diagrams?.length > 0 && (
            <button
              onClick={() => setActiveTab('diagrams')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                activeTab === 'diagrams'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              Diagrams ({notes.diagrams.length})
            </button>
          )}
          {(notes?.comparison_tables?.length > 0 || notes?.advantages_and_disadvantages?.length > 0) && (
            <button
              onClick={() => setActiveTab('comparisons')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                activeTab === 'comparisons'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              Comparisons &amp; Tradeoffs
            </button>
          )}
          {notes?.definitions?.length > 0 && (
            <button
              onClick={() => setActiveTab('definitions')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                activeTab === 'definitions'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              Definitions ({notes.definitions.length})
            </button>
          )}
          {notes?.exam_questions?.length > 0 && (
            <button
              onClick={() => setActiveTab('exam')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                activeTab === 'exam'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              Exam Prep ({notes.exam_questions.length})
            </button>
          )}
          {notes?.revision_notes?.length > 0 && (
            <button
              onClick={() => setActiveTab('revision')}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                activeTab === 'revision'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              Quick Revision
            </button>
          )}
        </div>

        {/* 1. Summary Callout */}
        {(activeTab === 'all' || activeTab === 'summary') && notes?.transcript_summary && (
          <section className="space-y-2">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Executive Overview
            </h2>
            <div className="border-l-2 border-zinc-900 dark:border-zinc-200 pl-4 py-1 text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-line bg-zinc-50/60 dark:bg-zinc-800/30 rounded-r-md">
              {notes.transcript_summary}
            </div>
          </section>
        )}

        {/* Visual Keyframes Gallery (for Screen Recordings and Videos) */}
        {(activeTab === 'all' || activeTab === 'keyframes') && keyframes.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                <Image className="w-3.5 h-3.5 text-cyan-600" />
                <span>Visual Keyframes &amp; On-Screen Text</span>
              </h2>
              <span className="text-[11px] text-zinc-400">
                {keyframes.length} visual samples extracted
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {keyframes.map((kf, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50/40 dark:bg-zinc-900/60 flex flex-col"
                >
                  <div className="relative bg-black aspect-video flex items-center justify-center overflow-hidden">
                    <img
                      src={`/api/sessions/${session.id}/frames/${kf.frame_filename}`}
                      alt={`Keyframe at ${kf.timestamp_formatted}`}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    <div className="absolute top-2 left-2 bg-black/75 text-white text-[10px] px-1.5 py-0.5 rounded font-mono">
                      {kf.timestamp_formatted}
                    </div>
                    <div className="absolute top-2 right-2 bg-zinc-900/80 text-zinc-200 text-[10px] px-1.5 py-0.5 rounded">
                      {kf.scene_type}
                    </div>
                  </div>
                  <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                    <p className="text-zinc-700 dark:text-zinc-300 text-[11px]">
                      {kf.visual_observation}
                    </p>
                    {kf.ocr_text && (
                      <div className="p-2 rounded bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[10px] text-zinc-600 dark:text-zinc-400 font-mono">
                        <span className="font-semibold block text-zinc-700 dark:text-zinc-300">Screen Text:</span>
                        <p className="line-clamp-2">{kf.ocr_text}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Meeting Intelligence (Decisions, Action Items, Timeline) */}
        {(activeTab === 'all' || activeTab === 'summary') && isMeeting && (
          <section className="space-y-4 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Meeting Outcomes
            </h2>

            {/* Decisions */}
            {notes?.meeting_decisions?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Agreed Decisions
                </h3>
                <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  {notes.meeting_decisions.map((dec, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                      <span>{dec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Action Items Table */}
            {notes?.meeting_action_items?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Action Items &amp; Tasks
                </h3>
                <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        <th className="p-2.5 font-medium">Task</th>
                        <th className="p-2.5 font-medium">Assignee</th>
                        <th className="p-2.5 font-medium">Deadline</th>
                        <th className="p-2.5 font-medium">Priority</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                      {notes.meeting_action_items.map((act, idx) => (
                        <tr key={idx} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                          <td className="p-2.5 font-medium text-zinc-900 dark:text-zinc-100">{act.task}</td>
                          <td className="p-2.5 text-zinc-600 dark:text-zinc-400">{act.assignee || 'Unspecified'}</td>
                          <td className="p-2.5 text-zinc-600 dark:text-zinc-400">{act.deadline || 'Unspecified'}</td>
                          <td className="p-2.5">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              act.priority === 'High'
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
                                : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}>
                              {act.priority || 'Normal'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* 2. Detailed Notes Section */}
        {(activeTab === 'all' || activeTab === 'notes') && notes?.detailed_notes?.length > 0 && (
          <section className="space-y-5 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Topic-Wise Explanations
            </h2>
            <div className="space-y-5">
              {notes.detailed_notes.map((sec, idx) => (
                <div key={idx} className="space-y-2 p-4 rounded-lg border border-zinc-100 dark:border-zinc-800/60 bg-zinc-50/30 dark:bg-zinc-900/40">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {sec.title}
                  </h3>
                  {sec.content && (
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                      {sec.content}
                    </p>
                  )}
                  {sec.key_points?.length > 0 && (
                    <ul className="space-y-1.5 pt-1 text-xs">
                      {sec.key_points.map((pt, pIdx) => {
                        const isAiSupp = pt.includes('[Supplementary AI Explanation]');
                        const isCoreConcept = pt.startsWith('Core Concept:');
                        return (
                          <li key={pIdx} className="flex items-start gap-2">
                            {isAiSupp ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-medium flex-shrink-0 mt-0.5">
                                AI Explanation
                              </span>
                            ) : isCoreConcept ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-medium flex-shrink-0 mt-0.5">
                                Core Concept
                              </span>
                            ) : (
                              <span className="text-zinc-400 mt-0.5">&bull;</span>
                            )}
                            <span className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                              {pt.replace('[Supplementary AI Explanation]:', '').replace('Core Concept:', '')}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Comparison Tables & Tradeoffs */}
        {(activeTab === 'all' || activeTab === 'comparisons') && (notes?.comparison_tables?.length > 0 || notes?.advantages_and_disadvantages?.length > 0) && (
          <section className="space-y-4 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-blue-500" />
              <span>Comparative Analysis &amp; Tradeoffs</span>
            </h2>

            {/* Comparison Tables */}
            {notes?.comparison_tables?.map((ct, idx) => (
              <div key={idx} className="space-y-2">
                <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{ct.title}</h3>
                <div className="overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-blue-50/50 dark:bg-blue-950/40 text-zinc-700 dark:text-zinc-300 border-b border-zinc-200 dark:border-zinc-800">
                      <tr>
                        {ct.headers?.map((h, hIdx) => (
                          <th key={hIdx} className="p-2.5 font-medium">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                      {ct.rows?.map((r, rIdx) => (
                        <tr key={rIdx} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                          {r.map((cell, cIdx) => (
                            <td key={cIdx} className="p-2.5 text-zinc-700 dark:text-zinc-300">{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}

            {/* Advantages and Disadvantages */}
            {notes?.advantages_and_disadvantages?.map((ad, idx) => (
              <div key={idx} className="p-3.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/30 dark:bg-zinc-900/40 space-y-2">
                <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{ad.concept}</h3>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-1">
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300 block">Advantages</span>
                    <ul className="space-y-1 text-emerald-700 dark:text-emerald-400">
                      {ad.advantages?.map((a, aIdx) => (
                        <li key={aIdx}>✔ {a}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-2.5 rounded bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 space-y-1">
                    <span className="font-semibold text-rose-800 dark:text-rose-300 block">Disadvantages / Tradeoffs</span>
                    <ul className="space-y-1 text-rose-700 dark:text-rose-400">
                      {ad.disadvantages?.map((d, dIdx) => (
                        <li key={dIdx}>✖ {d}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* 4. Core Definitions */}
        {(activeTab === 'all' || activeTab === 'definitions') && notes?.definitions?.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Core Definitions &amp; Terminology
            </h2>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {notes.definitions.map((def, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900 space-y-1"
                >
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100 block">
                    {def.term}
                  </span>
                  <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {def.definition}
                  </p>
                  {def.context && (
                    <p className="text-[11px] text-zinc-400 italic">
                      Context: {def.context}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. Diagrams */}
        {(activeTab === 'all' || activeTab === 'diagrams') && notes?.diagrams?.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Visual Diagrams &amp; Concept Flowcharts
            </h2>
            <div className="space-y-4">
              {notes.diagrams.map((diag, idx) => (
                <DiagramRenderer key={idx} diagram={diag} id={`view-${idx}`} />
              ))}
            </div>
          </section>
        )}

        {/* 6. Exam Preparation & QA */}
        {(activeTab === 'all' || activeTab === 'exam') && notes?.exam_questions?.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              University Exam Questions (6-7 Mark Standard)
            </h2>
            <div className="space-y-3 text-xs">
              {notes.exam_questions.map((eq, idx) => (
                <div key={idx} className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                      Q{idx + 1}. {eq.question}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-semibold">
                      {eq.difficulty || '6-7 Marks'}
                    </span>
                  </div>
                  {eq.sample_answer && (
                    <div className="text-zinc-700 dark:text-zinc-300 pl-3 border-l-2 border-zinc-300 dark:border-zinc-700 space-y-1">
                      <span className="text-[11px] font-semibold text-zinc-500 block uppercase tracking-wider">Model Answer:</span>
                      <p className="leading-relaxed whitespace-pre-line">{eq.sample_answer}</p>
                    </div>
                  )}
                  {eq.marking_points?.length > 0 && (
                    <div className="pt-1">
                      <span className="text-[11px] font-semibold text-zinc-500 block">Key Marking Scheme:</span>
                      <ul className="list-disc list-inside text-zinc-600 dark:text-zinc-400 space-y-0.5">
                        {eq.marking_points.map((mp, mIdx) => (
                          <li key={mIdx}>{mp}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 7. Quick 5-Minute Revision Notes */}
        {(activeTab === 'all' || activeTab === 'revision') && notes?.revision_notes?.length > 0 && (
          <section className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Quick 5-Minute Revision Notes</span>
            </h2>
            <div className="grid sm:grid-cols-2 gap-2 text-xs">
              {notes.revision_notes.map((rev, idx) => (
                <div key={idx} className="p-2.5 rounded bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 text-zinc-800 dark:text-zinc-200 flex items-start gap-2">
                  <span className="text-amber-500 flex-shrink-0 mt-0.5">⚡</span>
                  <span>{rev}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 8. Key Takeaways */}
        {(activeTab === 'all' || activeTab === 'summary') && notes?.key_takeaways?.length > 0 && (
          <section className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Core Strategic Takeaways
            </h2>
            <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
              {notes.key_takeaways.map((take, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span>{take}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Full Transcript Collapsible */}
        {notes?.full_transcript && (
          <section className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <button
              onClick={() => setTranscriptOpen(!transcriptOpen)}
              className="w-full flex items-center justify-between text-left text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 py-1"
            >
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-zinc-400" />
                <span>Original Audio / Video Transcript</span>
              </div>
              {transcriptOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {transcriptOpen && (
              <div className="mt-3 text-xs text-zinc-600 dark:text-zinc-400 font-mono leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto p-3.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950">
                {notes.full_transcript}
              </div>
            )}
          </section>
        )}

      </article>

    </div>
  );
}
