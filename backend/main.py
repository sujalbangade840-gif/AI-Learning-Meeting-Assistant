import os
import uuid
import asyncio
import threading
import re
from datetime import datetime
from typing import Dict, Any, Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

import database
import hardware_probe
import local_asr
import local_llm
import offline_pipeline
import pdf_service

# Initialize database and recover interrupted jobs
database.init_db()
recovered_jobs = database.recover_interrupted_sessions()
if recovered_jobs > 0:
    print(f"[Startup] Recovered {recovered_jobs} interrupted processing sessions.")

# Concurrency lock to prevent GPU VRAM contention
PIPELINE_LOCK = threading.Lock()

app = FastAPI(
    title="AI Learning & Meeting Assistant (Offline-First)",
    description="100% Local AI-Powered Assistant for Audio Transcription, Intelligent Notes, and PDF Generation.",
    version="2.0.0"
)

# Security headers middleware
@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response

# Standard CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

STORAGE_DIR = os.path.join(os.path.dirname(__file__), "storage")
RECORDINGS_DIR = os.path.join(STORAGE_DIR, "recordings")
PDFS_DIR = os.path.join(STORAGE_DIR, "pdfs")

os.makedirs(RECORDINGS_DIR, exist_ok=True)
os.makedirs(PDFS_DIR, exist_ok=True)

SAFE_UUID_REGEX = re.compile(r"^[a-zA-Z0-9_\-]+$")
ALLOWED_AUDIO_EXTS = {"webm", "mp4", "mkv", "wav", "mp3", "ogg", "m4a", "flac"}
MAX_AUDIO_SIZE_BYTES = 500 * 1024 * 1024 # 500 MB max total
MAX_CHUNK_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB max per streaming chunk

class SessionCreate(BaseModel):
    title: Optional[str] = "New Recording"
    session_type: Optional[str] = "general"
    recording_mode: Optional[str] = "audio" # "audio", "screen", "screen_audio"

class SettingsUpdate(BaseModel):
    ai_mode: Optional[str] = "offline" # "offline" or "cloud"
    ollama_model: Optional[str] = "qwen2.5:1.5b"
    whisper_model: Optional[str] = "base"
    default_output_language: Optional[str] = "original"
    theme: Optional[str] = "system"

@app.get("/api/health")
def health_check():
    hw = hardware_probe.get_system_hardware_info()
    ollama_status = local_llm.check_ollama_status()
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "offline_first": True,
        "ollama_running": ollama_status["available"],
        "local_models": ollama_status["models"],
        "hardware": {
            "cpu_cores": hw["cpu_cores"],
            "gpu": hw["gpu_name"] or "CPU",
            "vram_mb": hw["vram_mb"],
            "recommended_model": hw["recommended_llm"]
        }
    }

@app.get("/api/hardware")
def get_hardware_info():
    return hardware_probe.get_system_hardware_info()

@app.get("/api/offline-status")
def get_offline_status():
    ollama_status = local_llm.check_ollama_status()
    hw = hardware_probe.get_system_hardware_info()
    return {
        "ollama": ollama_status,
        "hardware": hw,
        "faster_whisper": {
            "available": True,
            "installed_models": ["tiny", "base"]
        }
    }

@app.get("/api/settings")
def get_settings():
    db_settings = database.get_all_settings()
    ollama_status = local_llm.check_ollama_status()
    return {
        "ai_mode": db_settings.get("ai_mode", "offline"),
        "ollama_model": db_settings.get("ollama_model", "qwen2.5:1.5b"),
        "whisper_model": db_settings.get("whisper_model", "base"),
        "available_local_models": ollama_status["models"],
        "ollama_running": ollama_status["available"],
        "default_output_language": db_settings.get("default_output_language", "original"),
        "theme": db_settings.get("theme", "system")
    }

@app.post("/api/settings")
def update_settings(settings: SettingsUpdate):
    if settings.ai_mode:
        database.set_setting("ai_mode", settings.ai_mode.strip())
    if settings.ollama_model:
        database.set_setting("ollama_model", settings.ollama_model.strip())
    if settings.whisper_model:
        database.set_setting("whisper_model", settings.whisper_model.strip())
    if settings.default_output_language:
        database.set_setting("default_output_language", settings.default_output_language.strip())
    if settings.theme:
        database.set_setting("theme", settings.theme.strip())
    return {"message": "Settings updated successfully"}

@app.get("/api/sessions")
def list_sessions():
    sessions = database.list_sessions()
    return {"sessions": sessions}

@app.get("/api/sessions/{session_id}")
def get_session(session_id: str):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID format")
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session

@app.post("/api/sessions")
def create_session(payload: SessionCreate):
    session_id = str(uuid.uuid4())
    rec_mode = payload.recording_mode or "audio"
    has_vid = 1 if rec_mode in ("screen", "screen_audio") else 0
    session_data = {
        "id": session_id,
        "title": payload.title or f"Recording {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        "session_type": payload.session_type or "general",
        "created_at": datetime.now().isoformat(),
        "status": "recording",
        "progress": 0,
        "progress_message": "Ready to record",
        "recording_mode": rec_mode,
        "has_video": has_vid
    }
    created = database.create_session(session_data)
    return created

