import React, { useState, useEffect, useRef } from 'react';
import {
  Video,
  Upload,
  Link as LinkIcon,
  Sparkles,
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
  ExternalLink,
  ShieldCheck,
  Film,
  List,
  Layers,
  Cpu,
  Monitor
} from 'lucide-react';
import {
  uploadVideoForAnalysis,
  analyzeVideoLink,
  getVideoAnalysis,
  getFrameImageUrl,
  getVideoStreamUrl,
  getPDFDownloadUrl,
  generatePDF
} from '../services/api';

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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState('idle'); // idle, uploading, processing, completed, error
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  
  // Transcript search & copy
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const videoPlayerRef = useRef(null);
  const pollIntervalRef = useRef(null);

  // If initialSessionId provided, load it
  useEffect(() => {
    if (initialSessionId) {
      setSessionId(initialSessionId);
      loadExistingSession(initialSessionId);
    }
  }, [initialSessionId]);

  // Clean up object URL on unmount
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

  // Polling for processing state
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

  // Handle file selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
  };

  const processSelectedFile = (file) => {
    const validExtensions = ['mp4', 'mov', 'webm', 'mkv'];
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!validExtensions.includes(ext)) {
      setErrorMessage(`Unsupported format .${ext}. Please select an MP4, MOV, WEBM, or MKV file.`);
      return;
    }

    if (file.size > 500 * 1024 * 1024) {
      setErrorMessage('File size exceeds the 500 MB limit. Please select a smaller video.');
      return;
    }

    setErrorMessage(null);
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setFilePreviewUrl(objectUrl);

    // Read video duration and dimensions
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

  // Drag and drop handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  // Submit Video Upload
  const handleUploadSubmit = async () => {
    if (!selectedFile) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setStatus('processing');
    setProgress(5);
    setProgressMessage('Uploading video to local intelligence engine...');

    try {
      const res = await uploadVideoForAnalysis(selectedFile);
      setSessionId(res.session_id);
      if (onSessionCreated) onSessionCreated(res.session_id);
    } catch (err) {
      setStatus('error');
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Video Link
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
    setProgressMessage('Verifying URL and inspecting video streams...');

    try {
      const res = await analyzeVideoLink(cleanUrl);
      setSessionId(res.session_id);
      if (onSessionCreated) onSessionCreated(res.session_id);
    } catch (err) {
      setStatus('error');
      setErrorMessage(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Seek video player to specific timestamp
  const seekVideoTo = (seconds) => {
    if (videoPlayerRef.current) {
      videoPlayerRef.current.currentTime = seconds;
      videoPlayerRef.current.play().catch(() => {});
    }
  };

  // Copy text helper
  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Download PDF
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

  // Format seconds to mm:ss
  const formatTime = (secs) => {
    if (secs == null || isNaN(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Video Analysis Result Extraction
  const va = sessionData?.video_analysis || {};
  const overview = va.video_overview || {};
  const transcription = va.transcription || {};
  const summary = va.detailed_summary || {};
  const purpose = va.purpose_of_video || {};
  const creatorComm = va.creator_communication || {};
  const visualAnalysis = va.visual_analysis || {};
  const learning = va.learning_content || {};

  // Filtered transcript
  const transcriptSegments = transcription.segments || [];
  const filteredSegments = transcriptSegments.filter(seg =>
    !transcriptSearch ||
    seg.text.toLowerCase().includes(transcriptSearch.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* Top Header / Back Button */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center space-x-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Return to Home"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white shadow-md shadow-rose-500/20">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                AI Video Analyzer
              </h1>
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                Vision &amp; Speech Intelligence
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Multi-modal understanding: visual keyframes, speech recognition, purpose breakdown &amp; learning notes
            </p>
          </div>
        </div>

        {/* Action Buttons (when completed) */}
        {status === 'completed' && (
          <div className="flex items-center space-x-2">
            <button
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{isGeneratingPdf ? 'Generating PDF...' : 'Export PDF'}</span>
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
              className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-xs font-medium transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>New Video</span>
            </button>
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 1. INPUT FORM (Upload or Link) - Visible when idle or selecting */}
      {/* ------------------------------------------------------------- */}
      {status === 'idle' && (
        <div className="space-y-6">
          
          {/* Method Selection Tabs */}
          <div className="flex justify-center">
            <div className="inline-flex p-1.5 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/60 dark:border-slate-700/60 text-xs font-semibold shadow-inner">
              <button
                onClick={() => setInputMethod('upload')}
                className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl transition-all ${
                  inputMethod === 'upload'
                    ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>Method A: Upload Video File</span>
              </button>
              <button
                onClick={() => setInputMethod('link')}
                className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl transition-all ${
                  inputMethod === 'link'
                    ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LinkIcon className="w-4 h-4" />
                <span>Method B: Paste Video Link</span>
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{errorMessage}</p>
                <p className="text-[11px] opacity-80">
                  Tip: If an online video link cannot be accessed due to platform restrictions, download the video file and upload it directly.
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
                className={`relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer ${
                  dragActive
                    ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/20'
                    : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50/50 dark:bg-slate-900/40'
                }`}
                onClick={() => document.getElementById('video-file-input')?.click()}
              >
                <input
                  id="video-file-input"
                  type="file"
                  accept=".mp4,.mov,.webm,.mkv,video/mp4,video/webm,video/quicktime,video/x-matroska"
                  className="hidden"
                  onChange={handleFileChange}
                />
                
                <div className="flex flex-col items-center justify-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-inner">
                    <Video className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {selectedFile ? selectedFile.name : 'Drag & drop your video here, or browse files'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Supported formats: <b>MP4, MOV, WEBM, MKV</b> &bull; Maximum size: <b>500 MB</b>
                    </p>
                  </div>
                  {selectedFile && fileMetadata && (
                    <div className="inline-flex items-center space-x-3 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                      <span>Size: {fileMetadata.sizeMb} MB</span>
                      <span>&bull;</span>
                      <span>Duration: {formatTime(fileMetadata.duration)}</span>
                      <span>&bull;</span>
                      <span>Resolution: {fileMetadata.width}x{fileMetadata.height}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Video Preview & Submit Button */}
              {selectedFile && filePreviewUrl && (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Video Preview:
                    </span>
                    <button
                      onClick={() => {
                        setSelectedFile(null);
                        setFilePreviewUrl(null);
                        setFileMetadata(null);
                      }}
                      className="text-xs text-rose-600 hover:text-rose-700 font-medium"
                    >
                      Remove File
                    </button>
                  </div>
                  <video
                    src={filePreviewUrl}
                    controls
                    className="w-full max-h-72 rounded-xl bg-black object-contain"
                  />
                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={handleUploadSubmit}
                      disabled={isSubmitting}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-semibold text-xs shadow-md shadow-rose-500/20 flex items-center justify-center space-x-2 transition-all"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Start AI Video Analysis</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Method B: Paste Video Link */}
          {inputMethod === 'link' && (
            <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Analyze Video from Public URL
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste a publicly accessible video link from YouTube, lectures, seminars, or direct video streams.
                </p>
              </div>

              <form onSubmit={handleLinkSubmit} className="space-y-4">
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <LinkIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="Paste your video URL here (e.g. https://www.youtube.com/watch?v=...)"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs space-y-1">
                  <div className="flex items-center space-x-1.5 font-semibold">
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    <span>Security &amp; Access Compliance</span>
                  </div>
                  <p className="text-[11px] opacity-90">
                    Our backend strictly enforces SSRF protection and will not bypass DRM, passwords, or private permissions. If a video is gated or blocked, please upload the video file directly above.
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting || !videoUrl.trim()}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white font-semibold text-xs shadow-md shadow-rose-500/20 flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze Video Link</span>
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. PROCESSING STATE (Progress Bar & Telemetry) */}
      {/* ------------------------------------------------------------- */}
      {status === 'processing' && (
        <div className="p-8 sm:p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-lg shadow-rose-500/10">
            <Sparkles className="w-8 h-8 animate-spin" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              AI Video Understanding in Progress
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {progressMessage || 'Inspecting video frames and speech tracks...'}
            </p>
          </div>

          {/* Progress Bar */}
          <div className="max-w-md mx-auto space-y-1.5">
            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-500 rounded-full"
                style={{ width: `${Math.max(progress, 5)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>{progress}% complete</span>
              <span>100% Local GPU Accelerated</span>
            </div>
          </div>

          {/* Pipeline Stage Indicators */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto pt-4 text-left">
            <div className={`p-3 rounded-xl border text-xs ${
              progress >= 15 ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500'
            }`}>
              <p className="font-semibold flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>1. Acquisition</span>
              </p>
              <p className="text-[10px] opacity-75 mt-0.5">Media probe &amp; decode</p>
            </div>

            <div className={`p-3 rounded-xl border text-xs ${
              progress >= 40 ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500'
            }`}>
              <p className="font-semibold flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>2. Speech ASR</span>
              </p>
              <p className="text-[10px] opacity-75 mt-0.5">Whisper CUDA float16</p>
            </div>

            <div className={`p-3 rounded-xl border text-xs ${
              progress >= 65 ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500'
            }`}>
              <p className="font-semibold flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>3. Vision Probe</span>
              </p>
              <p className="text-[10px] opacity-75 mt-0.5">OpenCV keyframes</p>
            </div>

            <div className={`p-3 rounded-xl border text-xs ${
              progress >= 90 ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500'
            }`}>
              <p className="font-semibold flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>4. AI Synthesis</span>
              </p>
              <p className="text-[10px] opacity-75 mt-0.5">Ollama Qwen 2.5</p>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. ERROR STATE */}
      {/* ------------------------------------------------------------- */}
      {status === 'error' && (
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-600 flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Analysis Failed</h3>
            <p className="text-xs text-rose-600 dark:text-rose-400 max-w-md mx-auto">
              {errorMessage || 'An error occurred during video analysis.'}
            </p>
          </div>
          <div className="flex justify-center space-x-3 pt-2">
            <button
              onClick={() => {
                setStatus('idle');
                setErrorMessage(null);
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              Try Again
            </button>
            {onBack && (
              <button
                onClick={onBack}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium"
              >
                Go Home
              </button>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 4. COMPLETED ANALYSIS RESULTS VIEW */}
      {/* ------------------------------------------------------------- */}
      {status === 'completed' && (
        <div className="space-y-6">

          {/* Interactive Video Player & Header Bar */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              
              {/* Left: Video Player */}
              <div className="lg:col-span-5">
                <video
                  ref={videoPlayerRef}
                  src={sessionId ? getVideoStreamUrl(sessionId) : (filePreviewUrl || '')}
                  controls
                  className="w-full aspect-video rounded-xl bg-black object-contain shadow-inner"
                />
              </div>

              {/* Right: Video Overview Card */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    {overview.category || 'General Video'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    Language: {overview.language?.toUpperCase() || 'EN'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Duration: {overview.duration_formatted || formatTime(sessionData?.duration)}
                  </span>
                </div>

                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
                  {overview.title || sessionData?.title || 'Video Analysis Session'}
                </h2>

                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3">
                  {overview.short_overview || summary.short_summary || 'Multi-dimensional AI analysis completed.'}
                </p>

                {/* Telemetry pill */}
                {va.telemetry && (
                  <div className="flex items-center space-x-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <Cpu className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Processed in <b>{((va.telemetry.total_ms || 0) / 1000).toFixed(1)}s</b></span>
                    <span>&bull;</span>
                    <span>Whisper: {((va.telemetry.asr_ms || 0) / 1000).toFixed(1)}s</span>
                    <span>&bull;</span>
                    <span>Vision: {((va.telemetry.vision_ms || 0) / 1000).toFixed(1)}s</span>
                    <span>&bull;</span>
                    <span>Ollama: {((va.telemetry.llm_ms || 0) / 1000).toFixed(1)}s</span>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Navigation Tabs (6 Sections) */}
          <div className="flex overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-slate-800 gap-1 pb-1">
            {[
              { id: 'overview', label: 'Overview', icon: BookOpen },
              { id: 'transcript', label: 'Transcript', icon: FileText, count: transcriptSegments.length },
              { id: 'summary', label: 'Detailed Summary', icon: List },
              { id: 'purpose', label: 'Purpose & Communication', icon: Layers },
              { id: 'visual', label: 'Visual Keyframes', icon: Eye, count: visualAnalysis.keyframes?.length },
              { id: 'learning', label: 'Learning Content', icon: HelpCircle }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-1.5 px-4 py-2.5 rounded-xl font-medium text-xs whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.count != null && (
                    <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* --------------------------------------------------------- */}
          {/* TAB 1: OVERVIEW */}
          {/* --------------------------------------------------------- */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              <div className="md:col-span-2 space-y-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-rose-500" />
                    <span>Executive Overview</span>
                  </h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {overview.short_overview || summary.short_summary || 'No overview generated.'}
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>Key Takeaways</span>
                  </h3>
                  <ul className="space-y-2">
                    {(summary.key_takeaways || []).map((point, idx) => (
                      <li key={idx} className="flex items-start space-x-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Sidebar Details */}
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                  <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                    Video Metadata
                  </h4>
                  <div className="space-y-2 text-slate-600 dark:text-slate-400">
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                      <span>Category</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{overview.category || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                      <span>Primary Language</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{overview.language || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                      <span>Duration</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{overview.duration_formatted || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                      <span>Keyframes Extracted</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{visualAnalysis.keyframe_count || 0}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>Speech Segments</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{transcriptSegments.length}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-tr from-rose-50 to-amber-50 dark:from-rose-950/30 dark:to-amber-950/30 border border-rose-200 dark:border-rose-900/50 space-y-2 text-xs">
                  <p className="font-semibold text-rose-900 dark:text-rose-200">
                    Ready to Study or Share?
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Export comprehensive notes with timestamped transcript and visual summaries as a PDF document.
                  </p>
                  <button
                    onClick={handleDownloadPdf}
                    disabled={isGeneratingPdf}
                    className="w-full mt-2 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-sm transition-colors flex items-center justify-center space-x-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PDF Notes</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* --------------------------------------------------------- */}
          {/* TAB 2: COMPLETE TRANSCRIPTION */}
          {/* --------------------------------------------------------- */}
          {activeTab === 'transcript' && (
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
              
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={transcriptSearch}
                    onChange={(e) => setTranscriptSearch(e.target.value)}
                    placeholder="Search in transcript..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => copyToClipboard(transcription.full_transcript || '', 'full_transcript')}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-xs font-medium"
                  >
                    {copiedKey === 'full_transcript' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'full_transcript' ? 'Copied' : 'Copy All'}</span>
                  </button>
                </div>
              </div>

              {/* Timestamped Segments */}
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2">
                {filteredSegments.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No matching speech segments found.</p>
                ) : (
                  filteredSegments.map((seg, idx) => (
                    <div
                      key={idx}
                      onClick={() => seekVideoTo(seg.start)}
                      className="p-3 rounded-xl hover:bg-rose-50/50 dark:hover:bg-rose-950/20 border border-transparent hover:border-rose-200 dark:hover:border-rose-900/40 cursor-pointer transition-all flex items-start space-x-3 group"
                    >
                      <button
                        className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 group-hover:bg-rose-100 dark:group-hover:bg-rose-900/60 text-slate-600 dark:text-slate-300 group-hover:text-rose-600 dark:group-hover:text-rose-300 text-[11px] font-mono font-medium flex-shrink-0"
                      >
                        {formatTime(seg.start)}
                      </button>
                      <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed flex-1">
                        {seg.text}
                      </p>
                    </div>
                  ))
                )}
              </div>

            </div>
          )}

          {/* --------------------------------------------------------- */}
          {/* TAB 3: DETAILED SUMMARY */}
          {/* --------------------------------------------------------- */}
          {activeTab === 'summary' && (
            <div className="space-y-6">
              
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-rose-500" />
                  <span>Comprehensive Summary</span>
                </h3>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {summary.detailed_summary || summary.short_summary || 'No summary available.'}
                </p>
              </div>

              {/* Topic-Wise Breakdown */}
              {summary.topic_wise_summary && summary.topic_wise_summary.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Topic-by-Topic Breakdown
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {summary.topic_wise_summary.map((t, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2"
                      >
                        <h4 className="text-xs font-bold text-rose-600 dark:text-rose-400">
                          {t.topic}
                        </h4>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          {t.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Important Points */}
              {summary.important_points && summary.important_points.length > 0 && (
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Important Points Highlighted
                  </h3>
                  <ul className="space-y-2">
                    {summary.important_points.map((pt, idx) => (
                      <li key={idx} className="flex items-start space-x-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            </div>
          )}

          {/* --------------------------------------------------------- */}
          {/* TAB 4: PURPOSE & CREATOR COMMUNICATION */}
          {/* --------------------------------------------------------- */}
          {activeTab === 'purpose' && (
            <div className="space-y-6">
              
              {/* Section 1: Purpose of Video */}
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                  <Layers className="w-4 h-4 text-rose-500" />
                  <span>Purpose of the Video</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <span className="font-semibold text-rose-600 dark:text-rose-400">Why It Was Created:</span>
                    <p className="text-slate-700 dark:text-slate-300">{purpose.why_created || 'Not specified'}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <span className="font-semibold text-rose-600 dark:text-rose-400">Main Objective:</span>
                    <p className="text-slate-700 dark:text-slate-300">{purpose.main_objective || 'Not specified'}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <span className="font-semibold text-rose-600 dark:text-rose-400">Core Problem Solved:</span>
                    <p className="text-slate-700 dark:text-slate-300">{purpose.problem_addressed || 'Not specified'}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <span className="font-semibold text-rose-600 dark:text-rose-400">Intended Audience:</span>
                    <p className="text-slate-700 dark:text-slate-300">{purpose.intended_audience || 'General'}</p>
                  </div>
                </div>
              </div>

              {/* Section 2: Creator Communication & Evidence-Grounded Separation */}
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Creator Communication &amp; Intent
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Central message: <b className="text-slate-800 dark:text-slate-200">{creatorComm.central_message || 'N/A'}</b>
                  </p>
                </div>

                {/* Explicit vs Inferred Comparison Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  {/* Card 1: Explicitly Stated Messages */}
                  <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 space-y-3">
                    <div className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <h4 className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                        Explicitly Stated by Creator
                      </h4>
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Verifiable statements and claims made directly in speech or presentation slides:
                    </p>
                    <ul className="space-y-2">
                      {(creatorComm.explicitly_stated_messages || []).map((msg, idx) => (
                        <li key={idx} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900 text-xs text-slate-800 dark:text-slate-200 space-y-1">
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

                  {/* Card 2: AI-Inferred Messages */}
                  <div className="p-4 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800 space-y-3">
                    <div className="flex items-center space-x-2">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      <h4 className="text-xs font-bold text-purple-900 dark:text-purple-200">
                        AI-Inferred Messages &amp; Subtext
                      </h4>
                    </div>
                    <p className="text-[11px] text-purple-700 dark:text-purple-400">
                      Analytical synthesis of underlying motives, tone, and strategic intent:
                    </p>
                    <ul className="space-y-2">
                      {(creatorComm.ai_inferred_messages || []).map((msg, idx) => (
                        <li key={idx} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-purple-100 dark:border-purple-900 text-xs text-slate-800 dark:text-slate-200 space-y-1">
                          <p>{msg.message}</p>
                          {msg.reasoning && (
                            <p className="text-[10px] text-purple-600 dark:text-purple-400 italic">
                              Reasoning: {msg.reasoning}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Desired Understanding:</span>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5">{creatorComm.desired_understanding || 'N/A'}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Expected Action:</span>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5">{creatorComm.expected_action || 'N/A'}</p>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* --------------------------------------------------------- */}
          {/* TAB 5: VISUAL KEYFRAMES & SCENE CHANGES */}
          {/* --------------------------------------------------------- */}
          {activeTab === 'visual' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Visual Video Keyframes &amp; Scene Timeline
                  </h3>
                  <p className="text-xs text-slate-500">
                    Sampled at key transitions and scene changes. Click any frame to seek the video to that timestamp.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                  {visualAnalysis.keyframes?.length || 0} Keyframes
                </span>
              </div>

              {/* Keyframes Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(visualAnalysis.keyframes || []).map((kf, idx) => (
                  <div
                    key={idx}
                    onClick={() => seekVideoTo(kf.timestamp_seconds)}
                    className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden hover:shadow-md hover:border-rose-300 dark:hover:border-rose-800 transition-all cursor-pointer"
                  >
                    <div className="relative aspect-video bg-black overflow-hidden">
                      <img
                        src={getFrameImageUrl(sessionId, kf.filename)}
                        alt={`Scene at ${kf.timestamp_formatted}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-white font-mono text-[10px] font-semibold">
                        {kf.timestamp_formatted}
                      </div>
                      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-rose-600/90 text-white text-[10px] font-semibold">
                        {kf.scene_type}
                      </div>
                    </div>

                    <div className="p-3.5 space-y-1.5 text-xs">
                      <p className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">
                        {kf.description}
                      </p>
                      {kf.correlated_transcript && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 italic">
                          "{kf.correlated_transcript}"
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* --------------------------------------------------------- */}
          {/* TAB 6: LEARNING CONTENT */}
          {/* --------------------------------------------------------- */}
          {activeTab === 'learning' && (
            <div className="space-y-6">
              
              {/* Definitions */}
              {learning.definitions && learning.definitions.length > 0 && (
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                    <BookOpen className="w-4 h-4 text-rose-500" />
                    <span>Key Definitions</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {learning.definitions.map((def, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1 text-xs">
                        <span className="font-bold text-rose-600 dark:text-rose-400">{def.term}</span>
                        <p className="text-slate-700 dark:text-slate-300">{def.definition}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Core Concepts */}
              {learning.concepts && learning.concepts.length > 0 && (
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Core Concepts</span>
                  </h3>
                  <div className="space-y-2">
                    {learning.concepts.map((c, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1 text-xs">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{c.concept}</span>
                        <p className="text-slate-600 dark:text-slate-400">{c.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Exam & Practice Questions */}
              {learning.possible_exam_questions && learning.possible_exam_questions.length > 0 && (
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                    <HelpCircle className="w-4 h-4 text-blue-500" />
                    <span>Practice &amp; Exam Questions</span>
                  </h3>
                  <div className="space-y-2">
                    {learning.possible_exam_questions.map((q, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-blue-50/40 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 space-y-1 text-xs">
                        <p className="font-semibold text-blue-900 dark:text-blue-200">
                          Q{idx + 1}: {q.question}
                        </p>
                        {q.answer && (
                          <p className="text-slate-700 dark:text-slate-300 text-[11px] pt-1">
                            <b>Model Answer:</b> {q.answer}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Revision Notes */}
              {learning.revision_notes && learning.revision_notes.length > 0 && (
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>Revision Cheat Sheet</span>
                  </h3>
                  <ul className="space-y-2">
                    {learning.revision_notes.map((note, idx) => (
                      <li key={idx} className="flex items-start space-x-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            </div>
          )}

        </div>
      )}

    </div>
  );
}
