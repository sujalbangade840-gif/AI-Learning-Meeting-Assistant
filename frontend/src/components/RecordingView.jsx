import React, { useState, useEffect, useRef } from 'react';
import { Square, Pause, Play, X, Mic, Monitor, Layers, Volume2, AlertCircle } from 'lucide-react';
import { audioRecorder } from '../services/audioRecorder';
import { screenRecorder } from '../services/screenRecorder';

export default function RecordingView({
  sessionType = 'lecture',
  recordingMode = 'audio',
  screenStream = null,
  options = {},
  onStop,
  onCancel
}) {
  const [seconds, setSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const animRef = useRef(null);

  const isScreen = recordingMode === 'screen' || recordingMode === 'screen_audio';

  // Attach live screen stream to video preview element
  useEffect(() => {
    if (isScreen && videoRef.current && screenStream) {
      videoRef.current.srcObject = screenStream;
    }
  }, [isScreen, screenStream]);

  // Timer interval
  useEffect(() => {
    let interval = null;
    if (!isPaused) {
      interval = setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPaused]);

  // Live audio waveform visualizer (Clean utilitarian styling)
  useEffect(() => {
    if (isScreen && !options.includeMic && !options.includeSystemAudio) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const renderWave = () => {
      const data = audioRecorder.getWaveformData();
      const width = canvas.width;
      const height = canvas.height;

      ctx.clearRect(0, 0, width, height);

      const barCount = 48;
      const step = Math.floor(data.length / barCount);
      const barWidth = 4;
      const gap = (width - (barCount * barWidth)) / (barCount - 1);

      for (let i = 0; i < barCount; i++) {
        const val = data[i * step] || 0;
        const norm = val / 255;
        const barHeight = Math.max(norm * height * 0.9, 4);
        const x = i * (barWidth + gap);
        const y = (height - barHeight) / 2;

        ctx.fillStyle = isPaused ? '#71717a' : '#18181b';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }

      animRef.current = requestAnimationFrame(renderWave);
    };

    renderWave();

    return () => {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
      }
    };
  }, [isPaused, isScreen, options]);

  const handlePauseToggle = () => {
    if (isPaused) {
      if (isScreen) {
        screenRecorder.resumeRecording();
      } else {
        audioRecorder.resumeRecording();
      }
      setIsPaused(false);
    } else {
      if (isScreen) {
        screenRecorder.pauseRecording();
      } else {
        audioRecorder.pauseRecording();
      }
      setIsPaused(true);
    }
  };

  const formatTimer = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      
      {/* Studio Card */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-2xs">
        
        {/* Top Header Bar */}
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className={`w-2.5 h-2.5 rounded-full ${isPaused ? 'bg-amber-500' : 'bg-rose-500 animate-record-blink'}`} />
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight">
              {isPaused ? 'Recording Paused' : 'Recording in Progress'}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 capitalize">
              {sessionType}
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
              {recordingMode === 'screen_audio' ? 'Screen + Dual Audio' : recordingMode === 'screen' ? 'Screen Capture' : 'Microphone'}
            </span>
          </div>
        </div>

        {/* Central Display: Screen Video or Clean Audio Waveform */}
        <div className="p-8 text-center space-y-6">
          
          {/* Main Stage */}
          {isScreen && screenStream ? (
            <div className="relative rounded-lg overflow-hidden border border-zinc-800 bg-black max-w-xl mx-auto aspect-video">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-contain"
              />
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-mono">
                Live Display Capture
              </div>
            </div>
          ) : (
            <div className="space-y-4 max-w-md mx-auto">
              <div className="h-16 flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  width={380}
                  height={64}
                  className="w-full h-full"
                />
              </div>
            </div>
          )}

          {/* Time Counter */}
          <div className="space-y-1">
            <div className="text-4xl sm:text-5xl font-mono font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {formatTimer(seconds)}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {isPaused ? 'Capture paused. Click resume to continue.' : 'Local audio PCM stream is being buffered.'}
            </p>
          </div>

          {/* Source Status Indicators */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
              <Mic className="w-3.5 h-3.5 text-zinc-500" />
              <span>Mic: {options.includeMic !== false ? 'Active' : 'Muted'}</span>
            </div>

            {isScreen && (
              <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                <Volume2 className="w-3.5 h-3.5 text-zinc-500" />
                <span>System Audio: {options.includeSystemAudio ? 'Mixed' : 'Off'}</span>
              </div>
            )}
          </div>

        </div>

        {/* Bottom Control Bar (Clear, Functional SaaS Controls) */}
        <div className="px-6 py-4 bg-zinc-50/60 dark:bg-zinc-900/60 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <button
            onClick={() => {
              if (confirm('Discard this recording and return to dashboard?')) {
                onCancel();
              }
            }}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Discard</span>
          </button>

          <div className="flex items-center space-x-3">
            <button
              onClick={handlePauseToggle}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-xs font-semibold transition-colors"
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{isPaused ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              onClick={onStop}
              className="flex items-center space-x-2 px-4 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold shadow-xs transition-colors"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop &amp; Synthesize Notes</span>
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
