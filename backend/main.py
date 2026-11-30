import os
import uuid
import asyncio
import threading
import re
import logging
from datetime import datetime
from typing import Dict, Any, Optional

logger = logging.getLogger("main")
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks, Header, Query, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

import database
import hardware_probe
import local_asr
import local_llm
import offline_pipeline
import pdf_service
import video_url_service
import video_vision_service
import video_intelligence
import video_pipeline
import unified_engine
import security_guard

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

# Comprehensive Production Security Headers Middleware
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Permissions-Policy"] = "camera=(), geolocation=(), payment=(), usb=()"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob: https:; "
        "media-src 'self' blob:; "
        "connect-src 'self' https: http:; "
        "font-src 'self' data:; "
        "frame-ancestors 'none';"
    )
    return response

# Configurable CORS Policy
raw_origins = os.getenv("CORS_ALLOWED_ORIGINS", "").strip()
if raw_origins:
    cors_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
else:
    cors_origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

STORAGE_DIR = os.path.join(os.path.dirname(__file__), "storage")
RECORDINGS_DIR = os.path.join(STORAGE_DIR, "recordings")
PDFS_DIR = os.path.join(STORAGE_DIR, "pdfs")
FRAMES_DIR = os.path.join(STORAGE_DIR, "frames")

os.makedirs(RECORDINGS_DIR, exist_ok=True)
os.makedirs(PDFS_DIR, exist_ok=True)
os.makedirs(FRAMES_DIR, exist_ok=True)

SAFE_UUID_REGEX = re.compile(r"^[a-zA-Z0-9_\-]+$")
ALLOWED_AUDIO_EXTS = {"webm", "mp4", "mkv", "wav", "mp3", "ogg", "m4a", "flac"}
ALLOWED_VIDEO_EXTS = {"mp4", "mov", "webm", "mkv"}
MAX_AUDIO_SIZE_BYTES = 500 * 1024 * 1024 # 500 MB max total
MAX_CHUNK_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB max per streaming chunk

class VideoLinkRequest(BaseModel):
    url: str
    language: Optional[str] = "English"

class TranslateRequest(BaseModel):
    language: str

class SessionCreate(BaseModel):
    title: Optional[str] = "New Recording"
    session_type: Optional[str] = "general"
    recording_mode: Optional[str] = "audio" # "audio", "screen", "screen_audio"

class SessionUpdate(BaseModel):
    title: Optional[str] = None
    session_type: Optional[str] = None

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
def update_settings(
    settings: SettingsUpdate,
    request: Request,
    x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key")
):
    security_guard.check_rate_limit(request, is_heavy=False)
    security_guard.verify_admin_authorization(request, x_admin_key)
    validated = security_guard.validate_settings_input(settings.model_dump())
    for k, v in validated.items():
        database.set_setting(k, v)
    return {"message": "Settings updated successfully"}

@app.get("/api/sessions")
def list_sessions(
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=False)
    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    sessions = database.list_sessions(user_id=eff_user)
    return {"sessions": sessions}

@app.get("/api/sessions/{session_id}")
def get_session(
    session_id: str,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=False)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID format")
    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session

@app.post("/api/sessions")
def create_session(
    payload: SessionCreate,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=False)
    session_id = str(uuid.uuid4())
    rec_mode = payload.recording_mode or "audio"
    has_vid = 1 if rec_mode in ("screen", "screen_audio") else 0
    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    clean_title = re.sub(r"[<>\"']", "", (payload.title or f"Recording {datetime.now().strftime('%Y-%m-%d %H:%M')}").strip())[:120]
    session_data = {
        "id": session_id,
        "title": clean_title,
        "session_type": payload.session_type or "general",
        "created_at": datetime.now().isoformat(),
        "status": "recording",
        "progress": 0,
        "progress_message": "Ready to record",
        "recording_mode": rec_mode,
        "has_video": has_vid,
        "user_id": eff_user
    }
    created = database.create_session(session_data)
    return created

