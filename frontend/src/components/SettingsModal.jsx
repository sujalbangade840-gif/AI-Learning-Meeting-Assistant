import React, { useState, useEffect } from 'react';
import { X, Cpu, HardDrive, CheckCircle2, ShieldCheck, Server, RefreshCw, AlertCircle, Link2 } from 'lucide-react';
import { getApiBase, setBackendUrl, testBackendConnection, fetchSettings, updateSettings, DEFAULT_LIVE_TUNNEL } from '../services/api';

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
        window.location.reload();
      }, 800);
    } catch (err) {
      alert('Failed to save settings: ' + err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg max-w-lg w-full p-6 shadow-xl relative overflow-hidden max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Settings &amp; Configuration
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Manage local AI inference models and backend connection.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Backend Connection Box */}
        <div className="mt-4 p-3.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-zinc-500" />
              <span>Backend API Server</span>
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400">
              Vercel / Remote Link
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            When accessing the web app from Vercel or mobile devices, enter your Cloudflare tunnel or backend URL. Leave blank for local development (<code className="text-[11px] font-mono">http://localhost:8000</code>).
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={backendUrlInput}
              onChange={(e) => setBackendUrlInput(e.target.value)}
              placeholder="e.g. https://your-tunnel.trycloudflare.com"
              className="flex-1 text-xs px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
            />
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 flex items-center gap-1 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${testingConnection ? 'animate-spin' : ''}`} />
              <span>Test</span>
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-0.5">
            <span>Live tunnel detected:</span>
            <button
              type="button"
              onClick={() => {
                setBackendUrlInput(DEFAULT_LIVE_TUNNEL);
                testBackendConnection(DEFAULT_LIVE_TUNNEL).then(setTestResult);
              }}
              className="text-zinc-700 dark:text-zinc-300 underline hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1 font-medium"
            >
              <Link2 className="w-3 h-3" />
              <span>Use Active Cloudflare Tunnel</span>
            </button>
          </div>
          {testResult && (
            <div className={`p-2 rounded text-xs flex items-center gap-1.5 border ${
              testResult.success
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
            }`}>
              {testResult.success ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Connected ({testResult.data?.hardware?.gpu || 'Online'}).</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Failed ({testResult.error || `Status ${testResult.status}`}).</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Hardware Status */}
        {hardware && (
          <div className="mt-3 p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300">
              <Cpu className="w-3.5 h-3.5 text-zinc-500" />
              <span>Host Hardware Profile</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
              <div><span className="font-medium text-zinc-700 dark:text-zinc-300">CPU:</span> {hardware.cpu_cores} Cores ({hardware.logical_cpus} Threads)</div>
              <div><span className="font-medium text-zinc-700 dark:text-zinc-300">RAM:</span> {hardware.total_ram_gb} GB ({hardware.free_ram_gb} GB free)</div>
              <div><span className="font-medium text-zinc-700 dark:text-zinc-300">GPU:</span> {hardware.gpu_name || 'CPU Mode'}</div>
              <div><span className="font-medium text-zinc-700 dark:text-zinc-300">VRAM:</span> {hardware.vram_mb > 0 ? `${Math.round(hardware.vram_mb/1024)} GB` : 'None'}</div>
            </div>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          {/* Speech Engine */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-zinc-700 dark:text-zinc-300">
                Speech-to-Text Model
              </label>
              <span className="text-[11px] text-zinc-500">Faster-Whisper CUDA</span>
            </div>
            <select
              value={whisperModel}
              onChange={(e) => setWhisperModel(e.target.value)}
              className="w-full text-xs px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
            >
              <option value="base">Base Multilingual (~74M params) - Recommended Fast</option>
              <option value="tiny">Tiny (~39M params) - Lightweight</option>
              <option value="small">Small Multilingual (~244M params) - High Accuracy</option>
            </select>
          </div>

          {/* Local LLM */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-zinc-700 dark:text-zinc-300">
                LLM Synthesis Model
              </label>
              <span className="text-[11px] text-zinc-500">Ollama Local</span>
            </div>
            <select
              value={ollamaModel}
              onChange={(e) => setOllamaModel(e.target.value)}
              className="w-full text-xs px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
            >
              <option value="qwen2.5:1.5b">Qwen 2.5 (1.5B) - Recommended Multilingual</option>
              <option value="qwen2.5:3b">Qwen 2.5 (3B) - Extended Context</option>
              <option value="llama3.2:1b">Llama 3.2 (1B) - Fast English</option>
              <option value="gemma2:2b">Gemma 2 (2B) - Google</option>
            </select>
          </div>

          {/* Default Output Language */}
          <div className="space-y-1">
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Default Notes Language
            </label>
            <select
              value={defaultLang}
              onChange={(e) => setDefaultLang(e.target.value)}
              className="w-full text-xs px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-500"
            >
              <option value="original">Natural / Original (Hinglish/English)</option>
              <option value="English">English</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Hindi">Hindi (हिंदी)</option>
              <option value="Marathi">Marathi (मराठी)</option>
            </select>
          </div>

          {/* Storage notice */}
          <div className="p-2.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-500 dark:text-zinc-400 flex items-start gap-2">
            <HardDrive className="w-3.5 h-3.5 text-zinc-400 mt-0.5 shrink-0" />
            <span>All media recordings, transcriptions, and database records remain strictly on your local disk.</span>
          </div>

          {/* Footer Save */}
          <div className="pt-3 flex items-center justify-end gap-2 border-t border-zinc-200 dark:border-zinc-800">
            {savedSuccess && (
              <span className="text-xs text-emerald-600 font-medium flex items-center gap-1 mr-auto">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Saved</span>
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-medium transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
