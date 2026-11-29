import os
import sys
import time
import math
import json
import wave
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

def get_telemetry():
    cpu = psutil.cpu_percent(interval=None)
    ram = psutil.virtual_memory().used / (1024**2)
    gpu_util = 0
    vram_used = 0
    try:
        pynvml.nvmlInit()
        handle = pynvml.nvmlDeviceGetHandleByIndex(0)
        gpu_util = pynvml.nvmlDeviceGetUtilizationRates(handle).gpu
        vram_used = pynvml.nvmlDeviceGetMemoryInfo(handle).used / (1024**2)
    except Exception:
        pass
    return {
        "cpu_pct": cpu,
        "ram_mb": round(ram, 1),
        "gpu_util_pct": gpu_util,
        "vram_mb": round(vram_used, 1)
    }

def create_synthetic_audio(duration_seconds: int, filename: str) -> str:
    """Generates a synthetic speech-modulated audio file with natural pauses for VAD testing."""
    sample_rate = 16000
    total_samples = int(duration_seconds * sample_rate)
    
    # We will write in chunks of 30 seconds to conserve memory for 1-2 hour tests
    chunk_samples = 30 * sample_rate
    with wave.open(filename, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2) # 16-bit PCM
        wf.setframerate(sample_rate)
        
        remaining = total_samples
        t_offset = 0.0
        while remaining > 0:
            current_n = min(remaining, chunk_samples)
            t = np.linspace(t_offset, t_offset + current_n / sample_rate, current_n, endpoint=False)
            
            # Formant-like modulation + periodic silence (pauses)
            carrier = np.sin(2 * np.pi * 220 * t) + 0.5 * np.sin(2 * np.pi * 440 * t)
            envelope = 0.5 * (1 + np.sin(2 * np.pi * 2 * t)) # 2 Hz speech cadence
            
            # 20% pauses for VAD
            is_pause = (t % 5.0) > 4.0
            signal = carrier * envelope
            signal[is_pause] = 0.0
            
            int16_samples = (signal * 12000).astype(np.int16)
            wf.writeframes(int16_samples.tobytes())
            
            remaining -= current_n
            t_offset += current_n / sample_rate

    return filename

def benchmark_duration(duration_seconds: int, name: str) -> dict:
    print(f"\n>>> Benchmarking Duration: {name} ({duration_seconds}s)...")
    temp_audio = os.path.join(os.path.dirname(__file__), "storage", "recordings", f"bench_{duration_seconds}s.wav")
    
    t0_gen = time.time()
    create_synthetic_audio(duration_seconds, temp_audio)
    file_size_mb = os.path.getsize(temp_audio) / (1024**2)
    print(f"    Audio file generated: {file_size_mb:.2f} MB in {time.time() - t0_gen:.2f}s")
    
    # Measure Stage 1: Upload / File IO
    t0_upload = time.time()
    with open(temp_audio, "rb") as f:
        _ = f.read(1024 * 1024) # read first MB
    t_upload = time.time() - t0_upload

    # Measure Stage 2: Faster-Whisper ASR (CUDA float16 + VAD)
    t0_asr = time.time()
    asr_res = local_asr.transcribe_offline(temp_audio, model_size="base")
    t_asr = time.time() - t0_asr
    rtf_asr = t_asr / duration_seconds

    # Measure Stage 3: LLM Note Generation
    # Synthetic transcript simulating words proportioned to duration (~120 words per min)
    simulated_words = int((duration_seconds / 60.0) * 120)
    base_text = "The engineering team reviewed system architecture, cloud synchronization, and database schemas. "
    full_text = (base_text * (simulated_words // len(base_text.split()) + 1))
    
    t0_llm = time.time()
    notes = local_llm.generate_notes_offline(
        transcript=full_text,
        language="en",
        session_type="meeting",
        model_name="qwen2.5:1.5b"
    )
    t_llm = time.time() - t0_llm

    total_pipeline_time = t_upload + t_asr + t_llm
    total_rtf = total_pipeline_time / duration_seconds
    tel = get_telemetry()

    result = {
        "duration_label": name,
        "duration_seconds": duration_seconds,
        "file_size_mb": round(file_size_mb, 2),
        "upload_time_sec": round(t_upload, 4),
        "transcription_time_sec": round(t_asr, 3),
        "transcription_rtf": round(rtf_asr, 4),
        "llm_time_sec": round(t_llm, 3),
        "total_time_sec": round(total_pipeline_time, 3),
        "total_rtf": round(total_rtf, 4),
        "cpu_pct": tel["cpu_pct"],
        "ram_mb": tel["ram_mb"],
        "gpu_util_pct": tel["gpu_util_pct"],
        "vram_mb": tel["vram_mb"]
    }

    print(f"    Done: Transcription: {t_asr:.2f}s (RTF: {rtf_asr:.4f}) | LLM: {t_llm:.2f}s | Total: {total_pipeline_time:.2f}s (RTF: {total_rtf:.4f})")
    
    # Cleanup temp file
    try:
        os.remove(temp_audio)
    except Exception:
        pass

    return result

if __name__ == "__main__":
    durations = [
        (60, "1 Minute"),
        (300, "5 Minutes"),
        (900, "15 Minutes"),
        (1800, "30 Minutes"),
        (3600, "60 Minutes"),
        (7200, "120 Minutes")
    ]
    
    all_results = []
    print("================================================================================")
    print("STARTING MULTI-DURATION BENCHMARK SUITE (1m to 120m)")
    print("================================================================================")
    
    for dur_secs, label in durations:
        res = benchmark_duration(dur_secs, label)
        all_results.append(res)

    results_file = os.path.join(os.path.dirname(__file__), "storage", "duration_benchmark_results.json")
    with open(results_file, "w") as f:
        json.dump(all_results, f, indent=2)

    print("\n================================================================================")
    print("BENCHMARK SUMMARY TABLE")
    print("================================================================================")
    print(f"{'Duration':<12} | {'Audio (s)':<10} | {'ASR Time (s)':<14} | {'ASR RTF':<10} | {'LLM Time (s)':<14} | {'Total Time (s)':<16} | {'Pipeline RTF':<12}")
    print("-" * 95)
    for r in all_results:
        print(f"{r['duration_label']:<12} | {r['duration_seconds']:<10} | {r['transcription_time_sec']:<14.2f} | {r['transcription_rtf']:<10.4f} | {r['llm_time_sec']:<14.2f} | {r['total_time_sec']:<16.2f} | {r['total_rtf']:<12.4f}")
    print("================================================================================")