@app.post("/api/sessions/{session_id}/audio")
@app.post("/api/sessions/{session_id}/upload")
async def upload_audio(
    session_id: str,
    request: Request,
    file: UploadFile = File(...),
    duration_seconds: float = Form(0.0),
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=True)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    ext = "webm"
    if file.filename and "." in file.filename:
        ext = file.filename.rsplit(".", 1)[1].lower()
    if ext not in ALLOWED_AUDIO_EXTS:
        raise HTTPException(status_code=400, detail=f"Unsupported audio format: {ext}")

    audio_path = os.path.join(RECORDINGS_DIR, f"{session_id}.{ext}")

    # Read leading bytes for magic-byte integrity check
    initial_chunk = await file.read(4096)
    if not initial_chunk:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    is_valid_magic, magic_msg = security_guard.validate_media_magic_bytes(initial_chunk, ext)
    if not is_valid_magic:
        raise HTTPException(
            status_code=400,
            detail=f"Security rejection: {magic_msg}. File content does not match declared extension .{ext}"
        )

    # Stream write in chunks to prevent OOM
    total_bytes = len(initial_chunk)
    with open(audio_path, "wb") as buffer:
        buffer.write(initial_chunk)
        while chunk := await file.read(1024 * 1024):
            total_bytes += len(chunk)
            if total_bytes > MAX_AUDIO_SIZE_BYTES:
                buffer.close()
                if os.path.exists(audio_path):
                    os.remove(audio_path)
                raise HTTPException(status_code=413, detail="Audio file exceeds 500MB size limit")
            buffer.write(chunk)

    is_video = ext in {"webm", "mp4", "mkv"} and session.get("recording_mode") in ("screen", "screen_audio")
    database.update_session(session_id, {
        "audio_path": audio_path,
        "video_path": audio_path if is_video else None,
        "has_video": 1 if is_video else 0,
        "audio_format": ext,
        "duration_seconds": duration_seconds,
        "file_size": total_bytes,
        "status": "recorded",
        "progress": 0,
        "progress_message": "Media safely saved locally."
    })

    return {
        "message": "Media saved successfully",
        "session_id": session_id,
        "file_size": total_bytes,
        "duration_seconds": duration_seconds,
        "has_video": is_video
    }

@app.post("/api/sessions/{session_id}/audio-chunk")
@app.post("/api/sessions/{session_id}/chunk")
async def upload_audio_chunk(
    session_id: str,
    request: Request,
    chunk_index: int = Form(...),
    chunk_file: UploadFile = File(...),
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    audio_path = os.path.join(RECORDINGS_DIR, f"{session_id}.webm")
    content = await chunk_file.read()
    if len(content) > MAX_CHUNK_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="Audio chunk exceeds 50MB limit")

    # Magic byte check on first chunk of webm
    if chunk_index == 0 and len(content) >= 4:
        is_valid_magic, magic_msg = security_guard.validate_media_magic_bytes(content[:64], "webm")
        if not is_valid_magic:
            raise HTTPException(
                status_code=400,
                detail=f"Security rejection: {magic_msg}. Chunk is not a valid WebM container."
            )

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

    database.update_session(session_id, {
        "audio_path": audio_path,
        "audio_format": "webm",
        "status": "recording"
    })

    return {"status": "chunk_saved", "chunk_index": chunk_index}

def run_unified_background_task(
    session_id: str,
    input_source: str, # "audio_recording" | "screen_recording" | "video_upload" | "video_url"
    target_language: str = "English"
):
    with PIPELINE_LOCK:
        try:
            unified_engine.run_unified_processing_pipeline(
                session_id=session_id,
                input_source=input_source,
                target_language=target_language
            )
        except Exception as e:
            print(f"[Error] Unified processing failed for {session_id}: {e}")
            database.update_session(session_id, {
                "status": "error",
                "progress": 0,
                "error_message": str(e),
                "progress_message": f"Processing failed: {str(e)}"
            })

