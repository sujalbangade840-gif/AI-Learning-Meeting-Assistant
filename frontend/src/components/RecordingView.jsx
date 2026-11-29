import React, { useState, useEffect, useRef } from 'react';
import { Square, Pause, Play, X, ShieldCheck, Activity, AlertCircle, Monitor, Mic, Volume2 } from 'lucide-react';
import { audioRecorder } from '../services/audioRecorder';
import { screenRecorder } from '../services/screenRecorder';

export default function RecordingView({
  sessionType,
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

  // Live waveform visualizer on HTML5 canvas (for audio mode)
  useEffect(() => {
    if (isScreen) return; // Skip audio visualizer in pure screen mode if preferred
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const renderWave = () => {
      const data = audioRecorder.getWaveformData();
      const width = canvas.width;
      const height = canvas.height;

      ctx.clearRect(0, 0, width, height);

      const barWidth = (width / data.length) * 2.2;
      let x = 0;

      for (let i = 0; i < data.length; i++) {
        const barHeight = (data[i] / 255) * (height * 0.85);

        const grad = ctx.createLinearGradient(0, height, 0, 0);
        grad.addColorStop(0, '#2563eb');
        grad.addColorStop(1, '#8b5cf6');

        ctx.fillStyle = isPaused ? '#94a3b8' : grad;
        ctx.beginPath();
        ctx.roundRect(x, (height - barHeight) / 2, barWidth - 2, Math.max(barHeight, 4), 3);
        ctx.fill();

        x += barWidth;
        if (x > width) break;
      }

      animRef.current = requestAnimationFrame(renderWave);
    };

    renderWave();

    return () => {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
      }
    };
  }, [isPaused, isScreen]);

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

  const formatTime = (totalSeconds) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 flex flex-col items-center justify-center min-h-[75vh] space-y-6 animate-in fade-in zoom-in-95 duration-200">

      {/* Recording Header & Badges */}
      <div className="flex flex-col items-center space-y-2.5 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold">
            <span className={`w-2.5 h-2.5 rounded-full bg-rose-600 ${isPaused ? '' : 'animate-ping'}`} />
            <span>{isPaused ? 'Recording Paused' : isScreen ? 'Screen Recording Live' : 'Listening & Recording'}</span>
          </div>

          {isScreen && (
            <span className="flex items-center space-x-1 text-xs px-2.5 py-1 rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 font-semibold border border-purple-200 dark:border-purple-800">
              <Monitor className="w-3.5 h-3.5" />
              <span>Screen Stream</span>
            </span>
          )}

          {options.includeMic && (
            <span className="flex items-center space-x-1 text-xs px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800">
              <Mic className="w-3.5 h-3.5" />
              <span>Mic: ON</span>
            </span>
          )}

          {options.includeSystemAudio && (
            <span className="flex items-center space-x-1 text-xs px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-semibold border border-blue-200 dark:border-blue-800">
              <Volume2 className="w-3.5 h-3.5" />
              <span>System Audio: ON</span>
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
          Session Type: <span className="font-semibold text-slate-700 dark:text-slate-200">{sessionType}</span> &bull; Multilingual Auto-Detection Active
        </p>
      </div>

      {/* Giant Timer Display */}
      <div className="font-mono text-5xl sm:text-6xl font-black tracking-tight text-slate-900 dark:text-white select-none">
        {formatTime(seconds)}
      </div>

      {/* Live Screen Video Preview (When in Screen Mode) */}
      {isScreen ? (
        <div className="w-full max-w-xl bg-black rounded-3xl overflow-hidden border-2 border-slate-700/80 shadow-2xl relative aspect-video flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-contain"
          />
          <div className="absolute top-3 left-3 px-2 py-1 rounded-lg bg-black/70 backdrop-blur-xs text-[10px] text-white font-mono flex items-center space-x-1.5 border border-white/10">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
            <span>LIVE CAPTURE</span>
          </div>
        </div>
      ) : (
        /* Live Audio Visualizer Canvas */
        <div className="w-full max-w-md h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-3 shadow-inner flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            width={360}
            height={80}
            className="w-full h-full"
          />
        </div>
      )}

      {/* Status Notice */}
      <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400">
        <Activity className="w-4 h-4 text-emerald-500" />
        <span>Audio stream is backed up every 3 seconds to prevent data loss</span>
      </div>

      {/* Action Controls */}
      <div className="flex items-center space-x-5 pt-2">
        {/* Cancel Button */}
        <button
          onClick={onCancel}
          className="p-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-rose-600 transition-colors"
          title="Cancel Recording"
        >
          <X className="w-5 h-5" />
        </button>

        {/* STOP RECORDING (Primary Action) */}
        <button
          onClick={onStop}
          className="flex items-center space-x-2.5 px-8 py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-sm shadow-xl shadow-rose-600/30 transition-all cursor-pointer"
        >
          <Square className="w-5 h-5 fill-current" />
          <span>STOP &amp; GENERATE NOTES</span>
        </button>

        {/* Pause / Resume Button */}
        <button
          onClick={handlePauseToggle}
          className="p-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={isPaused ? 'Resume Recording' : 'Pause Recording'}
        >
          {isPaused ? <Play className="w-5 h-5 fill-current text-emerald-500" /> : <Pause className="w-5 h-5" />}
        </button>
      </div>

    </div>
  );
}
