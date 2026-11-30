# API Documentation

The **AI Learning & Meeting Assistant** backend exposes a high-performance RESTful API powered by **FastAPI**. All communication follows JSON payloads for metadata and multipart form-data for media streams.

---

## 1. Global Specifications & Headers

### Base URL
- **Local Development**: `http://localhost:8000`
- **Tunnel / Remote**: `https://<tunnel-subdomain>.trycloudflare.com`

### Security Headers Enforced
All responses carry strict defense-in-depth security headers:
- `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' http://localhost:8000 ws://localhost:8000; frame-ancestors 'none';`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(self), display-capture=(self)`

### Ownership Identification (BOLA / IDOR Prevention)
Any endpoint accessing, streaming, or deleting user-generated sessions, media, or transcripts requires client identification headers:
- `X-User-ID`: The caller's unique persistent identifier (UUIDv4 format).
- `X-Admin-Key`: Required for sensitive administrative operations (e.g. updating server-wide AI model settings).

---

## 2. System Endpoints

### `GET /api/health`
Health check verifying the FastAPI service, database connectivity, and local AI engines.

- **Authentication**: None
- **Rate Limit**: Exempt
- **Response**: `200 OK`
```json
{
  "status": "healthy",
  "whisper": true,
  "ollama": true,
  "database": true,
  "storage": {
    "recordings_exists": true,
    "pdfs_exists": true,
    "frames_exists": true
  }
}
```

### `GET /api/settings`
Fetches global runtime configurations for whisper, ollama, and processing limits.

- **Authentication**: None
- **Response**: `200 OK`
```json
{
  "whisper_model": "base",
  "ollama_model": "qwen2.5:1.5b",
  "language": "auto",
  "chunk_duration": 30,
  "max_upload_size_mb": 500,
  "ai_temperature": 0.2
}
```

### `POST /api/settings`
Updates runtime engine configurations. Strictly whitelisted.

- **Authentication**: Requires `X-Admin-Key` header
- **Rate Limit**: 10 requests / minute
- **Request Body**:
```json
{
  "whisper_model": "small",
  "ollama_model": "qwen2.5:1.5b",
  "language": "auto",
  "ai_temperature": 0.3
}
```
- **Response**: `200 OK` or `403 Forbidden` if missing admin key.

---

## 3. Session Management

### `GET /api/sessions`
Retrieves a paginated list of session history belonging to the authenticated user.

- **Headers**: `X-User-ID: <uuid>`
- **Query Parameters**:
  - `limit` (int, default: 20): Maximum items to fetch.
  - `offset` (int, default: 0): Offset for pagination.
- **Response**: `200 OK`
```json
{
  "sessions": [
    {
      "id": "c1f71df8-a359-467d-a128-ba178ebf1b90",
      "user_id": "user-uuid-1234",
      "title": "CS201 Lecture 4: Graph Algorithms",
      "session_type": "screen_mic",
      "created_at": "2026-03-30T10:15:00Z",
      "duration_seconds": 1845,
      "language": "en",
      "status": "completed",
      "has_frames": true,
      "has_pdf": true
    }
  ],
  "total": 1
}
```

### `GET /api/sessions/{session_id}`
Retrieves complete structured session details including transcript, AI summary, and visual groundings.

- **Headers**: `X-User-ID: <uuid>`
- **Path Parameters**: `session_id` (UUID format)
- **Response**: `200 OK`
```json
{
  "id": "c1f71df8-a359-467d-a128-ba178ebf1b90",
  "title": "CS201 Lecture 4: Graph Algorithms",
  "session_type": "screen_mic",
  "created_at": "2026-03-30T10:15:00Z",
  "transcript": [
    {"start": 0.0, "end": 4.5, "speaker": "Speaker 1", "text": "Today we will examine Dijkstra's algorithm."}
  ],
  "analysis": {
    "overview": "Comprehensive exploration of single-source shortest path algorithms...",
    "key_takeaways": ["Dijkstra runs in O((V + E) log V) with binary heap", "Cannot handle negative edge weights"],
    "action_items": ["Complete problem set 4 by Thursday"],
    "glossary": [{"term": "Relaxation", "definition": "Updating the shortest distance estimate to a vertex"}],
    "grounding_moments": [
      {
        "timestamp": 124.0,
        "frame_id": "frame_0012.jpg",
        "visual_description": "Pseudocode diagram of priority queue extraction",
        "correlated_transcript": "Notice how we pop the vertex with minimum tentative distance"
      }
    ]
  }
}
```

### `DELETE /api/sessions/{session_id}`
Atomically removes session records from SQLite database and all associated artifacts from disk (recordings, video frames, generated PDF reports).

- **Headers**: `X-User-ID: <uuid>`
- **Response**: `200 OK`
```json
{
  "success": true,
  "deleted_id": "c1f71df8-a359-467d-a128-ba178ebf1b90"
}
```

---

## 4. Ingestion & Recording Pipeline

### `POST /api/chunk`
Streams live audio chunks from ongoing browser recordings for real-time transcription and queueing.

- **Headers**: `X-User-ID: <uuid>`
- **Form Data**:
  - `session_id`: Session UUID string
  - `chunk_index`: Integer sequential index
  - `file`: Audio blob (WAV/WebM/MP3)
- **Response**: `200 OK`
```json
{
  "chunk_index": 0,
  "text": "Hello everyone, welcome to the presentation.",
  "duration": 5.2
}
```

### `POST /api/upload`
Uploads standalone audio files (`.mp3`, `.wav`, `.m4a`, `.aac`, `.flac`) for complete end-to-end processing.

- **Headers**: `X-User-ID: <uuid>`
- **Form Data**:
  - `file`: Audio file binary (validated via magic bytes)
  - `language`: `auto`, `en`, `hi`, `mr`, `hinglish`
- **Response**: `200 OK` (Session initialized & processing queued).

### `POST /api/video/upload`
Uploads local video files (`.mp4`, `.mkv`, `.webm`, `.avi`, `.mov`) for dual audio/visual ingestion.

- **Headers**: `X-User-ID: <uuid>`
- **Rate Limit**: 5 uploads / 10 minutes per IP
- **Form Data**:
  - `file`: Video binary
  - `language`: Target synthesis language
- **Response**: `200 OK`

### `POST /api/video/analyze-link`
Ingests and parses public web video links (e.g., YouTube lectures, tutorials) via sanitized `yt-dlp` stream extraction.

- **Headers**: `X-User-ID: <uuid>`
- **Rate Limit**: 3 requests / 5 minutes per IP
- **Request Body**:
```json
{
  "url": "https://www.youtube.com/watch?v=example",
  "language": "hinglish"
}
```
- **Validation**: Strict URL parser rejecting local addresses (127.0.0.1, localhost, 10.0.0.0/8, 169.254.169.254, AWS metadata).
- **Response**: `200 OK`

---

## 5. Intelligence, Translation & Export

### `POST /api/process`
Triggers or re-runs unified multimodal intelligence synthesis on an existing transcript and frame collection.

- **Headers**: `X-User-ID: <uuid>`
- **Request Body**:
```json
{
  "session_id": "c1f71df8-a359-467d-a128-ba178ebf1b90",
  "language": "hinglish",
  "force_refresh": false
}
```
- **Response**: `200 OK` with full synthesis analysis payload.

### `POST /api/translate`
Translates existing synthesized notes into supported regional languages (English, Hindi, Marathi, Hinglish) with strict colloquial localization.

- **Headers**: `X-User-ID: <uuid>`
- **Request Body**:
```json
{
  "session_id": "c1f71df8-a359-467d-a128-ba178ebf1b90",
  "target_language": "mr"
}
```
- **Response**: `200 OK`

### `GET /api/pdf/{session_id}`
Generates and serves a formatted, professional PDF summary report using `reportlab`.

- **Headers**: `X-User-ID: <uuid>`
- **Response**: Binary `application/pdf` with header `Content-Disposition: attachment; filename="Report_<session_id>.pdf"`.

### `GET /api/frames/{session_id}/{frame_name}`
Serves captured visual ground truth slide/screen snapshots.

- **Headers**: `X-User-ID: <uuid>`
- **Validation**: Strict regex `^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$` preventing directory traversal (`../`).
- **Response**: Binary image stream (`image/jpeg`).
