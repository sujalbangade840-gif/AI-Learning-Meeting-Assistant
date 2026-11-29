import React, { useState } from 'react';
import {
  ArrowLeft,
  FileDown,
  Globe,
  Sparkles,
  BookOpen,
  HelpCircle,
  GraduationCap,
  Zap,
  CheckCircle,
  Network,
  Users,
  Calendar,
  Clock,
  ChevronDown,
  ChevronUp,
  Download,
  Share2,
  FileText,
  Loader2,
  Video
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

  const notes = session?.notes || {};
  const isMeeting = session?.session_type === 'meeting';

  const handleLanguageChange = (lang) => {
    setSelectedLanguage(lang);
    if (onTranslateLanguage) {
      onTranslateLanguage(lang);
    }
  };

  const durationMin = Math.round((session?.duration_seconds || 0) / 60);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-in fade-in duration-200">
      
      {/* Top Navigation & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All Sessions</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          
          {/* Language Switcher */}
          <div className="flex items-center space-x-1.5 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={selectedLanguage}
              onChange={(e) => handleLanguageChange(e.target.value)}
              disabled={isTranslating}
              className="text-xs bg-transparent font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="original">Natural (Original / Hinglish)</option>
              <option value="English">English</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Hindi">Hindi (हिंदी)</option>
              <option value="Marathi">Marathi (मराठी)</option>
            </select>
            {isTranslating && <Loader2 className="w-3 h-3 text-brand-600 animate-spin" />}
          </div>

          {/* GENERATE PDF BUTTON */}
          <button
            onClick={onGeneratePDF}
            disabled={isGeneratingPDF}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-md shadow-brand-500/25 transition-all"
          >
            {isGeneratingPDF ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Compiling PDF...</span>
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                <span>GENERATE PDF</span>
              </>
            )}
          </button>

          {/* Download Direct if PDF already exists */}
          {session?.pdf_path && (
            <a
              href={getPDFDownloadUrl(session.id)}
              target="_blank"
              rel="noreferrer"
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors"
              title="Download Generated PDF"
            >
              <Download className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>

      {/* Session Title & Metadata Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-brand-100 dark:bg-brand-950/80 text-brand-700 dark:text-brand-300 uppercase tracking-wider border border-brand-200 dark:border-brand-800">
            {session?.session_type || 'Lecture'}
          </span>
          <span className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
            Language: {notes?.detected_language || session?.language_detected || 'Auto'}
          </span>
          <span className="text-xs text-slate-400 flex items-center space-x-1 ml-auto">
            <Clock className="w-3.5 h-3.5" />
            <span>{durationMin > 0 ? `${durationMin} mins` : `${Math.round(session?.duration_seconds || 0)}s`}</span>
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight">
          {notes?.session_title || session?.title || 'Session Notes Preview'}
        </h1>

        {notes?.language_notes && (
          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
            Note: {notes.language_notes}
          </p>
        )}
      </div>

      {/* Screen Video Recording Player */}
      {session?.has_video ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-lg space-y-3">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-200">
            <Video className="w-4 h-4 text-brand-400" />
            <span>Recorded Meeting / Screen Video Playback</span>
          </div>
          <video
            controls
            src={getVideoStreamUrl(session.id)}
            className="w-full max-h-[420px] rounded-2xl bg-black object-contain border border-slate-800 shadow-inner"
          />
        </div>
      ) : null}

      {/* Tab Navigation for Filtered Section Review */}
      <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-xs font-semibold border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
            activeTab === 'all'
              ? 'bg-brand-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          All Sections
        </button>
        <button
          onClick={() => setActiveTab('summary')}
          className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
            activeTab === 'summary'
              ? 'bg-brand-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Summary
        </button>
        <button
          onClick={() => setActiveTab('notes')}
          className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
            activeTab === 'notes'
              ? 'bg-brand-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Detailed Notes
        </button>
        {notes?.diagrams?.length > 0 && (
          <button
            onClick={() => setActiveTab('diagrams')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
              activeTab === 'diagrams'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Diagrams ({notes.diagrams.length})
          </button>
        )}
        {notes?.definitions?.length > 0 && (
          <button
            onClick={() => setActiveTab('definitions')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
              activeTab === 'definitions'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Definitions ({notes.definitions.length})
          </button>
        )}
        {notes?.exam_questions?.length > 0 && (
          <button
            onClick={() => setActiveTab('exam')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
              activeTab === 'exam'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Exam Prep ({notes.exam_questions.length})
          </button>
        )}
      </div>

      {/* Content Sections */}

      {/* 1. Complete Session Summary */}
      {(activeTab === 'all' || activeTab === 'summary') && notes?.transcript_summary && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-brand-600 dark:text-brand-400">
            <Sparkles className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Complete Session Summary
            </h2>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {notes.transcript_summary}
          </p>
        </section>
      )}

      {/* Meeting Action Items & Decisions */}
      {(activeTab === 'all' || activeTab === 'summary') && isMeeting && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex items-center space-x-2 text-emerald-600 dark:text-emerald-400">
            <Users className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Meeting Intelligence &amp; Overview
            </h2>
          </div>

          {/* Discussion Points */}
          {notes?.discussion_points?.length > 0 && (
            <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 space-y-2">
              <h3 className="text-xs font-bold text-sky-800 dark:text-sky-300 uppercase tracking-wider">
                Key Discussion Points
              </h3>
              <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-sky-950 dark:text-sky-200">
                {notes.discussion_points.map((pt, i) => (
                  <li key={i} className="leading-relaxed font-medium">{pt}</li>
                ))}
              </ol>
            </div>
          )}

          {/* Assigned Responsibilities */}
          {notes?.responsibilities?.length > 0 && (
            <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 space-y-2.5">
              <h3 className="text-xs font-bold text-teal-800 dark:text-teal-300 uppercase tracking-wider">
                Assigned Team Responsibilities
              </h3>
              <div className="grid sm:grid-cols-2 gap-2 text-xs">
                {notes.responsibilities.map((r, i) => (
                  <div key={i} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900/60 shadow-xs">
                    <span className="font-bold text-teal-700 dark:text-teal-400 text-sm block">{r.person}</span>
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{r.responsibility}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Deadlines & Next Meeting Schedule */}
          {(notes?.deadlines?.length > 0 || (notes?.next_meeting && notes.next_meeting.toLowerCase() !== 'none discussed')) && (
            <div className="p-4 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800/60 space-y-2">
              <h3 className="text-xs font-bold text-orange-800 dark:text-orange-300 uppercase tracking-wider">
                Timeline &amp; Schedule
              </h3>
              <div className="space-y-1.5 text-xs sm:text-sm text-orange-950 dark:text-orange-200">
                {notes?.deadlines?.map((d, i) => (
                  <div key={i} className="flex items-center space-x-2">
                    <span className="font-bold">Deadline ({d.item}):</span>
                    <span className="px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-900/80 font-bold text-rose-600 dark:text-rose-400">{d.deadline}</span>
                  </div>
                ))}
                {notes?.next_meeting && notes.next_meeting.toLowerCase() !== 'none discussed' && (
                  <div className="flex items-center space-x-2">
                    <span className="font-bold">Next Meeting:</span>
                    <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/80 font-bold text-blue-700 dark:text-blue-300">{notes.next_meeting}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Decisions */}
          {notes?.meeting_decisions?.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Decisions Agreed Upon
              </h3>
              <ul className="space-y-1.5">
                {notes.meeting_decisions.map((dec, i) => (
                  <li key={i} className="flex items-start space-x-2 text-sm text-slate-800 dark:text-slate-200">
                    <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                    <span>{dec}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Items Table */}
          {notes?.meeting_action_items?.length > 0 && (
            <div className="space-y-2 pt-2">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Action Items
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-3">Task</th>
                      <th className="p-3">Assignee</th>
                      <th className="p-3">Deadline</th>
                      <th className="p-3">Priority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {notes.meeting_action_items.map((act, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="p-3 font-medium text-slate-900 dark:text-white">{act.task}</td>
                        <td className="p-3 text-slate-600 dark:text-slate-300">{act.assignee || 'TBD'}</td>
                        <td className="p-3 text-slate-600 dark:text-slate-300">{act.deadline || 'TBD'}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-md font-semibold text-[10px] ${
                            act.priority === 'High'
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                              : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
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

      {/* 2. Detailed Notes */}
      {(activeTab === 'all' || activeTab === 'notes') && notes?.detailed_notes?.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex items-center space-x-2 text-brand-600 dark:text-brand-400">
            <BookOpen className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Detailed Notes &amp; Explanations
            </h2>
          </div>

          <div className="space-y-6 divide-y divide-slate-100 dark:divide-slate-800">
            {notes.detailed_notes.map((sec, idx) => (
              <div key={idx} className={idx > 0 ? 'pt-5 space-y-2' : 'space-y-2'}>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {sec.title}
                </h3>
                {sec.content && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {sec.content}
                  </p>
                )}
                {sec.key_points?.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {sec.key_points.map((pt, pIdx) => (
                      <li key={pIdx} className="flex items-start space-x-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 flex-shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Important Definitions & Core Terms */}
      {(activeTab === 'all' || activeTab === 'definitions') && notes?.definitions?.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400">
            <BookOpen className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Important Definitions &amp; Core Concepts
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {notes.definitions.map((def, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/60 space-y-1.5"
              >
                <h4 className="text-sm font-bold text-indigo-950 dark:text-indigo-200">
                  {def.term}
                </h4>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {def.definition}
                </p>
                {def.context && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                    Context: {def.context}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Visual Diagrams & Flowcharts */}
      {(activeTab === 'all' || activeTab === 'diagrams') && notes?.diagrams?.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-amber-600 dark:text-amber-400">
            <Network className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Visual Diagrams &amp; Flowcharts
            </h2>
          </div>

          <div className="space-y-4">
            {notes.diagrams.map((diag, idx) => (
              <DiagramRenderer key={idx} diagram={diag} id={`view-${idx}`} />
            ))}
          </div>
        </section>
      )}

      {/* 5. Questions and Answers */}
      {(activeTab === 'all' || activeTab === 'notes') && notes?.qa_pairs?.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-purple-600 dark:text-purple-400">
            <HelpCircle className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Questions &amp; Answers
            </h2>
          </div>

          <div className="space-y-3">
            {notes.qa_pairs.map((qa, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/60 space-y-1.5 text-xs">
                <p className="font-bold text-slate-900 dark:text-slate-100">
                  Q: {qa.question}
                </p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-purple-600 dark:text-purple-400">Answer: </span>
                  {qa.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Important Exam Preparation Questions */}
      {(activeTab === 'all' || activeTab === 'exam') && notes?.exam_questions?.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-pink-600 dark:text-pink-400">
            <GraduationCap className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Exam &amp; Interview Preparation Questions
            </h2>
          </div>

          <div className="space-y-3">
            {notes.exam_questions.map((eq, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-pink-50/40 dark:bg-pink-950/20 border border-pink-100 dark:border-pink-900/60 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    Question {idx + 1}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md font-semibold text-[10px] ${
                    eq.difficulty === 'Hard'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                      : eq.difficulty === 'Medium'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  }`}>
                    {eq.difficulty || 'Medium'}
                  </span>
                </div>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {eq.question}
                </p>
                {eq.sample_answer && (
                  <p className="text-slate-600 dark:text-slate-400 italic pt-1 border-t border-pink-100 dark:border-pink-900/40">
                    Model Answer: {eq.sample_answer}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 7. Quick 5-Minute Revision Notes */}
      {(activeTab === 'all' || activeTab === 'summary') && notes?.revision_notes?.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-cyan-600 dark:text-cyan-400">
            <Zap className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Quick 5-Minute Revision Points
            </h2>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 text-xs">
            {notes.revision_notes.map((rev, idx) => (
              <li
                key={idx}
                className="p-3 rounded-xl bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-100 dark:border-cyan-900/60 text-slate-800 dark:text-slate-200 flex items-start space-x-2"
              >
                <span className="text-cyan-600 font-bold">&bull;</span>
                <span>{rev}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 8. Key Takeaways */}
      {(activeTab === 'all' || activeTab === 'summary') && notes?.key_takeaways?.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-teal-600 dark:text-teal-400">
            <CheckCircle className="w-5 h-5" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Key Takeaways
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-slate-800 dark:text-slate-200">
            {notes.key_takeaways.map((take, idx) => (
              <li key={idx} className="flex items-start space-x-2">
                <CheckCircle className="w-4 h-4 text-teal-500 flex-shrink-0 mt-0.5" />
                <span>{take}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Full Transcript Accordion */}
      {notes?.full_transcript && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
          <button
            onClick={() => setTranscriptOpen(!transcriptOpen)}
            className="w-full flex items-center justify-between text-left text-sm font-bold text-slate-800 dark:text-slate-200"
          >
            <div className="flex items-center space-x-2">
              <FileText className="w-4 h-4 text-slate-500" />
              <span>Full Audio Transcript</span>
            </div>
            {transcriptOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {transcriptOpen && (
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 font-mono leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl">
              {notes.full_transcript}
            </div>
          )}
        </section>
      )}

      {/* Floating Bottom PDF Generation Banner for Mobile & Desktop */}
      <div className="sticky bottom-4 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xl flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-slate-900 dark:text-white block">
            Ready to export?
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Generates a high-resolution, multi-page professional PDF.
          </span>
        </div>

        <button
          onClick={onGeneratePDF}
          disabled={isGeneratingPDF}
          className="flex items-center space-x-2 px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-lg shadow-brand-500/25 transition-all"
        >
          {isGeneratingPDF ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating...</span>
            </>
          ) : (
            <>
              <FileDown className="w-4 h-4" />
              <span>GENERATE PDF</span>
            </>
          )}
        </button>
      </div>

    </div>
  );
}
