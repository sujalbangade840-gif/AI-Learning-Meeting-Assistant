import os
import sys
import time
import subprocess
import logging
import numpy as np
import imageio_ffmpeg

logger = logging.getLogger("local_asr")

# Register NVIDIA CUDA & cuDNN DLLs dynamically on Windows
_CUDA_INITIALIZED = False
def _init_cuda_paths():
    global _CUDA_INITIALIZED
    if _CUDA_INITIALIZED:
        return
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
    except Exception as e:
        logger.debug(f"NVIDIA package path resolution skipped: {e}")
    _CUDA_INITIALIZED = True

_init_cuda_paths()

import ctranslate2
from faster_whisper import WhisperModel

MODELS_DIR = os.path.join(os.path.dirname(__file__), "storage", "models")
os.makedirs(MODELS_DIR, exist_ok=True)

# Global model cache to avoid re-loading weights on every request
_LOADED_MODELS = {}

def get_best_device_config():
    """Detects whether NVIDIA CUDA is available with CTranslate2."""
    try:
        if ctranslate2.get_cuda_device_count() > 0:
            supported = ctranslate2.get_supported_compute_types("cuda")
            if "float16" in supported:
                return "cuda", "float16"
            elif "int8_float16" in supported:
                return "cuda", "int8_float16"
            elif "int8" in supported:
                return "cuda", "int8"
            return "cuda", "float32"
    except Exception as e:
        logger.warning(f"CUDA device check failed: {e}. Falling back to CPU.")
    return "cpu", "int8"

def get_whisper_model(model_size: str = "base", device: str = None, compute_type: str = None):
    """
    Returns cached or newly loaded WhisperModel.
    Automatically leverages NVIDIA RTX GPU with CUDA float16 when available.
    """
    if device is None or compute_type is None:
        auto_device, auto_compute = get_best_device_config()
        device = device or auto_device
        compute_type = compute_type or auto_compute

    cache_key = f"{model_size}_{device}_{compute_type}"
    if cache_key not in _LOADED_MODELS:
        try:
            logger.info(f"Loading WhisperModel '{model_size}' on {device} ({compute_type})...")
            _LOADED_MODELS[cache_key] = WhisperModel(
                model_size,
                device=device,
                compute_type=compute_type,
                download_root=MODELS_DIR
            )
        except Exception as e:
            logger.warning(f"Failed to load Whisper on {device} ({compute_type}): {e}. Falling back to CPU int8.")
            # Fallback to CPU int8 if CUDA fails
            fallback_key = f"{model_size}_cpu_int8"
            if fallback_key in _LOADED_MODELS:
                return _LOADED_MODELS[fallback_key]
            _LOADED_MODELS[cache_key] = WhisperModel(
                model_size,
                device="cpu",
                compute_type="int8",
                download_root=MODELS_DIR
            )
    return _LOADED_MODELS[cache_key]

def decode_audio_to_pcm(audio_path: str) -> np.ndarray:
    """
    Decodes any audio file (webm, wav, mp3, m4a, ogg) to 16kHz mono float32 numpy array
    using imageio_ffmpeg, avoiding PyAV library version incompatibilities.
    """
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg_exe, "-nostdin", "-threads", "0",
        "-i", audio_path,
        "-vn", "-ac", "1", "-ar", "16000",
        "-f", "s16le", "-"
    ]
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    raw_bytes, _ = proc.communicate()
    if not raw_bytes:
        raise ValueError(f"Failed to decode audio file or audio is empty: {audio_path}")
    return np.frombuffer(raw_bytes, dtype=np.int16).astype(np.float32) / 32768.0

def transcribe_offline(audio_path: str, model_size: str = "base", beam_size: int = 1):
    """
    Performs 100% offline multilingual speech recognition.
    Supports English, Hindi, Marathi, Hinglish, code-switching with auto-detection.
    Default beam_size=1 (greedy decoding) provides 3x faster inference with top accuracy on speech.
    Returns timestamped segments, full transcript, detected language, and RTF metrics.
    """
    t0 = time.time()
    audio_data = decode_audio_to_pcm(audio_path)
    audio_duration = len(audio_data) / 16000.0

    device, compute_type = get_best_device_config()
    model = get_whisper_model(model_size=model_size, device=device, compute_type=compute_type)

    # Optimized VAD parameters: filter silences > 500ms and pad speech by 200ms
    segments_gen, info = model.transcribe(
        audio_data,
        beam_size=beam_size,
        vad_filter=True,
        vad_parameters=dict(
            min_silence_duration_ms=500,
            speech_pad_ms=200
        )
    )

    segments = []
    full_text_list = []

    for s in segments_gen:
        text_clean = s.text.strip()
        if text_clean:
            segments.append({
                "start": round(s.start, 2),
                "end": round(s.end, 2),
                "text": text_clean
            })
            full_text_list.append(f"[{round(s.start, 1)}s] {text_clean}")

    t_elapsed = time.time() - t0
    rtf = round(t_elapsed / max(audio_duration, 0.01), 4)

    return {
        "language": info.language,
        "language_probability": round(info.language_probability, 3),
        "duration_seconds": round(audio_duration, 2),
        "transcription_time_seconds": round(t_elapsed, 2),
        "transcribe_time_seconds": round(t_elapsed, 2),
        "real_time_factor": rtf,
        "rtf": rtf,
        "device": device,
        "compute_type": compute_type,
        "full_transcript": "\n".join(full_text_list),
        "clean_transcript": " ".join([s["text"] for s in segments]),
        "segments": segments
    }