@app.post("/api/sessions/{session_id}/audio")
async def upload_audio(
    session_id: str,
    file: UploadFile = File(...),
    duration_seconds: float = Form(0.0)
):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    ext = "webm"
    if file.filename and "." in file.filename:
        ext = file.filename.rsplit(".", 1)[1].lower()
    if ext not in ALLOWED_AUDIO_EXTS:
        raise HTTPException(status_code=400, detail=f"Unsupported audio format: {ext}")

    audio_path = os.path.join(RECORDINGS_DIR, f"{session_id}.{ext}")
    content = await file.read()
    if len(content) > MAX_AUDIO_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="Audio file exceeds 500MB size limit")

    with open(audio_path, "wb") as buffer:
        buffer.write(content)

    is_video = ext in {"webm", "mp4", "mkv"} and session.get("recording_mode") in ("screen", "screen_audio")
    database.update_session(session_id, {
        "audio_path": audio_path,
        "video_path": audio_path if is_video else None,
        "has_video": 1 if is_video else 0,
        "audio_format": ext,
        "duration_seconds": duration_seconds,
        "file_size": len(content),
        "status": "recorded",
        "progress": 0,
        "progress_message": "Media safely saved locally."
    })

    return {
        "message": "Media saved successfully",
        "session_id": session_id,
        "file_size": len(content),
        "duration_seconds": duration_seconds,
        "has_video": is_video
    }

@app.get("/api/sessions/{session_id}/video")
def get_session_video(session_id: str):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    video_path = session.get("video_path") or session.get("audio_path")
    if not video_path or not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video recording not found")
    return FileResponse(video_path, media_type="video/webm")

@app.post("/api/sessions/{session_id}/audio-chunk")
async def upload_audio_chunk(
    session_id: str,
    chunk_index: int = Form(...),
    chunk_file: UploadFile = File(...)
):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    audio_path = os.path.join(RECORDINGS_DIR, f"{session_id}.webm")
    content = await chunk_file.read()
    if len(content) > MAX_CHUNK_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="Audio chunk exceeds 50MB limit")

    existing_size = os.path.getsize(audio_path) if os.path.exists(audio_path) and chunk_index > 0 else 0
    if existing_size + len(content) > MAX_AUDIO_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="Total recording size exceeds 500MB limit")

    mode = "wb" if chunk_index == 0 else "ab"
    with open(audio_path, mode) as buffer:
        buffer.write(content)

    database.update_session(session_id, {
        "audio_path": audio_path,
        "audio_format": "webm",
        "status": "recording"
    })

    return {"status": "chunk_saved", "chunk_index": chunk_index}

def run_offline_background_task(session_id: str, audio_path: str):
    with PIPELINE_LOCK:
        try:
            offline_pipeline.run_offline_session_processing(session_id, audio_path)
        except Exception as e:
            database.update_session(session_id, {
                "status": "error",
                "progress": 0,
                "error_message": str(e),
                "progress_message": f"Processing failed: {str(e)}"
            })

@app.post("/api/sessions/{session_id}/retry")
async def retry_session(session_id: str, background_tasks: BackgroundTasks):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    audio_path = session.get("audio_path")
    if not audio_path or not os.path.exists(audio_path):
        raise HTTPException(status_code=400, detail="Audio file not found for retry")

    database.update_session(session_id, {
        "status": "processing",
        "progress": 5,
        "progress_message": "Retrying 100% offline intelligence engine...",
        "error_message": None
    })
    background_tasks.add_task(run_offline_background_task, session_id, audio_path)
    return {"message": "Processing retried", "session_id": session_id, "status": "processing"}

@app.post("/api/sessions/{session_id}/process")
async def process_session(session_id: str, background_tasks: BackgroundTasks):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    audio_path = session.get("audio_path")
    if not audio_path or not os.path.exists(audio_path):
        raise HTTPException(status_code=400, detail="No recorded audio file found for this session")

    # If already processing, prevent duplicate triggers
    if session.get("status") == "processing":
        return {"message": "Session is already processing", "session_id": session_id}

    database.update_session(session_id, {
        "status": "processing",
        "progress": 5,
        "progress_message": "Initializing 100% offline intelligence engine...",
        "error_message": None
    })

    background_tasks.add_task(run_offline_background_task, session_id, audio_path)

    return {
        "message": "Offline processing initiated",
        "session_id": session_id,
        "status": "processing"
    }

@app.post("/api/sessions/{session_id}/generate-pdf")
async def generate_pdf(session_id: str):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.get("notes"):
        raise HTTPException(status_code=400, detail="Cannot generate PDF without completed notes")

    try:
        pdf_path = pdf_service.generate_session_pdf(session_id)
        return {
            "message": "Offline PDF generated successfully",
            "pdf_url": f"/api/sessions/{session_id}/pdf",
            "pdf_path": pdf_path
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")

@app.get("/api/sessions/{session_id}/pdf")
async def download_pdf(session_id: str):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    pdf_path = session.get("pdf_path")
    if not pdf_path or not os.path.exists(pdf_path):
        if session.get("notes"):
            pdf_path = pdf_service.generate_session_pdf(session_id)
        else:
            raise HTTPException(status_code=404, detail="PDF has not been generated yet")

    safe_title = re.sub(r"[^a-zA-Z0-9_\-]", "_", session.get("title", "Session_Notes"))
    filename = f"{safe_title}.pdf"
    return FileResponse(
        pdf_path,
        media_type="application/pdf",
        filename=filename
    )

@app.delete("/api/sessions/{session_id}")
def delete_session(session_id: str):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")
    success = database.delete_session(session_id)
    if not success:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"message": "Session deleted successfully"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
