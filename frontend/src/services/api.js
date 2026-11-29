export function getApiBase() {
  // 1. Check user-configured backend URL in localStorage
  const custom = typeof window !== 'undefined' ? localStorage.getItem('omniscribe_backend_url') : null;
  if (custom && custom.trim()) {
    return custom.trim().replace(/\/+$/, '');
  }
  // 2. Check Vite environment variable
  if (import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.trim()) {
    return import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '');
  }
  // 3. Fallback to local relative /api (handled by Vite dev/preview proxy)
  return '/api';
}

export function setBackendUrl(url) {
  if (!url || !url.trim()) {
    localStorage.removeItem('omniscribe_backend_url');
  } else {
    localStorage.setItem('omniscribe_backend_url', url.trim().replace(/\/+$/, ''));
  }
}

export async function testBackendConnection(targetUrl = null) {
  const base = targetUrl ? targetUrl.trim().replace(/\/+$/, '') : getApiBase();
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(5000) });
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
  const res = await fetch(`${getApiBase()}/sessions`);
  if (!res.ok) throw new Error(`List sessions failed with status ${res.status}`);
  return res.json();
}

export async function getSession(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}`);
  if (!res.ok) throw new Error('Session not found');
  return res.json();
}

export async function createSession(title = 'New Recording', sessionType = 'general', recordingMode = 'audio') {
  const res = await fetch(`${getApiBase()}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      session_type: sessionType,
      recording_mode: recordingMode
    })
  });
  if (!res.ok) throw new Error(`Create session failed with status ${res.status}`);
  return res.json();
}

export async function uploadAudio(sessionId, audioBlob, durationSeconds) {
  const formData = new FormData();
  formData.append('file', audioBlob, `recording_${sessionId}.webm`);
  formData.append('duration_seconds', durationSeconds.toString());

  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/audio`, {
    method: 'POST',
    body: formData
  });
  if (!res.ok) throw new Error(`Upload audio failed with status ${res.status}`);
  return res.json();
}

export async function uploadAudioChunk(sessionId, chunkIndex, chunkBlob) {
  const formData = new FormData();
  formData.append('chunk_index', chunkIndex.toString());
  formData.append('chunk_file', chunkBlob, `chunk_${chunkIndex}.webm`);

  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/audio-chunk`, {
    method: 'POST',
    body: formData
  });
  if (!res.ok) throw new Error(`Upload audio chunk failed with status ${res.status}`);
  return res.json();
}

export async function startAIProcessing(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/process`, {
    method: 'POST'
  });
  if (!res.ok) throw new Error(`Processing failed with status ${res.status}`);
  return res.json();
}

export async function translateNotes(sessionId, targetLanguage) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_language: targetLanguage })
  });
  if (!res.ok) throw new Error(`Translate notes failed with status ${res.status}`);
  return res.json();
}

export async function generatePDF(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/generate-pdf`, {
    method: 'POST'
  });
  if (!res.ok) throw new Error(`Generate PDF failed with status ${res.status}`);
  return res.json();
}

export function getPDFDownloadUrl(sessionId) {
  return `${getApiBase()}/sessions/${sessionId}/pdf`;
}

export function getVideoStreamUrl(sessionId) {
  return `${getApiBase()}/sessions/${sessionId}/video`;
}

export function getFrameImageUrl(sessionId, filename) {
  return `${getApiBase()}/sessions/${sessionId}/frames/${filename}`;
}

export async function uploadVideoForAnalysis(file, title = null) {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);

  const res = await fetch(`${getApiBase()}/video/upload`, {
    method: 'POST',
    body: formData
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Video upload failed with status ${res.status}`);
  }
  return res.json();
}

export async function analyzeVideoLink(url) {
  const res = await fetch(`${getApiBase()}/video/analyze-link`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Video link analysis failed with status ${res.status}`);
  }
  return res.json();
}

export async function getVideoAnalysis(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}/video-analysis`);
  if (!res.ok) throw new Error('Video analysis not found');
  return res.json();
}

export async function deleteSession(sessionId) {
  const res = await fetch(`${getApiBase()}/sessions/${sessionId}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error(`Delete session failed with status ${res.status}`);
  return res.json();
}
