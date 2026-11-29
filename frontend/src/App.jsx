import React, { useState, useEffect, useRef } from 'react';
import Navbar from './components/Navbar';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import HomeView from './components/HomeView';
import RecordingView from './components/RecordingView';
import ProcessingView from './components/ProcessingView';
import NotesPreview from './components/NotesPreview';
import SettingsModal from './components/SettingsModal';
import VideoAnalyzerView from './components/VideoAnalyzerView';
import { audioRecorder } from './services/audioRecorder';
import { screenRecorder } from './services/screenRecorder';
import {
  fetchHealth,
  listSessions,
  getSession,
  createSession,
  uploadAudio,
  uploadAudioChunk,
  startAIProcessing,
  translateNotes,
  generatePDF,
  getPDFDownloadUrl,
  deleteSession
} from './services/api';

export default function App() {
  const [view, setView] = useState('home'); // 'home' | 'recording' | 'processing' | 'preview'
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [sessionType, setSessionType] = useState('lecture');
  const [recordingMode, setRecordingMode] = useState('audio'); // 'audio' | 'screen' | 'screen_audio'
  const [recordingOptions, setRecordingOptions] = useState({});
  const [screenStream, setScreenStream] = useState(null);
  const [videoSessionId, setVideoSessionId] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  // Status & processing
  const [processingProgress, setProcessingProgress] = useState(10);
  const [processingMessage, setProcessingMessage] = useState('Uploading audio...');
  const [processingError, setProcessingError] = useState(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  // App UI
  const [isDark, setIsDark] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  const pollIntervalRef = useRef(null);

  // Initialize theme & health
  useEffect(() => {
    const savedTheme = localStorage.getItem('omniscribe_theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setIsDark(true);
      document.documentElement.classList.add('dark');
    } else {
      setIsDark(false);
      document.documentElement.classList.remove('dark');
    }

    checkHealth();
    loadSessionsList();

    const healthInterval = setInterval(checkHealth, 15000);
    return () => clearInterval(healthInterval);
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('omniscribe_theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('omniscribe_theme', 'light');
      }
      return next;
    });
  };

  async function checkHealth() {
    try {
      const data = await fetchHealth();
      setIsConnected(data.status === 'healthy');
    } catch {
      setIsConnected(false);
    }
  }

  async function loadSessionsList() {
    setLoadingSessions(true);
    try {
      const data = await listSessions();
      setSessions(data.sessions || []);
    } catch (err) {
      console.warn('Failed to load sessions:', err);
    } finally {
      setLoadingSessions(false);
    }
  }

  // Polling for AI Processing Progress
  useEffect(() => {
    if (view === 'processing' && activeSessionId) {
      pollIntervalRef.current = setInterval(async () => {
        try {
          const sess = await getSession(activeSessionId);
          setActiveSession(sess);
          if (sess.progress !== undefined) {
            setProcessingProgress(sess.progress);
          }
          if (sess.progress_message) {
            setProcessingMessage(sess.progress_message);
          }

          if (sess.status === 'completed') {
            clearInterval(pollIntervalRef.current);
            setView('preview');
            loadSessionsList();
          } else if (sess.status === 'error') {
            clearInterval(pollIntervalRef.current);
            setProcessingError(sess.error_message || 'Processing failed');
          }
        } catch (e) {
          console.warn('Polling error', e);
        }
      }, 1500);
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [view, activeSessionId]);

  // Start Recording Handler (Audio or Screen)
  const handleStartRecording = async (type, mode = 'audio', options = {}) => {
    try {
      setSessionType(type);
      setRecordingMode(mode);
      setRecordingOptions(options);

      const isScreen = mode === 'screen' || mode === 'screen_audio';
      const titlePrefix = isScreen ? 'Screen Recording' : (type.charAt(0).toUpperCase() + type.slice(1));
      
      let streamToPreview = null;

      if (isScreen) {
        // Start screen capture first so if user cancels, no session is created
        const screenRes = await screenRecorder.startScreenRecording({
          sessionId: 'pending',
          includeMic: options.includeMic,
          includeSystemAudio: options.includeSystemAudio,
          onStopSharingCallback: () => {
            handleStopRecording();
          }
        });

        if (screenRes.cancelled) {
          return;
        }

        streamToPreview = screenRes.stream;
        setScreenStream(streamToPreview);
      }

      const newSession = await createSession(
        `${titlePrefix} - ${new Date().toLocaleDateString()}`,
        type,
        mode
      );

      setActiveSessionId(newSession.id);
      setActiveSession(newSession);

      if (isScreen) {
        // Wire up chunk streaming for screen recorder
        screenRecorder.onChunkRecorded = (chunkIndex, chunkBlob) => {
          uploadAudioChunk(newSession.id, chunkIndex, chunkBlob).catch((err) => {
            console.warn('Screen chunk upload error (retained in buffer):', err);
          });
        };
      } else {
        // Start client microphone audio recording
        await audioRecorder.startRecording(newSession.id, (chunkIndex, chunkBlob) => {
          uploadAudioChunk(newSession.id, chunkIndex, chunkBlob).catch((err) => {
            console.warn('Audio chunk upload error (retained in buffer):', err);
          });
        });
      }

      setView('recording');
    } catch (err) {
      alert('Could not start recording: ' + err.message);
    }
  };

  // Stop Recording Handler
  const handleStopRecording = async () => {
    setView('processing');
    setProcessingProgress(15);
    setProcessingMessage('Finalizing media stream and saving recording safely...');
    setProcessingError(null);

    const isScreen = recordingMode === 'screen' || recordingMode === 'screen_audio';

    try {
      let finalBlob = null;
      let duration = 0;

      if (isScreen) {
        const res = await screenRecorder.stopRecording();
        finalBlob = res.blob;
        duration = res.duration;
      } else {
        const res = await audioRecorder.stopRecording();
        finalBlob = res.blob;
        duration = res.duration;
      }

      setScreenStream(null);

      if (!finalBlob || finalBlob.size === 0) {
        throw new Error('Recorded media stream was empty. Please verify microphone/screen access.');
      }

      setProcessingProgress(35);
      setProcessingMessage(isScreen ? 'Uploading screen video & extracting audio...' : 'Uploading audio to AI engine...');
      await uploadAudio(activeSessionId, finalBlob, duration);

      setProcessingProgress(50);
      setProcessingMessage('AI is analyzing discussion (Multilingual Speech & Meeting Intelligence)...');
      await startAIProcessing(activeSessionId);
    } catch (err) {
      setProcessingError(err.message);
    }
  };

  // Cancel Recording Handler
  const handleCancelRecording = async () => {
    if (recordingMode === 'screen' || recordingMode === 'screen_audio') {
      await screenRecorder.stopRecording();
    } else {
      await audioRecorder.stopRecording();
    }
    setScreenStream(null);
    if (activeSessionId) {
      await deleteSession(activeSessionId).catch(() => {});
    }
    setActiveSessionId(null);
    setActiveSession(null);
    setView('home');
  };

  // Open Saved Session
  const handleOpenSession = async (sessionId) => {
    try {
      const sess = await getSession(sessionId);
      setActiveSessionId(sessionId);
      setActiveSession(sess);

      if (sess.analysis_type === 'video' || sess.recording_mode === 'video') {
        setVideoSessionId(sessionId);
        setView('video_analyzer');
        return;
      }

      if (sess.status === 'completed' && sess.notes) {
        setView('preview');
      } else if (sess.status === 'processing') {
        setView('processing');
      } else {
        setView('preview');
      }
    } catch (err) {
      alert('Failed to open session: ' + err.message);
    }
  };

  // Delete Session
  const handleDeleteSession = async (sessionId) => {
    try {
      await deleteSession(sessionId);
      await loadSessionsList();
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setActiveSession(null);
        setView('home');
      }
    } catch (err) {
      alert('Failed to delete session: ' + err.message);
    }
  };

  // Generate PDF
  const handleGeneratePDF = async () => {
    if (!activeSessionId) return;
    setIsGeneratingPDF(true);
    try {
      await generatePDF(activeSessionId);
      // Reload session to get pdf_path
      const updated = await getSession(activeSessionId);
      setActiveSession(updated);
      await loadSessionsList();

      // Trigger automatic download
      const downloadUrl = getPDFDownloadUrl(activeSessionId);
      window.open(downloadUrl, '_blank');
    } catch (err) {
      alert('Failed to generate PDF: ' + err.message);
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  // Translate / Switch Language
  const handleTranslateLanguage = async (targetLang) => {
    if (!activeSessionId) return;
    setIsTranslating(true);
    try {
      const res = await translateNotes(activeSessionId, targetLang);
      const updated = await getSession(activeSessionId);
      setActiveSession(updated);
    } catch (err) {
      alert('Translation failed: ' + err.message);
    } finally {
      setIsTranslating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      
      {/* PWA Mobile & Desktop Install Prompt */}
      <PWAInstallPrompt isDark={isDark} />

      {/* Top Navbar */}
      <Navbar
        onOpenSettings={() => setIsSettingsOpen(true)}
        isDark={isDark}
        toggleTheme={toggleTheme}
        isConnected={isConnected}
        currentView={view}
        onSelectView={(targetView) => {
          if (targetView === 'video_analyzer') {
            setVideoSessionId(null);
          }
          setView(targetView);
        }}
      />

      {/* Disconnection / Vercel Backend Notice */}
      {!isConnected && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 px-4 py-2 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse flex-shrink-0"></span>
            <span>
              <b>AI Backend Disconnected:</b> Running on Vercel or remote device? Enter your backend server URL in settings.
            </span>
          </div>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold text-xs transition-colors ml-auto"
          >
            Configure Backend
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            onStartRecording={handleStartRecording}
            sessions={sessions}
            onOpenSession={handleOpenSession}
            onDeleteSession={handleDeleteSession}
            loadingSessions={loadingSessions}
            onOpenVideoAnalyzer={() => {
              setVideoSessionId(null);
              setView('video_analyzer');
            }}
          />
        )}

        {view === 'video_analyzer' && (
          <VideoAnalyzerView
            initialSessionId={videoSessionId}
            onBack={() => {
              setView('home');
              loadSessionsList();
            }}
            onSessionCreated={(newId) => {
              setVideoSessionId(newId);
              loadSessionsList();
            }}
          />
        )}

        {view === 'recording' && (
          <RecordingView
            sessionType={sessionType}
            recordingMode={recordingMode}
            screenStream={screenStream}
            options={recordingOptions}
            onStop={handleStopRecording}
            onCancel={handleCancelRecording}
          />
        )}

        {view === 'processing' && (
          <ProcessingView
            progress={processingProgress}
            message={processingMessage}
            error={processingError}
            onRetry={handleStopRecording}
            onGoHome={() => {
              setView('home');
              loadSessionsList();
            }}
          />
        )}

        {view === 'preview' && activeSession && (
          <NotesPreview
            session={activeSession}
            onBack={() => {
              setView('home');
              loadSessionsList();
            }}
            onGeneratePDF={handleGeneratePDF}
            onTranslateLanguage={handleTranslateLanguage}
            isGeneratingPDF={isGeneratingPDF}
            isTranslating={isTranslating}
          />
        )}
      </main>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

    </div>
  );
}
