import os
import sys
import time
import json
import psutil
import numpy as np

# Ensure NVIDIA CUDA DLLs are found
try:
    import nvidia
    for p in nvidia.__path__:
        for root, dirs, files in os.walk(p):
            for f in files:
                if f.endswith('.dll'):
                    if hasattr(os, 'add_dll_directory'):
                        try:
                            os.add_dll_directory(root)
                        except Exception:
                            pass
                    os.environ['PATH'] = root + ';' + os.environ.get('PATH', '')
except Exception:
    pass

import pynvml
import local_asr
import local_llm
import pdf_service
import database

def get_telemetry():
    cpu = psutil.cpu_percent(interval=None)
    ram = psutil.virtual_memory().used / (1024**2) # MB
    gpu_util = 0
    vram_used = 0
    try:
        pynvml.nvmlInit()
        handle = pynvml.nvmlDeviceGetHandleByIndex(0)
        gpu_util = pynvml.nvmlDeviceGetUtilizationRates(handle).gpu
        vram_used = pynvml.nvmlDeviceGetMemoryInfo(handle).used / (1024**2) # MB
    except Exception:
        pass
    return {
        "cpu_pct": cpu,
        "ram_mb": round(ram, 1),
        "gpu_util_pct": gpu_util,
        "vram_mb": round(vram_used, 1)
    }

def run_profile_benchmark(audio_path: str, session_type: str = "meeting"):
    results = {}
    print(f"\n=======================================================")
    print(f"PROFILING 16 PIPELINE STAGES: {audio_path}")
    print(f"=======================================================")

    # Stage 1: Audio Upload / Read
    t0 = time.time()
    tel0 = get_telemetry()
    with open(audio_path, "rb") as f:
        audio_bytes = f.read()
    t_end = time.time()
    results["1_audio_upload"] = {
        "duration_sec": round(t_end - t0, 4),
        "size_kb": round(len(audio_bytes)/1024, 1),
        "telemetry": get_telemetry()
    }

    # Stage 2: Audio Validation
    t0 = time.time()
    ext = os.path.splitext(audio_path)[1].lower().replace(".", "")
    valid = ext in {"webm", "mp4", "mkv", "wav", "mp3", "ogg", "m4a", "flac"} and len(audio_bytes) > 0
    t_end = time.time()
    results["2_audio_validation"] = {
        "duration_sec": round(t_end - t0, 4),
        "valid": valid,
        "telemetry": get_telemetry()
    }

    # Stage 3 & 4: Audio Preprocessing & Conversion (FFmpeg PCM)
    t0 = time.time()
    pcm_data = local_asr.decode_audio_to_pcm(audio_path)
    t_end = time.time()
    audio_duration = len(pcm_data) / 16000.0
    results["3_4_audio_conversion_ffmpeg"] = {
        "duration_sec": round(t_end - t0, 4),
        "audio_duration_sec": round(audio_duration, 2),
        "sample_count": len(pcm_data),
        "telemetry": get_telemetry()
    }

    # Stage 5, 6, 7: VAD + Speech-to-Text + Language Detection (Faster-Whisper)
    t0 = time.time()
    asr_res = local_asr.transcribe_offline(audio_path, model_size="base")
    t_end = time.time()
    asr_duration = t_end - t0
    rtf = asr_duration / max(audio_duration, 0.01)
    results["5_6_7_speech_to_text"] = {
        "duration_sec": round(asr_duration, 4),
        "rtf": round(rtf, 4),
        "language": asr_res["language"],
        "language_prob": asr_res["language_probability"],
        "segment_count": len(asr_res["segments"]),
        "telemetry": get_telemetry()
    }

    # Stage 8, 9, 10: Speaker identification / Transcript cleanup / Segmentation
    t0 = time.time()
    clean_transcript = asr_res.get("clean_transcript", "")
    full_transcript = asr_res.get("full_transcript", "")
    segments = asr_res.get("segments", [])
    # Segment into topic chunks if length > 500 words
    words = clean_transcript.split()
    chunks = []
    chunk_size = 400
    for i in range(0, max(len(words), 1), chunk_size):
        chunks.append(" ".join(words[i:i + chunk_size]))
    t_end = time.time()
    results["8_9_10_transcript_cleanup_segmentation"] = {
        "duration_sec": round(t_end - t0, 4),
        "word_count": len(words),
        "chunks_count": len(chunks),
        "telemetry": get_telemetry()
    }

    # Stage 11, 12, 13, 14, 15: AI Intelligence (Ollama LLM)
    t0 = time.time()
    notes = local_llm.generate_notes_offline(
        transcript=clean_transcript,
        language=asr_res["language"],
        session_type=session_type,
        model_name="qwen2.5:1.5b"
    )
    t_end = time.time()
    llm_duration = t_end - t0
    results["11_15_ai_intelligence_ollama"] = {
        "duration_sec": round(llm_duration, 4),
        "title": notes.get("session_title", ""),
        "key_takeaways_count": len(notes.get("key_takeaways", [])),
        "telemetry": get_telemetry()
    }

    # Stage 16: PDF Generation
    t0 = time.time()
    # Create a temporary session to test PDF generation
    temp_id = f"bench_{int(time.time())}"
    database.create_session({
        "id": temp_id,
        "title": notes.get("session_title", "Benchmark Meeting"),
        "session_type": session_type,
        "recording_mode": "audio"
    })
    notes["full_transcript"] = full_transcript
    notes["segments"] = segments
    database.update_session(temp_id, {"notes": notes})
    pdf_path = pdf_service.generate_session_pdf(temp_id)
    t_end = time.time()
    pdf_duration = t_end - t0
    results["16_pdf_generation"] = {
        "duration_sec": round(pdf_duration, 4),
        "pdf_path": pdf_path,
        "pdf_size_kb": round(os.path.getsize(pdf_path) / 1024, 1) if os.path.exists(pdf_path) else 0,
        "telemetry": get_telemetry()
    }
    database.delete_session(temp_id)

    total_pipeline_time = sum([v["duration_sec"] for v in results.values()])
    results["total_pipeline_duration_sec"] = round(total_pipeline_time, 4)
    results["overall_rtf"] = round(total_pipeline_time / max(audio_duration, 0.01), 4)

    for stage, data in results.items():
        if isinstance(data, dict) and "duration_sec" in data:
            pct = (data["duration_sec"] / total_pipeline_time) * 100
            print(f"Stage {stage:<35}: {data['duration_sec']:>7.3f}s ({pct:>5.1f}%)")

    print(f"Total Pipeline Time: {total_pipeline_time:.3f}s | Audio Duration: {audio_duration:.2f}s | Pipeline RTF: {results['overall_rtf']}")
    return results

if __name__ == "__main__":
    test_audio = r"F:\USB Drive\AI-Learning-Meeting-Assistant\backend\storage\recordings\27648b35-0058-4613-b7dd-6ee7d831180f.webm"
    if not os.path.exists(test_audio):
        test_audio = r"F:\USB Drive\AI-Learning-Meeting-Assistant\backend\storage\recordings\82a4b038-7131-413e-ae4e-4f1c8d557cb9.webm"
    run_profile_benchmark(test_audio)
