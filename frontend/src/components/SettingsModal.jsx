import React, { useState, useEffect } from 'react';
import { X, Cpu, HardDrive, CheckCircle, ShieldCheck, Zap, Server, RefreshCw, AlertCircle } from 'lucide-react';
import { getApiBase, setBackendUrl, testBackendConnection, fetchSettings, updateSettings } from '../services/api';

export default function SettingsModal({ isOpen, onClose }) {
  const [hardware, setHardware] = useState(null);
  const [offlineStatus, setOfflineStatus] = useState(null);
  const [whisperModel, setWhisperModel] = useState('base');
  const [ollamaModel, setOllamaModel] = useState('qwen2.5:1.5b');
  const [defaultLang, setDefaultLang] = useState('original');
  const [backendUrlInput, setBackendUrlInput] = useState('');
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setBackendUrlInput(localStorage.getItem('omniscribe_backend_url') || '');
      loadData();
    }
  }, [isOpen]);

  async function loadData() {
    try {
      const apiBase = getApiBase();
      const hwRes = await fetch(`${apiBase}/hardware`).then(r => r.ok ? r.json() : null).catch(() => null);
      if (hwRes) setHardware(hwRes);
      
      const offRes = await fetch(`${apiBase}/offline-status`).then(r => r.ok ? r.json() : null).catch(() => null);
      if (offRes) setOfflineStatus(offRes);

      const settings = await fetchSettings().catch(() => ({}));
      if (settings.whisper_model) setWhisperModel(settings.whisper_model);
      if (settings.ollama_model) setOllamaModel(settings.ollama_model);
      if (settings.default_output_language) setDefaultLang(settings.default_output_language);
    } catch (err) {
      console.warn('Failed to load settings data:', err);
    }
  }

  async function handleTestConnection() {
    setTestingConnection(true);
    setTestResult(null);
    const result = await testBackendConnection(backendUrlInput);
    setTestResult(result);
    setTestingConnection(false);
    if (result.success) {
      loadData();
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    try {
      // Save backend URL
      setBackendUrl(backendUrlInput);

      await updateSettings({
        ai_mode: 'offline',
        whisper_model: whisperModel,
        ollama_model: ollamaModel,
        default_output_language: defaultLang
      }).catch(() => {});

      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
        window.location.reload(); // Refresh to bind new API base across app
      }, 1000);
    } catch (err) {
      alert('Failed to save settings: ' + err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative overflow-hidden max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                AI &amp; Backend Configuration
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                100% Offline AI Engines &amp; Vercel Deployment Link
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Backend Connection Box (Crucial for Vercel deployment) */}
        <div className="mt-4 p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs font-bold text-indigo-900 dark:text-indigo-200">
              <Server className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Backend AI Server Connection</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 font-medium">
              Vercel &amp; Mobile
            </span>
          </div>
          <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
            When accessing from Vercel (or mobile phone), enter your live backend tunnel or IP address. Leave empty when running locally on localhost:8000.
          </p>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              value={backendUrlInput}
              onChange={(e) => setBackendUrlInput(e.target.value)}
              placeholder="e.g. https://your-tunnel.trycloudflare.com or http://localhost:8000"
              className="flex-1 text-xs px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center space-x-1 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testingConnection ? 'animate-spin' : ''}`} />
              <span>Test</span>
            </button>
          </div>
          {testResult && (
            <div className={`p-2 rounded-xl text-xs flex items-center space-x-1.5 ${testResult.success ? 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-100/80 text-rose-800 dark:bg-rose-950 dark:text-rose-300'}`}>
              {testResult.success ? (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>Connected! AI Engine active ({testResult.data?.hardware?.gpu || 'Ready'}).</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>Connection failed ({testResult.error || `Status ${testResult.status}`}). Verify server is running.</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Offline Banner */}
        <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-start space-x-3 text-xs text-emerald-800 dark:text-emerald-200">
          <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold">Offline-First Engine Active</span>
            <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
              Zero cloud APIs. No Gemini/OpenAI keys or subscriptions required. All audio, transcripts, and notes are processed and stored locally.
            </p>
          </div>
        </div>

        {/* Hardware Detection Box */}
        {hardware && (
          <div className="mt-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
            <div className="flex items-center space-x-2 font-bold text-slate-800 dark:text-slate-200">
              <Cpu className="w-4 h-4 text-brand-600" />
              <span>Detected Hardware Profile</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <div><b>CPU:</b> {hardware.cpu_cores} Cores ({hardware.logical_cpus} Threads)</div>
              <div><b>RAM:</b> {hardware.total_ram_gb} GB ({hardware.free_ram_gb} GB Available)</div>
              <div><b>GPU:</b> {hardware.gpu_name || 'CPU Mode'}</div>
              <div><b>VRAM:</b> {hardware.vram_mb > 0 ? `${Math.round(hardware.vram_mb/1024)} GB` : 'Integrated'}</div>
            </div>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSave} className="mt-4 space-y-4">
          
          {/* Local Speech Recognition Model */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
              <span>Local Speech Recognition Engine</span>
              <span className="text-[10px] text-emerald-600 font-medium">Faster-Whisper (Int8)</span>
            </label>
            <select
              value={whisperModel}
              onChange={(e) => setWhisperModel(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="base">Base Multilingual (~74M params) - Recommended Fast</option>
              <option value="tiny">Tiny (~39M params) - Ultra Lightweight</option>
              <option value="small">Small Multilingual (~244M params) - Maximum Accuracy</option>
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Supports English, Hindi, Marathi, and Hinglish with automatic language detection.
            </p>
          </div>

          {/* Local LLM Model */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
              <span>Local LLM Note-Taking Model</span>
              <span className="text-[10px] text-emerald-600 font-medium">Ollama (Localhost)</span>
            </label>
            <select
              value={ollamaModel}
              onChange={(e) => setOllamaModel(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="qwen2.5:1.5b">Qwen 2.5 (1.5B) - Recommended Multilingual &amp; Lightweight</option>
              <option value="qwen2.5:3b">Qwen 2.5 (3B) - Enhanced Accuracy for RTX 3060</option>
              <option value="llama3.2:1b">Llama 3.2 (1B) - Fast English Summarizer</option>
              <option value="gemma2:2b">Gemma 2 (2B) - Google Local Model</option>
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Top-tier performance on Hindi, Marathi, and Hinglish technical lectures and meetings.
            </p>
          </div>

          {/* Default Output Language */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Default Notes Language
            </label>
            <select
              value={defaultLang}
              onChange={(e) => setDefaultLang(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="original">Original / Natural (Matches Speaker Speech: Hinglish/English)</option>
              <option value="English">English</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Hindi">Hindi (हिंदी)</option>
              <option value="Marathi">Marathi (मराठी)</option>
            </select>
          </div>

          {/* Local Storage & PDF Note */}
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="flex items-center space-x-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <HardDrive className="w-4 h-4 text-emerald-600" />
              <span>Offline USB Storage &amp; Unicode PDF</span>
            </div>
            <p className="text-[11px]">
              Whisper models, audio recordings, SQLite database, and PDFs are all saved directly to your USB drive with full Devanagari Unicode support.
            </p>
          </div>

          {/* Footer Save */}
          <div className="pt-2 flex items-center justify-end space-x-3">
            {savedSuccess && (
              <span className="text-xs text-emerald-600 font-medium flex items-center space-x-1">
                <CheckCircle className="w-4 h-4" />
                <span>Saved successfully!</span>
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all flex items-center space-x-1.5"
            >
              <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
