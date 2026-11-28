const API_BASE = '/api';

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return res.json();
}

export async function fetchSettings() {
  const res = await fetch(`${API_BASE}/settings`);
  return res.json();
}

export async function updateSettings(data) {
  const res = await fetch(`${API_BASE}/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

export async function listSessions() {
  const res = await fetch(`${API_BASE}/sessions`);
  return res.json();
}

export async function getSession(sessionId) {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}`);
  if (!res.ok) throw new Error('Session not found');
  return res.json();
}

export async function createSession(title = 'New Recording', sessionType = 'general') {
  const res = await fetch(`${API_BASE}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, session_type: sessionType })
  });
  return res.json();
}

export async function uploadAudio(sessionId, audioBlob, durationSeconds) {
  const formData = new FormData();
  formData.append('file', audioBlob, `recording_${sessionId}.webm`);
  formData.append('duration_seconds', durationSeconds.toString());

  const res = await fetch(`${API_BASE}/sessions/${sessionId}/audio`, {
    method: 'POST',
    body: formData
  });
  return res.json();
}

export async function uploadAudioChunk(sessionId, chunkIndex, chunkBlob) {
  const formData = new FormData();
  formData.append('chunk_index', chunkIndex.toString());
  formData.append('chunk_file', chunkBlob, `chunk_${chunkIndex}.webm`);

  const res = await fetch(`${API_BASE}/sessions/${sessionId}/audio-chunk`, {
    method: 'POST',
    body: formData
  });
  return res.json();
}

export async function startAIProcessing(sessionId) {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/process`, {
    method: 'POST'
  });
  return res.json();
}

export async function translateNotes(sessionId, targetLanguage) {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ target_language: targetLanguage })
  });
  return res.json();
}

export async function generatePDF(sessionId) {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/generate-pdf`, {
    method: 'POST'
  });
  return res.json();
}

export function getPDFDownloadUrl(sessionId) {
  return `${API_BASE}/sessions/${sessionId}/pdf`;
}

export async function deleteSession(sessionId) {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}`, {
    method: 'DELETE'
  });
  return res.json();
}
