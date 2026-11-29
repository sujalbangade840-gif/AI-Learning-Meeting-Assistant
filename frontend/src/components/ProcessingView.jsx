import React from 'react';
import { Loader2, CheckCircle2, AlertCircle, ArrowLeft, Cpu } from 'lucide-react';

export default function ProcessingView({ 
  progress = 10, 
  message = 'Processing recording...', 
  error = null, 
  onRetry,
  onGoHome 
}) {
  const steps = [
    { title: 'Audio Decoded to 16kHz Float32 PCM (imageio-ffmpeg)', threshold: 25 },
    { title: 'GPU Multilingual Transcription on RTX 3060 CUDA (Faster-Whisper)', threshold: 50 },
    { title: 'Grounded Meeting/Lecture Synthesis with Ollama (Qwen 2.5)', threshold: 80 },
    { title: 'Intelligence Ready & Document Formatted (100% Offline)', threshold: 100 }
  ];

  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center space-y-6">
      
      {/* Top Status Icon (Discreet, Professional Spinner) */}
      <div className="w-12 h-12 mx-auto rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700/60 flex items-center justify-center text-zinc-900 dark:text-zinc-100">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-700 dark:text-zinc-300" />
      </div>

      <div className="space-y-1.5">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
          <Cpu className="w-3 h-3 text-emerald-500" />
          <span>Local RTX 3060 CUDA Active</span>
        </div>
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Synthesizing Session Intelligence
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {message}
        </p>
      </div>

      {/* Progress Bar (Crisp, Monochromatic) */}
      <div className="space-y-1.5 text-left">
        <div className="w-full bg-zinc-200 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
          <div
            className="bg-zinc-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-300"
            style={{ width: `${Math.max(progress, 6)}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] font-mono text-zinc-400">
          <span>Pipeline Progress</span>
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">{progress}%</span>
        </div>
      </div>

      {/* Steps List */}
      <div className="text-left bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-2xs space-y-2.5">
        {steps.map((st, idx) => {
          const isDone = progress >= st.threshold;
          const isCurrent = progress < st.threshold && (idx === 0 || progress >= steps[idx - 1].threshold);

          return (
            <div key={idx} className="flex items-center space-x-2.5 text-xs">
              {isDone ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : isCurrent ? (
                <Loader2 className="w-4 h-4 text-zinc-800 dark:text-zinc-200 animate-spin shrink-0" />
              ) : (
                <div className="w-4 h-4 rounded-full border border-zinc-300 dark:border-zinc-700 shrink-0" />
              )}
              <span className={isDone ? 'text-zinc-700 dark:text-zinc-200 font-medium' : isCurrent ? 'text-zinc-900 dark:text-zinc-100 font-semibold' : 'text-zinc-400 dark:text-zinc-500'}>
                {st.title}
              </span>
            </div>
          );
        })}
      </div>

      {/* Background Navigation Option */}
      {onGoHome && (
        <div>
          <button
            onClick={onGoHome}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Process in background &amp; return to dashboard</span>
          </button>
        </div>
      )}

      {/* Error display if any */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 text-xs text-left space-y-2">
          <div className="flex items-center space-x-2 font-semibold">
            <AlertCircle className="w-4 h-4" />
            <span>Processing Failed</span>
          </div>
          <p className="font-mono text-[11px] opacity-90">{error}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-2 px-3 py-1.5 bg-rose-600 text-white rounded text-xs font-medium hover:bg-rose-700"
            >
              Retry
            </button>
          )}
        </div>
      )}

    </div>
  );
}
