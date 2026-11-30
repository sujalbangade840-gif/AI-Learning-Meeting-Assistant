import os
import time
import json
import logging
from typing import Dict, Any, Optional

import database
import hardware_probe
import local_asr
import video_url_service
import video_vision_service
import video_intelligence

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("video_pipeline")

def run_video_analysis_pipeline(
    session_id: str,
    video_path: Optional[str] = None,
    video_url: Optional[str] = None,
    is_url: bool = False,
    target_language: str = "English"
) -> Dict[str, Any]:
    """
    Executes the complete progressive AI Video Analysis pipeline:
    1. Media Acquisition (Direct file or safe SSRF-validated download)
    2. Stream Probe (Audio & Video tracks, resolution, duration)
    3. Multilingual Speech Recognition on GPU (Faster-Whisper CUDA float16)
    4. Keyframe Sampling & Scene Change Classification
    5. Multi-dimensional AI Video Intelligence (Ollama Qwen 2.5)
    6. Progressive Database Checkpoints & Millisecond Performance Telemetry
    """
    t_start_total = time.time()
    timings_ms = {}

    session = database.get_session(session_id)
    if not session:
        raise ValueError(f"Session {session_id} not found")

    # Step 1: Media Acquisition (If URL, download safely)
    target_video_path = video_path
    if is_url and video_url:
        t0_dl = time.time()
        database.update_session(session_id, {
            "status": "processing",
            "progress": 10,
            "progress_message": "Downloading video stream securely..."
        })
        dl_path = os.path.join(os.path.dirname(__file__), "storage", "recordings", f"{session_id}.mp4")
        dl_info = video_url_service.download_video_link(video_url, dl_path, max_size_mb=500)
        target_video_path = dl_path
        timings_ms["download_ms"] = round((time.time() - t0_dl) * 1000, 1)
        
        database.update_session(session_id, {
            "title": dl_info.get("title", session.get("title")),
            "video_path": dl_path,
            "audio_path": dl_path,
            "has_video": 1,
            "file_size": os.path.getsize(dl_path) if os.path.exists(dl_path) else 0
        })

    if not target_video_path or not os.path.exists(target_video_path):
        raise FileNotFoundError(f"Video media file not found: {target_video_path}")

    # Step 2: Probe Media Streams
    t0_probe = time.time()
    database.update_session(session_id, {
        "status": "processing",
        "progress": 25,
        "progress_message": "Inspecting video tracks & audio streams..."
    })
    probe = video_vision_service.probe_media_streams(target_video_path)
    timings_ms["media_probe_ms"] = round((time.time() - t0_probe) * 1000, 1)

    duration_sec = probe.get("duration", 0) or session.get("duration_seconds", 0)
    dur_formatted = video_vision_service.format_timestamp(duration_sec)

    # Step 3: Transcription (if audio stream present)
    t0_asr = time.time()
    database.update_session(session_id, {
        "progress": 45,
        "progress_message": "Transcribing spoken dialogue (NVIDIA RTX CUDA Faster-Whisper)..."
    })

    if probe.get("has_audio", True):
        asr_res = local_asr.transcribe_offline(target_video_path, model_size="base")
        segments = asr_res.get("segments", [])
        clean_transcript = asr_res.get("clean_transcript", "")
        full_transcript = asr_res.get("full_transcript", "")
        detected_lang = asr_res.get("language", "en")
        lang_prob = asr_res.get("language_probability", 1.0)
    else:
        # Video without audio test case
        segments = []
        clean_transcript = "Silent video: No audio track detected in this media."
        full_transcript = "Silent video: No audio track detected."
        detected_lang = "None (Silent)"
        lang_prob = 1.0

    timings_ms["transcription_ms"] = round((time.time() - t0_asr) * 1000, 1)

    # Checkpoint transcript into database immediately
    database.update_session(session_id, {
        "progress": 65,
        "progress_message": "Sampling video keyframes & analyzing visual slides...",
        "transcript": full_transcript,
        "language_detected": f"{detected_lang.upper()} ({int(lang_prob * 100)}%)",
        "duration_seconds": duration_sec
    })

    # Step 4: Keyframe Extraction & Visual Scene Analysis
    t0_vision = time.time()
    raw_keyframes = video_vision_service.extract_keyframes(target_video_path, session_id=session_id, max_frames=10)
    correlated_keyframes = video_vision_service.correlate_visuals_with_speech(raw_keyframes, segments)
    timings_ms["keyframe_sampling_ms"] = round((time.time() - t0_vision) * 1000, 1)

    # Step 5: Multi-dimensional AI Content Analysis
    t0_ai = time.time()
    database.update_session(session_id, {
        "progress": 85,
        "progress_message": "Synthesizing deep video intelligence, purpose, & creator messages (Ollama Qwen 2.5)..."
    })

    req_lang = target_language or session.get("output_language") or "English"

    ai_analysis = video_intelligence.analyze_video_content(
        transcript=clean_transcript or full_transcript,
        language=detected_lang,
        duration_formatted=dur_formatted,
        visual_keyframes=correlated_keyframes,
        target_language=req_lang
    )
    timings_ms["ai_analysis_ms"] = round((time.time() - t0_ai) * 1000, 1)

    total_pipeline_ms = round((time.time() - t_start_total) * 1000, 1)
    timings_ms["total_duration_ms"] = total_pipeline_ms

    # Combine into unified Video Analysis Document
    final_video_analysis = {
        "session_id": session_id,
        "is_url": is_url,
        "video_url": video_url,
        "probe": probe,
        "timings_ms": timings_ms,
        "video_overview": ai_analysis.get("video_overview", {}),
        "detailed_summary": ai_analysis.get("detailed_summary", {}),
        "video_purpose": ai_analysis.get("video_purpose", {}),
        "purpose_of_video": ai_analysis.get("video_purpose", {}),
        "creator_communication": ai_analysis.get("creator_communication", {}),
        "visual_analysis": {
            "total_frames_sampled": len(correlated_keyframes),
            "keyframes": correlated_keyframes
        },
        "learning_content": ai_analysis.get("learning_content", {}),
        "transcript_data": {
            "language": detected_lang,
            "full_transcript": full_transcript,
            "segments": segments
        },
        "transcription": {
            "language": detected_lang,
            "full_transcript": full_transcript,
            "segments": segments
        }
    }

    # Step 6: Final Database Checkpoint
    database.update_session(session_id, {
        "status": "completed",
        "progress": 100,
        "progress_message": f"Video Analysis Complete in {total_pipeline_ms/1000:.2f}s!",
        "title": ai_analysis.get("video_overview", {}).get("title") or session.get("title"),
        "video_analysis": final_video_analysis,
        "output_language": req_lang,
        "notes": {
            "session_title": ai_analysis.get("video_overview", {}).get("title", "Video Notes"),
            "session_type": "video_analyzer",
            "detected_language": detected_lang,
            "output_language": req_lang,
            "transcript_summary": ai_analysis.get("detailed_summary", {}).get("short_summary", ""),
            "detailed_notes": [
                {
                    "title": t.get("topic", "Topic Section"),
                    "content": t.get("content", ""),
                    "key_points": [t.get("content", "")[:100]]
                }
                for t in ai_analysis.get("detailed_summary", {}).get("topic_wise_summary", [])
            ] or [
                {
                    "title": "Comprehensive Summary",
                    "content": ai_analysis.get("detailed_summary", {}).get("detailed_summary", ""),
                    "key_points": ai_analysis.get("detailed_summary", {}).get("important_points", [])
                }
            ],
            "key_takeaways": ai_analysis.get("detailed_summary", {}).get("key_takeaways", []),
            "definitions": ai_analysis.get("learning_content", {}).get("definitions", []),
            "diagrams": [],
            "qa_pairs": [],
            "exam_questions": ai_analysis.get("learning_content", {}).get("possible_exam_questions", []),
            "revision_notes": ai_analysis.get("learning_content", {}).get("revision_notes", [])
        }
    })

    return final_video_analysis
