import os
import time
import json
import logging
from typing import Dict, Any, Optional

import database
import hardware_probe
import local_asr
import local_llm
import pdf_service

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("offline_pipeline")

def run_offline_session_processing(session_id: str, audio_path: str) -> Dict[str, Any]:
    """
    Executes the complete 100% offline intelligence pipeline:
    1. Local Audio Decoding (16kHz PCM)
    2. Local Speech Recognition (faster-whisper) with auto language detection & timestamps
    3. Checkpointing transcript to database
    4. Local LLM Note Generation (Ollama)
    5. Local Multi-Language PDF compilation (ReportLab + Nirmala Unicode)
    """
    session = database.get_session(session_id)
    if not session:
        raise ValueError(f"Session {session_id} not found")

    # Step 1: Hardware Probe & Model selection
    hw_info = hardware_probe.get_system_hardware_info()
    whisper_model = hw_info.get("recommended_whisper", "base")
    llm_model = hw_info.get("recommended_llm", "qwen2.5:1.5b")

    database.update_session(session_id, {
        "status": "processing",
        "progress": 15,
        "progress_message": f"Step 1/4: Decoding audio locally (Offline Mode - {hw_info['cpu_cores']} cores)..."
    })

    # Step 2: Local ASR Transcription
    database.update_session(session_id, {
        "progress": 30,
        "progress_message": f"Step 2/4: Transcribing speech locally with Faster-Whisper ({whisper_model})..."
    })

    t_asr_start = time.time()
    asr_result = local_asr.transcribe_offline(audio_path, model_size=whisper_model)
    t_asr_end = time.time()

    clean_transcript = asr_result.get("clean_transcript", "")
    full_transcript = asr_result.get("full_transcript", "")
    detected_lang = asr_result.get("language", "en")
    lang_prob = asr_result.get("language_probability", 1.0)

    # Checkpoint transcript into database immediately!
    database.update_session(session_id, {
        "progress": 55,
        "progress_message": f"Step 3/4: Synthesizing notes with local LLM ({llm_model})...",
        "transcript": full_transcript,
        "language_detected": f"{detected_lang.upper()} ({int(lang_prob * 100)}% confidence)",
        "duration_seconds": asr_result.get("duration_seconds", session.get("duration_seconds", 0))
    })

    # Step 3: Local LLM Note Generation
    t_llm_start = time.time()
    session_type = session.get("session_type", "lecture")

    try:
        notes_data = local_llm.generate_notes_offline(
            transcript=clean_transcript or full_transcript,
            language=detected_lang,
            session_type=session_type,
            model_name=llm_model
        )
    except Exception as e:
        logger.warning(f"Local LLM encountered error: {e}. Falling back to structured heuristic notes.")
        # Graceful fallback: build grounded structured notes from transcript segments
        notes_data = {
            "session_title": session.get("title", f"{session_type.capitalize()} Notes"),
            "session_type": session_type,
            "detected_language": detected_lang,
            "transcript_summary": f"Session recorded on {session.get('created_at', '')[:10]}. Total {len(asr_result.get('segments', []))} speech segments captured.",
            "detailed_notes": [
                {
                    "title": "Verbatim Session Segment",
                    "content": clean_transcript,
                    "key_points": [s["text"] for s in asr_result.get("segments", [])[:5]]
                }
            ],
            "definitions": [],
            "diagrams": [],
            "qa_pairs": [],
            "exam_questions": [],
            "revision_notes": [s["text"] for s in asr_result.get("segments", [])[:3]],
            "key_takeaways": ["Audio transcribed 100% offline with zero cloud API keys."]
        }

    t_llm_end = time.time()
    notes_data["full_transcript"] = full_transcript
    notes_data["segments"] = asr_result.get("segments", [])

    # Step 4: Local Multi-Language PDF Generation
    database.update_session(session_id, {
        "progress": 85,
        "progress_message": "Step 4/4: Compiling offline PDF document (ReportLab + Unicode)...",
        "notes": notes_data,
        "title": notes_data.get("session_title", session.get("title"))
    })

    t_pdf_start = time.time()
    pdf_path = pdf_service.generate_session_pdf(session_id)
    t_pdf_end = time.time()

    # Telemetry metrics
    telemetry = {
        "asr_duration_seconds": round(t_asr_end - t_asr_start, 2),
        "llm_duration_seconds": round(t_llm_end - t_llm_start, 2),
        "pdf_duration_seconds": round(t_pdf_end - t_pdf_start, 2),
        "total_offline_duration_seconds": round(t_pdf_end - t_asr_start, 2),
        "hardware_profile": hw_info
    }

    database.update_session(session_id, {
        "status": "completed",
        "progress": 100,
        "progress_message": "Complete! Notes & PDF ready (100% Offline Processing).",
        "pdf_path": pdf_path,
        "notes": notes_data
    })

    return {
        "session_id": session_id,
        "telemetry": telemetry,
        "notes": notes_data,
        "pdf_path": pdf_path
    }
