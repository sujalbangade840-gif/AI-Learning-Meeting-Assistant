import React, { useState, useEffect, useRef } from 'react';
import {
  Film,
  Upload,
  Link as LinkIcon,
  Clock,
  FileText,
  Search,
  Copy,
  Check,
  CheckCircle2,
  AlertCircle,
  Eye,
  BookOpen,
  HelpCircle,
  Download,
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
  List,
  Layers,
  Cpu,
  Globe
} from 'lucide-react';
import {
  uploadVideoForAnalysis,
  analyzeVideoLink,
  getVideoAnalysis,
  getFrameImageUrl,
  getVideoStreamUrl,
  getPDFDownloadUrl,
  generatePDF,
  translateNotes
} from '../services/api';

const LANGUAGE_OPTIONS = [
  { code: 'English', label: 'English' },
  { code: 'Hindi', label: 'Hindi (हिंदी)' },
  { code: 'Marathi', label: 'Marathi (मराठी)' },
  { code: 'Hinglish', label: 'Hinglish (हिंग्लिश)' }
];

export default function VideoAnalyzerView({
  initialSessionId = null,
  onBack,
  onSessionCreated
}) {
  const [activeTab, setActiveTab] = useState('overview'); // overview, transcript, summary, purpose, visual, learning
  const [inputMethod, setInputMethod] = useState('upload'); // 'upload' | 'link'
  
  // File upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [fileMetadata, setFileMetadata] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  
  // Link state
  const [videoUrl, setVideoUrl] = useState('');
  
  // Session & Progress state
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [sessionData, setSessionData] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState('idle'); // idle, processing, completed, error
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  
  // Transcript search & copy
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const videoPlayerRef = useRef(null);
  const pollIntervalRef = useRef(null);

  useEffect(() => {
    if (initialSessionId) {
      setSessionId(initialSessionId);
      loadExistingSession(initialSessionId);
    }
  }, [initialSessionId]);

  useEffect(() => {
    return () => {
      if (filePreviewUrl && filePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(filePreviewUrl);
      }
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [filePreviewUrl]);

  useEffect(() => {
    if (status === 'processing' && sessionId) {
      pollIntervalRef.current = setInterval(async () => {
        try {
          const data = await getVideoAnalysis(sessionId);
          setSessionData(data);
          setProgress(data.progress || 10);
          if (data.progress_message) {
            setProgressMessage(data.progress_message);
          }
          if (data.status === 'completed') {
            setStatus('completed');
            clearInterval(pollIntervalRef.current);
          } else if (data.status === 'error') {
            setStatus('error');
            setErrorMessage(data.error_message || 'Video analysis failed');
            clearInterval(pollIntervalRef.current);
          }
        } catch (err) {
          console.warn('Polling error:', err);
        }
      }, 1500);
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [status, sessionId]);

  async function loadExistingSession(id) {
    try {
      setStatus('processing');
      const data = await getVideoAnalysis(id);
      setSessionData(data);
      setProgress(data.progress || 0);
      setProgressMessage(data.progress_message || '');
      if (data.status === 'completed') {
        setStatus('completed');
      } else if (data.status === 'error') {
        setStatus('error');
        setErrorMessage(data.error_message);
      }
    } catch (err) {
      setStatus('error');
      setErrorMessage(err.message);
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
  };

  const processSelectedFile = (file) => {
    const validExtensions = ['mp4', 'mov', 'webm', 'mkv'];
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!validExtensions.includes(ext)) {
      setErrorMessage(`Unsupported format .${ext}. Allowed formats: MP4, MOV, WEBM, MKV.`);
      return;
    }

    if (file.size > 500 * 1024 * 1024) {
      setErrorMessage('File size exceeds the 500 MB limit.');
      return;
    }

    setErrorMessage(null);
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setFilePreviewUrl(objectUrl);

    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.src = objectUrl;
    tempVideo.onloadedmetadata = () => {
      setFileMetadata({
        duration: Math.round(tempVideo.duration),
        width: tempVideo.videoWidth,
        height: tempVideo.videoHeight,
        sizeMb: (file.size / (1024 * 1024)).toFixed(1)
      });
    };
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setStatus('processing');
    setProgress(5);
    setProgressMessage(`Uploading video to local intelligence engine (${selectedLanguage})...`);

    try {
      const res = await uploadVideoForAnalysis(selectedFile, '', selectedLanguage);
      setSessionId(res.session_id);
      if (onSessionCreated) onSessionCreated(res.session_id);
    } catch (err) {
      setStatus('error');
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLinkSubmit = async (e) => {
    e?.preventDefault();
    const cleanUrl = videoUrl.trim();
    if (!cleanUrl) {
      setErrorMessage('Please enter a valid video URL');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setStatus('processing');
    setProgress(5);
    setProgressMessage(`Verifying URL and extracting metadata (${selectedLanguage})...`);

    try {
      const res = await analyzeVideoLink(cleanUrl, selectedLanguage);
      setSessionId(res.session_id);
      if (onSessionCreated) onSessionCreated(res.session_id);
    } catch (err) {
      setStatus('error');
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTranslate = async (targetLang) => {
    if (!sessionId || isTranslating || targetLang === (sessionData?.output_language || selectedLanguage)) return;
    setIsTranslating(true);
    try {
      const res = await translateNotes(sessionId, targetLang);
      if (res) {
        setSessionData(prev => ({
          ...prev,
          output_language: targetLang,
          video_analysis: res.video_analysis || prev.video_analysis,
          notes: res.notes || prev.notes
        }));
      }
    } catch (err) {
      alert('Translation failed: ' + err.message);
    } finally {
      setIsTranslating(false);
    }
  };

  const seekVideoTo = (seconds) => {
    if (videoPlayerRef.current) {
      videoPlayerRef.current.currentTime = seconds;
      videoPlayerRef.current.play().catch(() => {});
    }
  };

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadPdf = async () => {
    if (!sessionId) return;
    setIsGeneratingPdf(true);
    try {
      await generatePDF(sessionId);
      window.open(getPDFDownloadUrl(sessionId), '_blank');
    } catch (err) {
      alert('PDF generation error: ' + err.message);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const formatTime = (secs) => {
    if (secs == null || isNaN(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const va = sessionData?.video_analysis || {};
  const notes = sessionData?.notes || {};
  const overview = va.video_overview || {
    title: notes.session_title || sessionData?.title || 'Video Overview',
    short_overview: notes.transcript_summary || '',
    main_topic: notes.classification?.category || 'Educational',
    video_category: notes.classification?.category || 'Lecture',
    output_language: sessionData?.output_language || 'English'
  };
  const transcription = va.transcription || va.transcript_data || {
    segments: notes.segments || [],
    full_transcript: notes.full_transcript || sessionData?.transcript || ''
  };
  const summary = va.detailed_summary || {
    short_summary: notes.transcript_summary || '',
    detailed_summary: notes.transcript_summary || '',
    topic_wise_summary: notes.detailed_notes || [],
    important_points: notes.revision_notes || [],
    key_takeaways: notes.key_takeaways || []
  };
  const purpose = va.purpose_of_video || va.video_purpose || {
    why_created: notes.classification?.rationale || '',
    main_objective: notes.transcript_summary || '',
    core_message: notes.transcript_summary || ''
  };
  const creatorComm = va.creator_communication || {};
  const visualAnalysis = va.visual_analysis || {
    visual_timeline: notes.visual_keyframes || [],
    diagrams_and_drawings: notes.diagrams || []
  };
  const learning = va.learning_content || {
    core_concepts: notes.detailed_notes || [],
    definitions: notes.definitions || [],
    questions_and_practice: notes.exam_questions || [],
    quick_revision_points: notes.revision_notes || []
  };

  const transcriptSegments = transcription.segments || [];
  const filteredSegments = transcriptSegments.filter(seg =>
    !transcriptSearch ||
    seg.text.toLowerCase().includes(transcriptSearch.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* View Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center space-x-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              title="Return to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h1 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              AI Video Analyzer
            </h1>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Multi-modal understanding: visual keyframe extraction, speech ASR, purpose breakdown, and learning content.
            </p>
          </div>
        </div>

        {status === 'completed' && (
          <div className="flex flex-wrap items-center gap-2">
            {/* Language Switcher with Instant Translation */}
            <div className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs shadow-2xs">
              <Globe className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <select
                value={sessionData?.output_language || selectedLanguage}
                onChange={(e) => handleTranslate(e.target.value)}
                disabled={isTranslating}
                className="bg-transparent text-xs font-semibold text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
                title="Translate video notes to another language"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="dark:bg-zinc-900">
                    {opt.label}
                  </option>
                ))}
              </select>
              {isTranslating && (
                <RefreshCw className="w-3 h-3 text-zinc-400 animate-spin ml-1" />
              )}
            </div>

            <button
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-semibold shadow-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isGeneratingPdf ? 'Compiling...' : 'Export PDF'}</span>
            </button>
            <button
              onClick={() => {
                setStatus('idle');
                setSessionId(null);
                setSessionData(null);
                setSelectedFile(null);
                setFilePreviewUrl(null);
                setVideoUrl('');
              }}
              className="flex items-center space-x-1 px-3 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>New Analysis</span>
            </button>
          </div>
        )}
      </div>

      {/* 1. INPUT FORM (Upload or Link) */}
      {status === 'idle' && (
        <div className="space-y-4 max-w-2xl mx-auto">
          
          {/* Method Segment Toggle */}
          <div className="flex justify-center">
            <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-medium">
              <button
                onClick={() => setInputMethod('upload')}
                className={`flex items-center space-x-1.5 px-4 py-1.5 rounded-md transition-colors ${
                  inputMethod === 'upload'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-semibold shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Video File</span>
              </button>
              <button
                onClick={() => setInputMethod('link')}
                className={`flex items-center space-x-1.5 px-4 py-1.5 rounded-md transition-colors ${
                  inputMethod === 'link'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-semibold shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>Video Link / URL</span>
              </button>
            </div>
          </div>

          {/* Notes & Summary Output Language Selector */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xs">
            <div className="flex items-center space-x-2.5">
              <div className="w-7 h-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-400 shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Notes & Summary Language</p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Choose preferred language for AI analysis & notes</p>
              </div>
            </div>
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500 cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="dark:bg-zinc-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 text-xs flex items-start space-x-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              <div>
                <p className="font-semibold">{errorMessage}</p>
                <p className="text-[11px] opacity-80 mt-0.5">
                  Tip: If an external video URL cannot be accessed due to platform restrictions, please upload the video file directly.
                </p>
              </div>
            </div>
          )}

          {/* Method A: Upload Video File */}
          {inputMethod === 'upload' && (
            <div className="space-y-4">
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => document.getElementById('video-file-input')?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                  dragActive
                    ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-400 dark:bg-zinc-800/40'
                    : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-600 bg-white dark:bg-zinc-900'
                }`}
              >
                <input
                  id="video-file-input"
                  type="file"
                  accept=".mp4,.mov,.webm,.mkv,video/mp4,video/webm,video/quicktime,video/x-matroska"
                  className="hidden"
                  onChange={handleFileChange}
                />
                
                <div className="space-y-2 max-w-sm mx-auto">
                  <div className="w-10 h-10 mx-auto rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedFile ? selectedFile.name : 'Click to upload or drag and drop video'}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      MP4, MOV, WEBM, or MKV &bull; Max 500 MB
                    </p>
                  </div>

                  {selectedFile && fileMetadata && (
                    <div className="pt-2 text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                      Size: {fileMetadata.sizeMb} MB &bull; Duration: {formatTime(fileMetadata.duration)} &bull; {fileMetadata.width}x{fileMetadata.height}
                    </div>
                  )}
                </div>
              </div>

              {selectedFile && filePreviewUrl && (
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    <span>Preview</span>
                    <button
                      onClick={() => {
                        setSelectedFile(null);
                        setFilePreviewUrl(null);
                        setFileMetadata(null);
                      }}
                      className="text-zinc-500 hover:text-rose-600 transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                  <video
                    src={filePreviewUrl}
                    controls
                    className="w-full max-h-64 rounded-lg bg-black object-contain"
                  />
                  <div className="flex justify-end pt-1">
                    <button
                      onClick={handleUploadSubmit}
                      disabled={isSubmitting}
                      className="px-4 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-semibold transition-colors"
                    >
                      {isSubmitting ? 'Submitting...' : 'Analyze Video File'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Method B: Video Link / URL */}
          {inputMethod === 'link' && (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Analyze Public Video Link
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Paste a publicly accessible URL from YouTube, lectures, or direct video streams.
                </p>
              </div>

              <form onSubmit={handleLinkSubmit} className="space-y-3">
                <div className="relative">
                  <LinkIcon className="w-4 h-4 absolute left-3 top-2.5 text-zinc-400" />
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-500"
                    required
                  />
                </div>

                <div className="flex items-start space-x-2 p-2.5 rounded-md bg-zinc-50 dark:bg-zinc-800/50 text-[11px] text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-750">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>Strict SSRF validation protects private subnets and credentials. DRM/paywalled videos cannot be extracted.</span>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting || !videoUrl.trim()}
                    className="px-4 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {isSubmitting ? 'Verifying...' : 'Analyze Video URL'}
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>
      )}

      {/* 2. PROCESSING MONITOR */}
      {status === 'processing' && (
        <div className="max-w-md mx-auto py-12 text-center space-y-5">
          <div className="w-10 h-10 mx-auto rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
            <Film className="w-5 h-5 text-zinc-700 dark:text-zinc-300 animate-pulse" />
          </div>

          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Processing Video Analysis
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {progressMessage || 'Probing media streams and extracting keyframes...'}
            </p>
          </div>

          <div className="space-y-1.5 text-left">
            <div className="w-full bg-zinc-200 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-zinc-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.max(progress, 6)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-mono text-zinc-400">
              <span>{progress}% complete</span>
              <span>100% Local GPU Accelerated</span>
            </div>
          </div>
        </div>
      )}

      {/* 3. ERROR STATE */}
      {status === 'error' && (
        <div className="max-w-md mx-auto py-8 text-center space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6">
          <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Video Analysis Failed</h3>
            <p className="text-xs text-rose-600 dark:text-rose-400">{errorMessage}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              onClick={() => {
                if (sessionData?.video_url) {
                  setVideoUrl(sessionData.video_url);
                  setInputMethod('link');
                }
                setSessionId(null);
                setSessionData(null);
                setErrorMessage(null);
                setStatus('idle');
              }}
              className="px-4 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold transition-colors shadow-xs"
            >
              {sessionData?.video_url ? 'Re-analyze This Video' : 'Analyze New Video'}
            </button>
            <button
              onClick={() => {
                setSessionId(null);
                setSessionData(null);
                setSelectedFile(null);
                setFilePreviewUrl(null);
                setVideoUrl('');
                setErrorMessage(null);
                setStatus('idle');
              }}
              className="px-3 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors"
            >
              Start Fresh
            </button>
          </div>
        </div>
      )}

      {/* 4. COMPLETED RESULTS (Linear/Notion-Style Document View) */}
      {status === 'completed' && (
        <div className="space-y-6">
          
          {/* Top Video Stage Bar */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-2xs">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              
              <div className="lg:col-span-5 aspect-video bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoPlayerRef}
                  src={sessionId ? getVideoStreamUrl(sessionId) : (filePreviewUrl || '')}
                  controls
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    {overview.category || 'General Video'}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    Language: {(sessionData?.output_language || overview.language || 'English').toUpperCase()}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    Duration: {overview.duration_formatted || formatTime(sessionData?.duration)}
                  </span>
                </div>

                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
                  {overview.title || sessionData?.title || 'Video Analysis Session'}
                </h2>

                <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                  {overview.short_overview || summary.short_summary || 'Multi-dimensional analysis completed.'}
                </p>

                {va.telemetry && (
                  <div className="flex items-center space-x-2 text-[11px] text-zinc-400 pt-1">
                    <Cpu className="w-3 h-3 text-emerald-500" />
                    <span>Processed in <b>{((va.telemetry.total_ms || 0) / 1000).toFixed(1)}s</b></span>
                    <span>&bull;</span>
                    <span>Whisper: {((va.telemetry.asr_ms || 0) / 1000).toFixed(1)}s</span>
                    <span>&bull;</span>
                    <span>Vision: {((va.telemetry.vision_ms || 0) / 1000).toFixed(1)}s</span>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Clean Horizontal Tab Bar */}
          <div className="flex overflow-x-auto border-b border-zinc-200 dark:border-zinc-800 gap-1 text-xs">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'transcript', label: 'Transcript', count: transcriptSegments.length },
              { id: 'summary', label: 'Detailed Summary' },
              { id: 'purpose', label: 'Intent & Grounding' },
              { id: 'visual', label: 'Keyframes', count: visualAnalysis.keyframes?.length },
              { id: 'learning', label: 'Study Content' }
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-1.5 px-3.5 py-2 font-medium border-b-2 transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-zinc-900 dark:border-zinc-100 text-zinc-950 dark:text-zinc-100 font-semibold'
                      : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count != null && (
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-2">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                  Executive Summary
                </h3>
                <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                  {overview.short_overview || summary.short_summary || 'No overview available.'}
                </p>
              </div>

              {summary.key_takeaways && summary.key_takeaways.length > 0 && (
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                    Key Takeaways
                  </h3>
                  <ul className="space-y-2">
                    {summary.key_takeaways.map((point, idx) => (
                      <li key={idx} className="flex items-start space-x-2 text-xs text-zinc-700 dark:text-zinc-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-zinc-100 mt-1.5 shrink-0" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TRANSCRIPT */}
          {activeTab === 'transcript' && (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                <div className="relative w-full sm:max-w-xs md:max-w-sm">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                    <Search className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="text"
                    value={transcriptSearch}
                    onChange={(e) => setTranscriptSearch(e.target.value)}
                    placeholder="Search in transcript..."
                    className="w-full pl-9 pr-8 py-1.5 rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
                  />
                  {transcriptSearch && (
                    <button
                      onClick={() => setTranscriptSearch('')}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      &times;
                    </button>
                  )}
                </div>

                <button
                  onClick={() => copyToClipboard(transcription.full_transcript || '', 'transcript')}
                  className="flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 font-medium transition-colors shrink-0"
                >
                  {copiedKey === 'transcript' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'transcript' ? 'Copied' : 'Copy Full Transcript'}</span>
                </button>
              </div>

              <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
                {filteredSegments.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-6 text-center">No matching speech segments found.</p>
                ) : (
                  filteredSegments.map((seg, idx) => (
                    <div
                      key={idx}
                      onClick={() => seekVideoTo(seg.start)}
                      className="p-2 rounded-md hover:bg-zinc-50 dark:hover:bg-zinc-800/60 cursor-pointer flex items-start space-x-3 transition-colors"
                    >
                      <span className="font-mono text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 shrink-0">
                        {formatTime(seg.start)}
                      </span>
                      <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">
                        {seg.text}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SUMMARY */}
          {activeTab === 'summary' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-2">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                  Comprehensive Summary
                </h3>
                <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                  {summary.detailed_summary || summary.short_summary || 'No summary available.'}
                </p>
              </div>

              {summary.topic_wise_summary && summary.topic_wise_summary.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                    Topic Breakdown
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {summary.topic_wise_summary.map((t, idx) => (
                      <div
                        key={idx}
                        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 space-y-1.5"
                      >
                        <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {t.topic}
                        </h4>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {t.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: INTENT & EVIDENCE GROUNDING */}
          {activeTab === 'purpose' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                  Video Purpose Breakdown
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 space-y-1">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">Objective:</span>
                    <p className="text-zinc-600 dark:text-zinc-400">{purpose.main_objective || 'N/A'}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 space-y-1">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">Target Audience:</span>
                    <p className="text-zinc-600 dark:text-zinc-400">{purpose.intended_audience || 'General'}</p>
                  </div>
                </div>
              </div>

              {/* Grounded Creator Communication (Strict Evidence Separation) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Explicitly Stated Messages */}
                <div className="bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-900/60 rounded-xl p-4 space-y-3">
                  <div className="flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <h4 className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider">
                      Explicitly Stated by Creator
                    </h4>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Direct claims made verbatim in the audio transcript or slides:
                  </p>
                  <ul className="space-y-2">
                    {(creatorComm.explicitly_stated_messages || []).map((msg, idx) => (
                      <li key={idx} className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-xs text-zinc-800 dark:text-zinc-200 space-y-1">
                        <p>{msg.message}</p>
                        {msg.evidence && (
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 italic">
                            Evidence: "{msg.evidence}"
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* AI Inferred Messages */}
                <div className="bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl p-4 space-y-3">
                  <div className="flex items-center space-x-2">
                    <Layers className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                      AI-Inferred Subtext &amp; Motives
                    </h4>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Carefully reasoned subtext derived from context and presentation tone:
                  </p>
                  <ul className="space-y-2">
                    {(creatorComm.ai_inferred_messages || []).map((msg, idx) => (
                      <li key={idx} className="p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-800/50 text-xs text-zinc-800 dark:text-zinc-200 space-y-1">
                        <p>{msg.message}</p>
                        {msg.reasoning && (
                          <p className="text-[10px] text-zinc-500 italic">
                            Reasoning: {msg.reasoning}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

              </div>
            </div>
          )}

          {/* TAB 5: VISUAL KEYFRAMES */}
          {activeTab === 'visual' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-zinc-500">
                  Sampled at visual transitions. Click any keyframe to seek the video.
                </p>
                <span className="text-[11px] font-mono text-zinc-500">
                  {visualAnalysis.keyframes?.length || 0} Keyframes
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(visualAnalysis.keyframes || []).map((kf, idx) => (
                  <div
                    key={idx}
                    onClick={() => seekVideoTo(kf.timestamp_seconds)}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors cursor-pointer"
                  >
                    <div className="relative aspect-video bg-black">
                      <img
                        src={getFrameImageUrl(sessionId, kf.filename)}
                        alt={`Frame at ${kf.timestamp_formatted}`}
                        className="w-full h-full object-cover"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                      <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white font-mono text-[10px]">
                        {kf.timestamp_formatted}
                      </div>
                      <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-zinc-900/90 text-zinc-200 text-[10px] font-medium">
                        {kf.scene_type}
                      </div>
                    </div>

                    <div className="p-2.5 text-xs space-y-1">
                      <p className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                        {kf.description}
                      </p>
                      {kf.correlated_transcript && (
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-1 italic">
                          "{kf.correlated_transcript}"
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: STUDY CONTENT */}
          {activeTab === 'learning' && (
            <div className="space-y-4">
              {learning.definitions && learning.definitions.length > 0 && (
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                    Key Definitions
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {learning.definitions.map((def, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 space-y-1">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">{def.term}</span>
                        <p className="text-zinc-600 dark:text-zinc-400">{def.definition}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {learning.possible_exam_questions && learning.possible_exam_questions.length > 0 && (
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-3">
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                    Exam &amp; Practice Questions
                  </h3>
                  <div className="space-y-2 text-xs">
                    {learning.possible_exam_questions.map((q, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/40 space-y-1">
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">Q{idx + 1}: {q.question}</p>
                        {q.answer && (
                          <p className="text-zinc-600 dark:text-zinc-400 text-[11px] pt-0.5">
                            <b>Model Answer:</b> {q.answer}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      )}

    </div>
  );
}
