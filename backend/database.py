import sqlite3
import os
import shutil
import json
from datetime import datetime
from typing import List, Optional, Dict, Any

DB_PATH = os.path.join(os.path.dirname(__file__), "storage", "assistant.db")

def get_connection():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        session_type TEXT DEFAULT 'general',
        created_at TEXT NOT NULL,
        duration_seconds REAL DEFAULT 0,
        status TEXT DEFAULT 'recording',
        progress INTEGER DEFAULT 0,
        progress_message TEXT DEFAULT '',
        audio_path TEXT,
        audio_format TEXT DEFAULT 'webm',
        transcript TEXT,
        language_detected TEXT DEFAULT 'Auto',
        notes_json TEXT,
        output_language TEXT DEFAULT 'original',
        pdf_path TEXT,
        error_message TEXT,
        recording_mode TEXT DEFAULT 'audio',
        has_video INTEGER DEFAULT 0,
        video_path TEXT,
        file_size INTEGER DEFAULT 0,
        video_url TEXT,
        analysis_type TEXT DEFAULT 'audio',
        video_analysis_json TEXT
    )
    """)

    # Safe column migrations for existing databases
    cursor.execute("PRAGMA table_info(sessions)")
    existing_cols = {row[1] for row in cursor.fetchall()}
    
    if "recording_mode" not in existing_cols:
        cursor.execute("ALTER TABLE sessions ADD COLUMN recording_mode TEXT DEFAULT 'audio'")
    if "has_video" not in existing_cols:
        cursor.execute("ALTER TABLE sessions ADD COLUMN has_video INTEGER DEFAULT 0")
    if "video_path" not in existing_cols:
        cursor.execute("ALTER TABLE sessions ADD COLUMN video_path TEXT")
    if "file_size" not in existing_cols:
        cursor.execute("ALTER TABLE sessions ADD COLUMN file_size INTEGER DEFAULT 0")
    if "video_url" not in existing_cols:
        cursor.execute("ALTER TABLE sessions ADD COLUMN video_url TEXT")
    if "analysis_type" not in existing_cols:
        cursor.execute("ALTER TABLE sessions ADD COLUMN analysis_type TEXT DEFAULT 'audio'")
    if "video_analysis_json" not in existing_cols:
        cursor.execute("ALTER TABLE sessions ADD COLUMN video_analysis_json TEXT")
    if "user_id" not in existing_cols:
        cursor.execute("ALTER TABLE sessions ADD COLUMN user_id TEXT DEFAULT 'default_user'")

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
    )
    """)
    conn.commit()
    conn.close()

def create_session(session_data: Dict[str, Any]) -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT INTO sessions (
        id, title, session_type, created_at, duration_seconds,
        status, progress, progress_message, audio_path, audio_format,
        language_detected, output_language, recording_mode, has_video,
        video_path, file_size, video_url, analysis_type, video_analysis_json, user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        session_data["id"],
        session_data.get("title", "New Recording"),
        session_data.get("session_type", "general"),
        session_data.get("created_at", datetime.now().isoformat()),
        session_data.get("duration_seconds", 0),
        session_data.get("status", "recording"),
        session_data.get("progress", 0),
        session_data.get("progress_message", "Recording in progress..."),
        session_data.get("audio_path"),
        session_data.get("audio_format", "webm"),
        session_data.get("language_detected", "Auto"),
        session_data.get("output_language", "original"),
        session_data.get("recording_mode", "audio"),
        session_data.get("has_video", 0),
        session_data.get("video_path"),
        session_data.get("file_size", 0),
        session_data.get("video_url"),
        session_data.get("analysis_type", "audio"),
        json.dumps(session_data.get("video_analysis")) if session_data.get("video_analysis") else None,
        session_data.get("user_id", "default_user")
    ))
    conn.commit()
    conn.close()
    return get_session(session_data["id"])