def run_offline_background_task(session_id: str, audio_path: str):
    session = database.get_session(session_id) or {}
    is_screen = session.get("recording_mode") in ("screen", "screen_audio") or session.get("has_video")
    src = "screen_recording" if is_screen else "audio_recording"
    db_default_lang = database.get_setting("default_output_language", "English")
    target_lang = session.get("output_language")
    if not target_lang or target_lang.lower() in ("original", "auto"):
        target_lang = db_default_lang if db_default_lang and db_default_lang.lower() not in ("original", "auto") else "English"
    run_unified_background_task(session_id, src, target_language=target_lang)

def run_video_background_task(
    session_id: str,
    video_path: Optional[str] = None,
    video_url: Optional[str] = None,
    is_url: bool = False,
    target_language: str = "English"
):
    src = "video_url" if is_url else "video_upload"
    run_unified_background_task(session_id, src, target_language=target_language)

@app.post("/api/sessions/{session_id}/retry")
async def retry_session(
    session_id: str,
    background_tasks: BackgroundTasks,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=True)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    audio_path = session.get("audio_path")
    video_url = session.get("video_url")
    is_video = session.get("analysis_type") == "video" or session.get("has_video")
    rec_mode = session.get("recording_mode", "")

    if not audio_path and not video_url:
        raise HTTPException(status_code=400, detail="No media or URL found for retry")

    if video_url:
        input_source = "video_url"
    elif is_video and rec_mode in ("screen", "screen_audio"):
        input_source = "screen_recording"
    elif is_video:
        input_source = "video_upload"
    else:
        input_source = "audio_recording"

    target_lang = session.get("output_language", "English")

    database.update_session(session_id, {
        "status": "processing",
        "progress": 5,
        "progress_message": f"Retrying unified intelligence engine ({input_source.replace('_', ' ')})...",
        "error_message": None
    })

    background_tasks.add_task(
        run_unified_background_task,
        session_id=session_id,
        input_source=input_source,
        target_language=target_lang
    )

    return {"message": "Processing retried", "session_id": session_id, "input_source": input_source, "status": "processing"}

@app.post("/api/sessions/{session_id}/process")
async def process_session(
    session_id: str,
    background_tasks: BackgroundTasks,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=True)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    audio_path = session.get("audio_path")
    if not audio_path or not os.path.exists(audio_path):
        raise HTTPException(status_code=400, detail="No recorded media file found for this session")

    # If already processing, prevent duplicate triggers
    if session.get("status") == "processing":
        return {"message": "Session is already processing", "session_id": session_id}

    is_screen = session.get("recording_mode") in ("screen", "screen_audio") or session.get("has_video")
    input_source = "screen_recording" if is_screen else "audio_recording"
    target_lang = session.get("output_language", "English")

    database.update_session(session_id, {
        "status": "processing",
        "progress": 5,
        "progress_message": f"Initializing unified intelligence engine ({input_source.replace('_', ' ')})...",
        "error_message": None
    })

    background_tasks.add_task(
        run_unified_background_task,
        session_id=session_id,
        input_source=input_source,
        target_language=target_lang
    )

    return {
        "message": "Unified processing initiated",
        "session_id": session_id,
        "input_source": input_source,
        "status": "processing"
    }

@app.post("/api/sessions/{session_id}/generate-pdf")
@app.post("/api/sessions/{session_id}/pdf")
async def generate_pdf(
    session_id: str,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=True)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.get("notes") and not session.get("video_analysis"):
        raise HTTPException(status_code=400, detail="Cannot generate PDF without completed notes or video analysis")

    try:
        pdf_path = pdf_service.generate_session_pdf(session_id, force_regenerate=True)
        database.update_session(session_id, {"pdf_path": pdf_path})
        return {
            "message": "Offline PDF generated successfully",
            "pdf_url": f"/api/sessions/{session_id}/pdf",
            "pdf_path": pdf_path
        }
    except Exception as e:
        logger.error(f"PDF generation failed for session {session_id}: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed due to an internal rendering error.")

