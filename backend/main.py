import os
import uuid
import asyncio
from datetime import datetime
from typing import Dict, Any, Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import database
import ai_service
import pdf_service

# Initialize database
database.init_db()

app = FastAPI(
    title="AI Learning & Meeting Assistant API",
    description="Backend API for real-time voice recording, multilingual AI analysis, structured note taking, and PDF generation.",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

STORAGE_DIR = os.path.join(os.path.dirname(__file__), "storage")
RECORDINGS_DIR = os.path.join(STORAGE_DIR, "recordings")
PDFS_DIR = os.path.join(STORAGE_DIR, "pdfs")

os.makedirs(RECORDINGS_DIR, exist_ok=True)
os.makedirs(PDFS_DIR, exist_ok=True)

class SessionCreate(BaseModel):
    title: Optional[str] = "New Recording"
    session_type: Optional[str] = "general"

class SettingsUpdate(BaseModel):
    gemini_api_key: Optional[str] = None
    gemini_model: Optional[str] = None
    default_output_language: Optional[str] = "original"
    theme: Optional[str] = "system"

class TranslateRequest(BaseModel):
    target_language: str

@app.get("/api/health")
def health_check():
    gemini_configured = bool(ai_service.get_gemini_client())
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "gemini_configured": gemini_configured,
        "model": ai_service.get_model_name()
    }

@app.get("/api/settings")
def get_settings():
    db_settings = database.get_all_settings()
    api_key = db_settings.get("GEMINI_API_KEY") or os.getenv("GEMINI_API_KEY", "")
    masked_key = f"{api_key[:6]}...{api_key[-4:]}" if len(api_key) > 10 else ("Configured" if api_key else "")
    return {
        "gemini_api_key_configured": bool(api_key),
        "gemini_api_key_masked": masked_key,
        "gemini_model": db_settings.get("GEMINI_MODEL") or os.getenv("GEMINI_MODEL", "gemini-3.8-flash"),
        "default_output_language": db_settings.get("default_output_language", "original"),
        "theme": db_settings.get("theme", "system")
    }

@app.post("/api/settings")
def update_settings(settings: SettingsUpdate):
    if settings.gemini_api_key:
        database.set_setting("GEMINI_API_KEY", settings.gemini_api_key.strip())
    if settings.gemini_model:
        database.set_setting("GEMINI_MODEL", settings.gemini_model.strip())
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
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session

@app.post("/api/sessions")
def create_session(payload: SessionCreate):
    session_id = str(uuid.uuid4())
    session_data = {
        "id": session_id,
        "title": payload.title or f"Recording {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        "session_type": payload.session_type or "general",
        "created_at": datetime.now().isoformat(),
        "status": "recording",
        "progress": 0,
        "progress_message": "Ready to record"
    }
    created = database.create_session(session_data)
    return created

@app.post("/api/sessions/{session_id}/audio")
async def upload_audio(
    session_id: str,
    file: UploadFile = File(...),
    duration_seconds: float = Form(0.0)
):
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    ext = "webm"
    if file.filename and "." in file.filename:
        ext = file.filename.rsplit(".", 1)[1].lower()

    audio_path = os.path.join(RECORDINGS_DIR, f"{session_id}.{ext}")
    
    with open(audio_path, "wb") as buffer:
        content = await file.read()
        buffer.write(content)

    database.update_session(session_id, {
        "audio_path": audio_path,
        "audio_format": ext,
        "duration_seconds": duration_seconds,
        "status": "recorded",
        "progress": 0,
        "progress_message": "Audio saved. Ready for AI processing."
    })

    return {
        "message": "Audio saved successfully",
        "session_id": session_id,
        "file_size": len(content),
        "duration_seconds": duration_seconds
    }

@app.post("/api/sessions/{session_id}/audio-chunk")
async def upload_audio_chunk(
    session_id: str,
    chunk_index: int = Form(...),
    chunk_file: UploadFile = File(...)
):
    """
    Append continuous audio chunks during long recordings to ensure zero data loss.
    """
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    audio_path = os.path.join(RECORDINGS_DIR, f"{session_id}.webm")
    
    # Append mode for streaming chunks
    mode = "wb" if chunk_index == 0 else "ab"
    with open(audio_path, mode) as buffer:
        content = await chunk_file.read()
        buffer.write(content)

    database.update_session(session_id, {
        "audio_path": audio_path,
        "audio_format": "webm",
        "status": "recording"
    })

    return {"status": "chunk_saved", "chunk_index": chunk_index}

def run_ai_processing_task(session_id: str, audio_path: str, mime_type: str):
    try:
        ai_service.process_audio_session(session_id, audio_path, mime_type)
    except Exception as e:
        database.update_session(session_id, {
            "status": "error",
            "progress": 0,
            "error_message": str(e),
            "progress_message": f"Processing failed: {str(e)}"
        })

@app.post("/api/sessions/{session_id}/process")
async def process_session(session_id: str, background_tasks: BackgroundTasks):
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    audio_path = session.get("audio_path")
    if not audio_path or not os.path.exists(audio_path):
        raise HTTPException(status_code=400, detail="No recorded audio file found for this session")

    ext = session.get("audio_format", "webm")
    mime_map = {
        "webm": "audio/webm",
        "wav": "audio/wav",
        "mp3": "audio/mp3",
        "ogg": "audio/ogg",
        "m4a": "audio/mp4"
    }
    mime_type = mime_map.get(ext, "audio/webm")

    database.update_session(session_id, {
        "status": "processing",
        "progress": 5,
        "progress_message": "Initializing AI session processor...",
        "error_message": None
    })

    background_tasks.add_task(run_ai_processing_task, session_id, audio_path, mime_type)

    return {
        "message": "AI processing started",
        "session_id": session_id,
        "status": "processing"
    }

@app.post("/api/sessions/{session_id}/translate")
async def translate_notes(session_id: str, payload: TranslateRequest):
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    try:
        translated = ai_service.translate_session_notes(session_id, payload.target_language)
        return {"message": "Notes updated in requested language", "notes": translated}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/sessions/{session_id}/generate-pdf")
async def generate_pdf(session_id: str):
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.get("notes"):
        raise HTTPException(status_code=400, detail="Cannot generate PDF without completed notes")

    try:
        pdf_path = pdf_service.generate_session_pdf(session_id)
        return {
            "message": "PDF generated successfully",
            "pdf_url": f"/api/sessions/{session_id}/pdf",
            "pdf_path": pdf_path
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")

@app.get("/api/sessions/{session_id}/pdf")
async def download_pdf(session_id: str):
    session = database.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    pdf_path = session.get("pdf_path")
    if not pdf_path or not os.path.exists(pdf_path):
        # Generate on the fly if notes exist
        if session.get("notes"):
            pdf_path = pdf_service.generate_session_pdf(session_id)
        else:
            raise HTTPException(status_code=404, detail="PDF has not been generated yet")

    filename = f"{session.get('title', 'Session-Notes').replace(' ', '_')}.pdf"
    return FileResponse(
        pdf_path,
        media_type="application/pdf",
        filename=filename
    )

@app.delete("/api/sessions/{session_id}")
def delete_session(session_id: str):
    success = database.delete_session(session_id)
    if not success:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"message": "Session deleted successfully"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
