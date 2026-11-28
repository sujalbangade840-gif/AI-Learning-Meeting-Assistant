import React, { useState, useEffect, useRef } from 'react';
import { Square, Pause, Play, X, ShieldCheck, Activity, AlertCircle } from 'lucide-react';
import { audioRecorder } from '../services/audioRecorder';

export default function RecordingView({
  sessionType,
  onStop,
  onCancel
}) {
  const [seconds, setSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const canvasRef = useRef(null);
  const animRef = useRef(null);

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

  // Live waveform visualizer on HTML5 canvas
  useEffect(() => {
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

        // Gradient from brand blue to purple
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
  }, [isPaused]);

  const handlePauseToggle = () => {
    if (isPaused) {
      audioRecorder.resumeRecording();
      setIsPaused(false);
    } else {
      audioRecorder.pauseRecording();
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
    <div className="max-w-xl mx-auto px-4 py-12 flex flex-col items-center justify-center min-h-[75vh] space-y-8 animate-in fade-in zoom-in-95 duration-200">

      {/* Recording Header & Badge */}
      <div className="flex flex-col items-center space-y-2">
        <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold">
          <span className={`w-2.5 h-2.5 rounded-full bg-rose-600 ${isPaused ? '' : 'animate-ping'}`} />
          <span>{isPaused ? 'Recording Paused' : 'Listening & Recording'}</span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
          Mode: {sessionType} &bull; Multilingual Auto-Detection Active
        </p>
      </div>

      {/* Giant Timer Display */}
      <div className="font-mono text-5xl sm:text-6xl font-black tracking-tight text-slate-900 dark:text-white select-none">
        {formatTime(seconds)}
      </div>

      {/* Live Audio Visualizer Canvas */}
      <div className="w-full max-w-md h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-3 shadow-inner flex items-center justify-center overflow-hidden">
        <canvas
          ref={canvasRef}
          width={360}
          height={80}
          className="w-full h-full"
        />
      </div>

      {/* Data Safety & Integrity Pill */}
      <div className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
        <ShieldCheck className="w-4 h-4 text-emerald-500" />
        <span>IndexedDB Safe Buffering &bull; No audio lost if disconnected</span>
      </div>

      {/* Control Actions: Pause, STOP, Cancel */}
      <div className="flex items-center justify-center space-x-6 pt-4">

        {/* Cancel Button */}
        <button
          onClick={() => {
            if (confirm('Cancel recording and discard audio?')) {
              onCancel();
            }
          }}
          className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-all hover:scale-105 active:scale-95"
          title="Discard Recording"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Big Stop Button (Primary) */}
        <button
          onClick={onStop}
          className="group flex items-center justify-center space-x-2 px-8 py-4 rounded-3xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-sm sm:text-base shadow-xl shadow-rose-600/30 ring-4 ring-rose-500/20 transition-all"
        >
          <Square className="w-5 h-5 fill-current" />
          <span>STOP &amp; GENERATE NOTES</span>
        </button>

        {/* Pause / Resume Button */}
        <button
          onClick={handlePauseToggle}
          className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all hover:scale-105 active:scale-95"
          title={isPaused ? "Resume Recording" : "Pause Recording"}
        >
          {isPaused ? <Play className="w-5 h-5 fill-current text-emerald-500" /> : <Pause className="w-5 h-5" />}
        </button>

      </div>

    </div>
  );
}