@app.get("/api/sessions/{session_id}/pdf")
async def download_pdf(
    session_id: str,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=False)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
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

@app.patch("/api/sessions/{session_id}")
def update_session_meta(
    session_id: str,
    payload: SessionUpdate,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id")
):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID format")
    session = database.get_session(session_id, user_id=x_user_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    updates = {}
    if payload.title is not None:
        clean_title = re.sub(r"[<>\"']", "", payload.title.strip())[:120]
        if clean_title:
            updates["title"] = clean_title
    if payload.session_type is not None:
        updates["session_type"] = payload.session_type.strip()[:40]
    
    if updates:
        database.update_session(session_id, updates)
    return database.get_session(session_id)

@app.delete("/api/sessions/{session_id}")
def delete_session(session_id: str, x_user_id: Optional[str] = Header(None, alias="X-User-Id")):
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID format")
    success = database.delete_session(session_id, user_id=x_user_id)
    if not success:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"message": "Session deleted successfully"}

@app.post("/api/sessions/{session_id}/translate")
async def translate_session(
    session_id: str,
    request: TranslateRequest,
    req_obj: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(req_obj, is_heavy=True)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")
    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    target_lang = (request.language or "English").strip()
    current_va = session.get("video_analysis")
    current_notes = session.get("notes")

    # If video_analysis is corrupt or missing standard keys, reconstruct from notes first
    if (not current_va or not current_va.get("video_overview")) and current_notes:
        try:
            _, current_va = unified_engine.adapt_to_unified_session_format(
                raw_ai=current_notes,
                session=session,
                classification=current_notes.get("classification", {"category": session.get("session_type", "college_lecture")}),
                keyframes=current_notes.get("visual_keyframes", []),
                segments=current_notes.get("segments", []),
                full_transcript=current_notes.get("full_transcript", session.get("transcript", "")),
                target_language=session.get("output_language", "English"),
                detected_language=current_notes.get("detected_language", "English")
            )
        except Exception as e:
            logger.warning(f"Failed to reconstruct video_analysis from notes: {e}")

    translated_va = None
    if current_va and current_va.get("video_overview"):
        translated_va = video_intelligence.translate_video_analysis(current_va, target_language=target_lang)

    translated_notes = None
    if current_notes:
        import copy
        translated_notes = copy.deepcopy(current_notes)
        if translated_va and translated_va.get("video_overview"):
            translated_notes["session_title"] = translated_va["video_overview"].get("title", translated_notes.get("session_title"))
            translated_notes["transcript_summary"] = translated_va.get("detailed_summary", {}).get("short_summary", translated_notes.get("transcript_summary"))
            translated_notes["output_language"] = target_lang
            if translated_va.get("detailed_summary", {}).get("key_takeaways"):
                translated_notes["key_takeaways"] = translated_va["detailed_summary"]["key_takeaways"]
            if translated_va.get("detailed_summary", {}).get("important_points"):
                translated_notes["revision_notes"] = translated_va["detailed_summary"]["important_points"]
            
            tr_topics = translated_va.get("detailed_summary", {}).get("topic_wise_summary", [])
            for i, tr_t in enumerate(tr_topics):
                if i < len(translated_notes.get("detailed_notes", [])):
                    if tr_t.get("title"): translated_notes["detailed_notes"][i]["title"] = tr_t["title"]
                    if tr_t.get("content"): translated_notes["detailed_notes"][i]["content"] = tr_t["content"]

            tr_defs = translated_va.get("learning_content", {}).get("definitions", [])
            for i, tr_d in enumerate(tr_defs):
                if i < len(translated_notes.get("definitions", [])):
                    if tr_d.get("term"): translated_notes["definitions"][i]["term"] = tr_d["term"]
                    if tr_d.get("definition"): translated_notes["definitions"][i]["definition"] = tr_d["definition"]
        else:
            translated_notes["output_language"] = target_lang

    updates = {"output_language": target_lang}
    if translated_va:
        updates["video_analysis"] = translated_va
    if translated_notes:
        updates["notes"] = translated_notes
        if translated_notes.get("session_title"):
            updates["title"] = translated_notes["session_title"]

    database.update_session(session_id, updates)

    try:
        pdf_service.generate_session_pdf(session_id, force_regenerate=True)
    except Exception as e:
        logger.warning(f"PDF regeneration on translate failed: {e}")

    return {
        "session_id": session_id,
        "output_language": target_lang,
        "video_analysis": translated_va or session.get("video_analysis"),
        "notes": translated_notes or session.get("notes")
    }

# ==========================================
# AI Video Analyzer Endpoints
# ==========================================

@app.post("/api/video/upload")
async def upload_video(
    background_tasks: BackgroundTasks,
    request: Request,
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    language: Optional[str] = Form("English"),
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Form(None)
):
    security_guard.check_rate_limit(request, is_heavy=True)
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED_VIDEO_EXTS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported video format: .{ext}. Allowed formats: {', '.join(sorted(ALLOWED_VIDEO_EXTS))}"
        )

    # Magic byte verification on initial bytes
    initial_chunk = await file.read(4096)
    if not initial_chunk:
        raise HTTPException(status_code=400, detail="Uploaded video file is empty")

    is_valid_magic, magic_msg = security_guard.validate_media_magic_bytes(initial_chunk, ext)
    if not is_valid_magic:
        raise HTTPException(
            status_code=400,
            detail=f"Security rejection: {magic_msg}. File content does not match declared extension .{ext}"
        )

    session_id = str(uuid.uuid4())
    video_filename = f"{session_id}.{ext}"
    video_path = os.path.join(RECORDINGS_DIR, video_filename)

    total_bytes = len(initial_chunk)
    try:
        with open(video_path, "wb") as buffer:
            buffer.write(initial_chunk)
            while chunk := await file.read(1024 * 1024):  # 1MB chunks
                total_bytes += len(chunk)
                if total_bytes > MAX_AUDIO_SIZE_BYTES:
                    buffer.close()
                    if os.path.exists(video_path):
                        os.remove(video_path)
                    raise HTTPException(status_code=413, detail="Video exceeds 500MB size limit")
                buffer.write(chunk)
    except HTTPException:
        raise
    except Exception as e:
        if os.path.exists(video_path):
            os.remove(video_path)
        logger.error(f"Failed to save video: {e}")
        raise HTTPException(status_code=500, detail="Failed to save video media securely.")

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    clean_title = re.sub(r"[<>\"']", "", (title or file.filename or "Video Upload").strip())[:120]
    target_lang = (language or "English").strip()
    session_data = {
        "id": session_id,
        "title": clean_title,
        "session_type": "video_analyzer",
        "recording_mode": "video",
        "audio_path": video_path,
        "video_path": video_path,
        "audio_format": ext,
        "file_size": total_bytes,
        "status": "processing",
        "progress": 5,
        "progress_message": "Video uploaded successfully. Initializing video pipeline...",
        "analysis_type": "video",
        "output_language": target_lang,
        "user_id": eff_user
    }
    database.create_session(session_data)

    background_tasks.add_task(
        run_video_background_task,
        session_id=session_id,
        video_path=video_path,
        is_url=False,
        target_language=target_lang
    )

    return {
        "session_id": session_id,
        "status": "processing",
        "title": clean_title,
        "file_size": total_bytes
    }

