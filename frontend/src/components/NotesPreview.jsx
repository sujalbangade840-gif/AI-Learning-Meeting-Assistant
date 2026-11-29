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
  Check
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
  const isMeeting = session?.session_type === 'meeting';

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
            <span className="font-medium px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300 capitalize">
              {session?.session_type || 'Session'}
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

          {notes?.language_notes && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 italic">
              {notes.language_notes}
            </p>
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
        </div>

        {/* 1. Summary Callout */}
        {(activeTab === 'all' || activeTab === 'summary') && notes?.transcript_summary && (
          <section className="space-y-2">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Executive Summary
            </h2>
            <div className="border-l-2 border-zinc-900 dark:border-zinc-200 pl-4 py-1 text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-line bg-zinc-50/60 dark:bg-zinc-800/30 rounded-r-md">
              {notes.transcript_summary}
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
                          <td className="p-2.5 text-zinc-600 dark:text-zinc-400">{act.assignee || '—'}</td>
                          <td className="p-2.5 text-zinc-600 dark:text-zinc-400">{act.deadline || '—'}</td>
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

            {/* Discussion Points & Responsibilities */}
            {notes?.discussion_points?.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Key Discussion Points
                </h3>
                <ul className="list-disc list-inside space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {notes.discussion_points.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* 2. Detailed Notes Section */}
        {(activeTab === 'all' || activeTab === 'notes') && notes?.detailed_notes?.length > 0 && (
          <section className="space-y-5 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Detailed Notes
            </h2>
            <div className="space-y-5">
              {notes.detailed_notes.map((sec, idx) => (
                <div key={idx} className="space-y-2">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {sec.title}
                  </h3>
                  {sec.content && (
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                      {sec.content}
                    </p>
                  )}
                  {sec.key_points?.length > 0 && (
                    <ul className="space-y-1 pl-3 text-xs text-zinc-600 dark:text-zinc-400 list-disc">
                      {sec.key_points.map((pt, pIdx) => (
                        <li key={pIdx}>{pt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Core Definitions */}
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

        {/* 4. Diagrams */}
        {(activeTab === 'all' || activeTab === 'diagrams') && notes?.diagrams?.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Visual Diagrams
            </h2>
            <div className="space-y-4">
              {notes.diagrams.map((diag, idx) => (
                <DiagramRenderer key={idx} diagram={diag} id={`view-${idx}`} />
              ))}
            </div>
          </section>
        )}

        {/* 5. Exam Preparation & QA */}
        {(activeTab === 'all' || activeTab === 'exam') && notes?.exam_questions?.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Study &amp; Exam Questions
            </h2>
            <div className="space-y-2.5 text-xs">
              {notes.exam_questions.map((eq, idx) => (
                <div key={idx} className="p-3.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      Q{idx + 1}. {eq.question}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400">
                      {eq.difficulty || 'General'}
                    </span>
                  </div>
                  {eq.sample_answer && (
                    <p className="text-zinc-600 dark:text-zinc-400 pl-3 border-l border-zinc-200 dark:border-zinc-700 italic">
                      Answer: {eq.sample_answer}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 6. Key Takeaways */}
        {(activeTab === 'all' || activeTab === 'summary') && notes?.key_takeaways?.length > 0 && (
          <section className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Key Takeaways
            </h2>
            <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
              {notes.key_takeaways.map((take, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0 mt-0.5" />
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