def get_session(session_id: str, user_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM sessions WHERE id = ?", (session_id,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None
    d = dict(row)
    if user_id and user_id != "admin":
        session_owner = d.get("user_id") or "default_user"
        if session_owner != user_id:
            return None
    if d.get("notes_json"):
        try:
            d["notes"] = json.loads(d["notes_json"])
        except Exception:
            d["notes"] = None
    else:
        d["notes"] = None

    if d.get("video_analysis_json"):
        try:
            d["video_analysis"] = json.loads(d["video_analysis_json"])
        except Exception:
            d["video_analysis"] = None
    else:
        d["video_analysis"] = None

    return d

def list_sessions(user_id: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    if user_id and user_id != "admin":
        cursor.execute("SELECT id, title, session_type, created_at, duration_seconds, status, progress, language_detected, pdf_path, recording_mode, has_video, file_size, video_url, analysis_type, user_id FROM sessions WHERE user_id = ? ORDER BY created_at DESC", (user_id,))
    else:
        cursor.execute("SELECT id, title, session_type, created_at, duration_seconds, status, progress, language_detected, pdf_path, recording_mode, has_video, file_size, video_url, analysis_type, user_id FROM sessions WHERE user_id = 'default_user' ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

ALLOWED_UPDATE_COLUMNS = {
    "title", "session_type", "created_at", "duration_seconds",
    "status", "progress", "progress_message", "audio_path",
    "audio_format", "transcript", "language_detected", "notes_json",
    "output_language", "pdf_path", "error_message",
    "recording_mode", "has_video", "video_path", "file_size",
    "video_url", "analysis_type", "video_analysis_json", "user_id"
}

def update_session(session_id: str, updates: Dict[str, Any]):
    conn = get_connection()
    cursor = conn.cursor()
    fields = []
    values = []
    for k, v in updates.items():
        if k == "notes" and isinstance(v, (dict, list)):
            fields.append("notes_json = ?")
            values.append(json.dumps(v, ensure_ascii=False))
        elif k == "video_analysis" and isinstance(v, (dict, list)):
            fields.append("video_analysis_json = ?")
            values.append(json.dumps(v, ensure_ascii=False))
        elif k not in ("notes", "video_analysis") and k in ALLOWED_UPDATE_COLUMNS:
            fields.append(f"{k} = ?")
            if isinstance(v, (dict, list)):
                values.append(json.dumps(v, ensure_ascii=False))
            else:
                values.append(v)
    if not fields:
        conn.close()
        return
    values.append(session_id)
    cursor.execute(f"UPDATE sessions SET {', '.join(fields)} WHERE id = ?", values)
    conn.commit()
    conn.close()

def delete_session(session_id: str, user_id: Optional[str] = None) -> bool:
    session = get_session(session_id, user_id=user_id)
    if not session:
        return False
    # Remove files
    if session.get("audio_path") and os.path.exists(session["audio_path"]):
        try:
            os.remove(session["audio_path"])
        except Exception:
            pass
    if session.get("video_path") and os.path.exists(session["video_path"]) and session.get("video_path") != session.get("audio_path"):
        try:
            os.remove(session["video_path"])
        except Exception:
            pass
    if session.get("pdf_path") and os.path.exists(session["pdf_path"]):
        try:
            os.remove(session["pdf_path"])
        except Exception:
            pass
    # Remove extracted video frames
    frames_dir = os.path.join(os.path.dirname(__file__), "storage", "frames", session_id)
    if os.path.exists(frames_dir):
        try:
            shutil.rmtree(frames_dir, ignore_errors=True)
        except Exception:
            pass
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
    conn.commit()
    conn.close()
    return True

def recover_interrupted_sessions() -> int:
    """Finds sessions left in 'processing' state (e.g. from an abrupt server restart) and resets them to 'interrupted'."""
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE sessions 
        SET status = 'interrupted',
            progress_message = 'Processing was interrupted by a system restart. Tap to retry.'
        WHERE status = 'processing'
    """)
    count = cursor.rowcount
    conn.commit()
    conn.close()
    return count

def get_all_settings() -> Dict[str, str]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT key, value FROM settings")
    rows = cursor.fetchall()
    conn.close()
    return {r["key"]: r["value"] for r in rows}

def set_setting(key: str, value: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (key, value))
    conn.commit()
    conn.close()
