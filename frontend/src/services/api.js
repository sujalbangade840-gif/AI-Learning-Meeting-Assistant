export const DEFAULT_LIVE_TUNNEL = 'https://rolled-enjoy-marked-encoding.trycloudflare.com';

export function getClientId() {
  if (typeof window === 'undefined') return 'default_user';
  let cid = localStorage.getItem('omniscribe_client_id');
  if (!cid) {
    cid = 'usr_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    localStorage.setItem('omniscribe_client_id', cid);
  }
  return cid;
}

export function getHeaders(custom = {}) {
  const h = { ...custom };
  const cid = getClientId();
  if (cid) h['X-User-Id'] = cid;
  return h;
}

export function getApiBase() {
  // 1. Check user-configured backend URL in localStorage
  const custom = typeof window !== 'undefined' ? localStorage.getItem('omniscribe_backend_url') : null;
  if (custom && custom.trim()) {
    let clean = custom.trim().replace(/\/+$/, '');
    if (!clean.endsWith('/api')) clean = `${clean}/api`;
    return clean;
  }
  // 2. Check Vite environment variable
  if (import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.trim()) {
    let clean = import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '');
    if (!clean.endsWith('/api')) clean = `${clean}/api`;
    return clean;
  }
  // 3. Fallback when on Vercel or remote deployment
  if (typeof window !== 'undefined' && (window.location.hostname.includes('vercel.app') || (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && !window.location.hostname.startsWith('192.168.') && !window.location.hostname.startsWith('10.')))) {
    return `${DEFAULT_LIVE_TUNNEL}/api`;
  }
  // 4. Fallback to local relative /api (handled by Vite dev/preview proxy)
  return '/api';
}

export function setBackendUrl(url) {
  if (!url || !url.trim()) {
    localStorage.removeItem('omniscribe_backend_url');
  } else {
    let clean = url.trim().replace(/\/+$/, '');
    localStorage.setItem('omniscribe_backend_url', clean);
  }
}

export async function testBackendConnection(targetUrl = null) {
  let base = targetUrl ? targetUrl.trim().replace(/\/+$/, '') : getApiBase();
  if (targetUrl && !base.endsWith('/api')) {
    base = `${base}/api`;
  }
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { success: false, status: res.status };
    const data = await res.json();
    return { success: data.status === 'healthy', data };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

export async function fetchHealth() {
  const res = await fetch(`${getApiBase()}/health`);
  if (!res.ok) throw new Error(`Health check failed with status ${res.status}`);
  return res.json();
}

export async function fetchSettings() {
  const res = await fetch(`${getApiBase()}/settings`);
  if (!res.ok) throw new Error(`Fetch settings failed with status ${res.status}`);
  return res.json();
}

export async function updateSettings(data) {
  const res = await fetch(`${getApiBase()}/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`Update settings failed with status ${res.status}`);
  return res.json();
}

export async function listSessions() {
  const res = await fetch(`${getApiBase()}/sessions`, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error(`List sessions failed with status ${res.status}`);
  return res.json();
}

export async function getSession(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}`, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Session not found');
  return res.json();
}

export async function createSession(title = 'New Recording', sessionType = 'general', recordingMode = 'audio') {
  const res = await fetch(`${getApiBase()}/sessions`, {
    method: 'POST',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      title,
      session_type: sessionType,
      recording_mode: recordingMode
    })
  });
  if (!res.ok) throw new Error(`Create session failed with status ${res.status}`);
  return res.json();
}

export async function updateSession(sessionId, updates) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}`, {
    method: 'PATCH',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(updates)
  });
  if (!res.ok) throw new Error(`Update session failed with status ${res.status}`);
  return res.json();
}

export async function uploadAudioChunk(sessionId, chunkIndex, blob) {
  const formData = new FormData();
  formData.append('chunk_index', chunkIndex);
  formData.append('file', blob, `chunk_${chunkIndex}.webm`);

  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/chunk`, {
    method: 'POST',
    headers: getHeaders(),
    body: formData
  });
  if (!res.ok) throw new Error(`Chunk upload failed with status ${res.status}`);
  return res.json();
}

export async function uploadAudio(sessionId, blob, durationSeconds = 0) {
  const formData = new FormData();
  formData.append('file', blob, 'recording.webm');
  formData.append('duration', durationSeconds);

  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/upload`, {
    method: 'POST',
    headers: getHeaders(),
    body: formData
  });
  if (!res.ok) throw new Error(`Upload failed with status ${res.status}`);
  return res.json();
}

export async function startAIProcessing(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/process`, {
    method: 'POST',
    headers: getHeaders()
  });
  if (!res.ok) throw new Error(`Processing trigger failed with status ${res.status}`);
  return res.json();
}

export async function translateNotes(sessionId, targetLanguage) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/translate`, {
    method: 'POST',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ language: targetLanguage })
  });
  if (!res.ok) throw new Error(`Translation failed with status ${res.status}`);
  return res.json();
}

export async function generatePDF(sessionId) {
  let res = await fetch(`${getApiBase()}/sessions/${sessionId}/pdf`, {
    method: 'POST',
    headers: getHeaders()
  });
  if (res.status === 405 || res.status === 404) {
    res = await fetch(`${getApiBase()}/sessions/${sessionId}/generate-pdf`, {
      method: 'POST',
      headers: getHeaders()
    });
  }
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `PDF generation failed with status ${res.status}`);
  }
  return res.json();
}

export function getPDFDownloadUrl(sessionId) {
  return `${getApiBase()}/sessions/${sessionId}/pdf`;
}

export function getVideoStreamUrl(sessionId) {
  return `${getApiBase()}/sessions/${sessionId}/video`;
}

export function getVideoFrameUrl(sessionId, filename) {
  return `${getApiBase()}/sessions/${sessionId}/frames/${filename}`;
}

export const getFrameImageUrl = getVideoFrameUrl;

export async function uploadVideoFile(file, title = '', language = 'English') {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  if (language) formData.append('language', language);

  const res = await fetch(`${getApiBase()}/video/upload`, {
    method: 'POST',
    headers: getHeaders(),
    body: formData
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Video upload failed with status ${res.status}`);
  }
  return res.json();
}

export const uploadVideoForAnalysis = uploadVideoFile;

export async function analyzeVideoLink(url, language = 'English') {
  const res = await fetch(`${getApiBase()}/video/analyze-link`, {
    method: 'POST',
    headers: getHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ url, language })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Video link analysis failed with status ${res.status}`);
  }
  return res.json();
}

export async function getVideoAnalysis(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/video-analysis`, {
    headers: getHeaders()
  });
  if (!res.ok) throw new Error('Video analysis not found');
  return res.json();
}

export async function deleteSession(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}`, {
    method: 'DELETE',
    headers: getHeaders()
  });
  if (!res.ok) throw new Error(`Delete session failed with status ${res.status}`);
  return res.json();
}
