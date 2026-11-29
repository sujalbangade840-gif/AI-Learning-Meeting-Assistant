import os
import time
import subprocess
import numpy as np
import imageio_ffmpeg
from faster_whisper import WhisperModel

MODELS_DIR = os.path.join(os.path.dirname(__file__), "storage", "models")
os.makedirs(MODELS_DIR, exist_ok=True)

# Global model cache to avoid re-loading weights on every request
_LOADED_MODELS = {}

def get_whisper_model(model_size: str = "base", device: str = "cpu", compute_type: str = "int8"):
    cache_key = f"{model_size}_{device}_{compute_type}"
    if cache_key not in _LOADED_MODELS:
        try:
            _LOADED_MODELS[cache_key] = WhisperModel(
                model_size,
                device=device,
                compute_type=compute_type,
                download_root=MODELS_DIR
            )
        except Exception as e:
            # Fallback to 'base' or 'tiny' if requested model fails to download/load
            fallback_size = "base" if model_size != "base" else "tiny"
            fallback_key = f"{fallback_size}_{device}_{compute_type}"
            if fallback_key in _LOADED_MODELS:
                return _LOADED_MODELS[fallback_key]
            _LOADED_MODELS[cache_key] = WhisperModel(
                fallback_size,
                device=device,
                compute_type=compute_type,
                download_root=MODELS_DIR
            )
    return _LOADED_MODELS[cache_key]

def decode_audio_to_pcm(audio_path: str) -> np.ndarray:
    """
    Decodes any audio file (webm, wav, mp3, m4a, ogg) to 16kHz mono float32 numpy array
    using imageio_ffmpeg, completely avoiding PyAV library version incompatibilities.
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

def transcribe_offline(audio_path: str, model_size: str = "base", beam_size: int = 3):
    """
    Performs 100% offline multilingual speech recognition.
    Supports English, Hindi, Marathi, Hinglish, code-switching with auto-detection.
    Returns timestamped segments, full transcript, detected language, and RTF metrics.
    """
    t0 = time.time()
    audio_data = decode_audio_to_pcm(audio_path)
    audio_duration = len(audio_data) / 16000.0

    model = get_whisper_model(model_size=model_size)
    segments_gen, info = model.transcribe(
        audio_data,
        beam_size=beam_size,
        vad_filter=True, # Voice activity detection to remove long silences
        vad_parameters=dict(min_silence_duration_ms=500)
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
    rtf = round(t_elapsed / max(audio_duration, 0.01), 3)

    return {
        "language": info.language,
        "language_probability": round(info.language_probability, 3),
        "duration_seconds": round(audio_duration, 2),
        "transcription_time_seconds": round(t_elapsed, 2),
        "transcribe_time_seconds": round(t_elapsed, 2),
        "real_time_factor": rtf,
        "rtf": rtf,
        "full_transcript": "\n".join(full_text_list),
        "clean_transcript": " ".join([s["text"] for s in segments]),
        "segments": segments
    }
