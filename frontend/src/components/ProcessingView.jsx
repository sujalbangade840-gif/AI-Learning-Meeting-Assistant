import React from 'react';
import { Sparkles, Brain, CheckCircle2, Loader2, AlertCircle, Home, Cpu } from 'lucide-react';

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
    <div className="max-w-md mx-auto px-4 py-12 text-center space-y-7 animate-in fade-in duration-300">
      
      {/* Animated Brain Icon */}
      <div className="relative w-20 h-20 mx-auto">
        <div className="absolute inset-0 rounded-3xl bg-blue-500/20 animate-ping" />
        <div className="relative w-20 h-20 rounded-3xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-xl shadow-blue-500/30">
          <Brain className="w-10 h-10 animate-pulse" />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
          <Cpu className="w-3.5 h-3.5" />
          <span>Hardware Accelerated (NVIDIA RTX CUDA)</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
          AI Intelligence at Work
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
          {message}
        </p>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-3 overflow-hidden p-0.5">
          <div
            className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.max(progress, 8)}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] text-slate-400 font-mono">
          <span>Active Pipeline</span>
          <span className="font-bold text-blue-600 dark:text-blue-400">{progress}%</span>
        </div>
      </div>

      {/* Steps List */}
      <div className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
        {steps.map((st, idx) => {
          const isDone = progress >= st.threshold;
          const isCurrent = progress < st.threshold && (idx === 0 || progress >= steps[idx - 1].threshold);

          return (
            <div key={idx} className="flex items-center space-x-2.5 text-xs">
              {isDone ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              ) : isCurrent ? (
                <Loader2 className="w-4 h-4 text-blue-600 animate-spin flex-shrink-0" />
              ) : (
                <div className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 flex-shrink-0" />
              )}
              <span className={isDone ? 'text-slate-700 dark:text-slate-200 font-medium' : isCurrent ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-400 dark:text-slate-500'}>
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
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors border border-slate-200 dark:border-slate-700 shadow-sm"
          >
            <Home className="w-4 h-4" />
            <span>Process in Background &amp; View Past Sessions</span>
          </button>
        </div>
      )}

      {/* Error display if any */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs text-left space-y-2">
          <div className="flex items-center space-x-2 font-bold">
            <AlertCircle className="w-4 h-4" />
            <span>Processing Encountered an Issue</span>
          </div>
          <p className="font-mono text-[11px]">{error}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-2 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors"
            >
              Retry Processing
            </button>
          )}
        </div>
      )}

    </div>
  );
}