@app.post("/api/video/analyze-link")
async def analyze_video_link(
    request: VideoLinkRequest,
    req_obj: Request,
    background_tasks: BackgroundTasks,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(req_obj, is_heavy=True)
    url = (request.url or "").strip()
    if not url:
        raise HTTPException(status_code=400, detail="Video URL is required")

    # SSRF Protection Check
    is_safe, error_msg = video_url_service.validate_url_ssrf(url)
    if not is_safe:
        raise HTTPException(
            status_code=400,
            detail=f"URL access rejected: {error_msg}. Please download the video and upload it directly."
        )

    # Fetch preliminary metadata safely
    meta = video_url_service.get_video_metadata(url)
    title = re.sub(r"[<>\"']", "", (meta.get("title") or "Online Video").strip())[:120]
    duration = meta.get("duration") or 0

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    target_lang = (request.language or "English").strip()
    session_id = str(uuid.uuid4())
    session_data = {
        "id": session_id,
        "title": title,
        "session_type": "video_analyzer",
        "recording_mode": "video",
        "video_url": url,
        "duration": duration,
        "status": "processing",
        "progress": 5,
        "progress_message": "Video URL validated. Queueing secure download & analysis...",
        "analysis_type": "video",
        "output_language": target_lang,
        "user_id": eff_user
    }
    database.create_session(session_data)

    background_tasks.add_task(
        run_video_background_task,
        session_id=session_id,
        video_url=url,
        is_url=True,
        target_language=target_lang
    )

    return {
        "session_id": session_id,
        "status": "processing",
        "title": title,
        "metadata": meta
    }

@app.get("/api/sessions/{session_id}/video-analysis")
def get_video_analysis(
    session_id: str,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=False)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")
    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    return {
        "session_id": session_id,
        "status": session.get("status"),
        "progress": session.get("progress", 0),
        "progress_message": session.get("progress_message"),
        "error_message": session.get("error_message"),
        "analysis_type": session.get("analysis_type"),
        "title": session.get("title"),
        "video_url": session.get("video_url"),
        "video_analysis": session.get("video_analysis") or {},
        "transcript": session.get("transcript"),
        "summary": session.get("summary"),
        "notes": session.get("notes"),
        "key_points": session.get("key_points")
    }

@app.get("/api/sessions/{session_id}/frames/{filename}")
def get_session_frame(
    session_id: str,
    filename: str,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=False)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")
    if not re.match(r"^[a-zA-Z0-9_\-\.]+\.(jpg|jpeg|png|webp)$", filename, re.IGNORECASE):
        raise HTTPException(status_code=400, detail="Invalid frame filename")

    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    frame_path = os.path.join(FRAMES_DIR, session_id, filename)
    # Prevent directory traversal attacks
    resolved_path = os.path.abspath(frame_path)
    allowed_dir = os.path.abspath(FRAMES_DIR)
    if not resolved_path.startswith(allowed_dir):
        raise HTTPException(status_code=403, detail="Access denied")

    if not os.path.exists(resolved_path):
        raise HTTPException(status_code=404, detail="Frame not found")

    return FileResponse(resolved_path, media_type="image/jpeg")

@app.get("/api/sessions/{session_id}/video")
def get_session_video(
    session_id: str,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    user_id: Optional[str] = Query(None)
):
    security_guard.check_rate_limit(request, is_heavy=False)
    if not SAFE_UUID_REGEX.match(session_id):
        raise HTTPException(status_code=400, detail="Invalid session ID")
    eff_user = security_guard.resolve_effective_user(x_user_id, user_id)
    session = database.get_session(session_id, user_id=eff_user)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    video_path = session.get("video_path") or session.get("audio_path")
    if not video_path or not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video file not found")

    ext = video_path.rsplit(".", 1)[-1].lower() if "." in video_path else "mp4"
    media_types = {
        "mp4": "video/mp4",
        "webm": "video/webm",
        "mov": "video/quicktime",
        "mkv": "video/x-matroska"
    }
    media_type = media_types.get(ext, "video/mp4")

    return FileResponse(video_path, media_type=media_type)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
