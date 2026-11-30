# Database Architecture & Schema

The **AI Learning & Meeting Assistant** utilizes an embedded **SQLite** database (`backend/storage/assistant.db`) managed through parameterized Python DB-API queries with WAL (Write-Ahead Logging) mode enabled for high-concurrency read operations.

---

## 1. Schema Overview

```
┌────────────────────────────────────────────────────────┐
│                        sessions                        │
├────────────────────────────────┬───────────────────────┤
│ id                             │ TEXT PRIMARY KEY      │
│ user_id                        │ TEXT NOT NULL         │
│ title                          │ TEXT NOT NULL         │
│ session_type                   │ TEXT NOT NULL         │
│ duration_seconds               │ REAL DEFAULT 0.0      │
│ language                       │ TEXT DEFAULT 'auto'   │
│ status                         │ TEXT DEFAULT 'active' │
│ created_at                     │ TEXT NOT NULL         │
│ updated_at                     │ TEXT NOT NULL         │
│ transcript_json                │ TEXT                  │
│ analysis_json                  │ TEXT                  │
│ metadata_json                  │ TEXT                  │
└────────────────────────────────┴───────────────────────┘
                                   │
                                   │ Indexed by:
                                   ├─ idx_sessions_user_id
                                   └─ idx_sessions_created_at

┌────────────────────────────────────────────────────────┐
│                        settings                        │
├────────────────────────────────┬───────────────────────┤
│ key                            │ TEXT PRIMARY KEY      │
│ value                          │ TEXT NOT NULL         │
│ updated_at                     │ TEXT NOT NULL         │
└────────────────────────────────┴───────────────────────┘
```

---

## 2. Table Definitions

### 2.1 `sessions` Table
The central entity representing an ingested meeting, lecture, audio recording, screen recording, or analyzed video URL.

| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PRIMARY KEY` | UUIDv4 unique session identifier. |
| `user_id` | `TEXT` | `NOT NULL` | UUIDv4 client identifier for multi-user isolation (BOLA protection). |
| `title` | `TEXT` | `NOT NULL` | Human-readable title (auto-generated or user-provided). |
| `session_type` | `TEXT` | `NOT NULL` | One of `audio_record`, `screen_only`, `screen_mic`, `audio_upload`, `video_upload`, `video_url`. |
| `duration_seconds`| `REAL` | `DEFAULT 0.0` | Total duration of the recording/media in seconds. |
| `language` | `TEXT` | `DEFAULT 'auto'` | Selected or detected language (`en`, `hi`, `mr`, `hinglish`, `auto`). |
| `status` | `TEXT` | `DEFAULT 'active'` | Processing status: `recording`, `processing`, `completed`, `failed`. |
| `created_at` | `TEXT` | `NOT NULL` | ISO 8601 UTC timestamp of creation. |
| `updated_at` | `TEXT` | `NOT NULL` | ISO 8601 UTC timestamp of last update. |
| `transcript_json` | `TEXT` | `NULLABLE` | JSON serialized array of segment objects: `[{start, end, text, speaker}]`. |
| `analysis_json` | `TEXT` | `NULLABLE` | JSON serialized structured AI synthesis payload (overview, key takeaways, action items, glossary, visual groundings). |
| `metadata_json` | `TEXT` | `NULLABLE` | Additional metadata: source URLs, original filename, frame counts, video resolution. |

### 2.2 `settings` Table
Key-value store for application-wide configurations and model selections.

| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `key` | `TEXT` | `PRIMARY KEY` | Configuration key (e.g. `whisper_model`, `ollama_model`, `ai_temperature`). |
| `value` | `TEXT` | `NOT NULL` | JSON or string serialized configuration value. |
| `updated_at` | `TEXT` | `NOT NULL` | ISO 8601 timestamp of last configuration change. |

---

## 3. Indexes & Performance Optimization

To guarantee sub-millisecond query responses under multi-user listing and pagination:

```sql
-- User isolation index: Fast retrieval of user-specific sessions
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);

-- Chronological sorting index: Fast pagination for session history
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions (created_at DESC);

-- Composite query optimization for list filtering
CREATE INDEX IF NOT EXISTS idx_sessions_user_status ON sessions (user_id, status);
```

### Connection Pragma Flags
Every database connection is initialized with SQLite best practices:
```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
```

---

## 4. Multi-Tenant Security & BOLA Prevention

All SQL queries accessing session rows require `WHERE user_id = ?` parameter binding:

```python
# Guaranteed isolation in backend/database.py
cursor.execute(
    "SELECT * FROM sessions WHERE id = ? AND user_id = ?",
    (session_id, user_id)
)
```

Direct queries by `id` without `user_id` verification are explicitly forbidden by `backend/security_guard.py`.

---

## 5. Atomic Deletion & Artifact Cleanup

When a session is deleted via `DELETE /api/sessions/{session_id}`, the system executes a transactional cleanup:

1. **Verify Ownership**: Ensure caller's `user_id` matches the session record.
2. **Database Record Deletion**: Execute `DELETE FROM sessions WHERE id = ? AND user_id = ?`.
3. **Storage Directory Cleanup**: Remove on-disk filesystem artifacts matching the session UUID:
   - Audio files: `backend/storage/recordings/{session_id}.*`
   - Keyframe captures: `backend/storage/frames/{session_id}/`
   - Generated PDFs: `backend/storage/pdfs/Report_{session_id}.pdf`
   - Temporary upload chunks: `backend/storage/temp/{session_id}/`
