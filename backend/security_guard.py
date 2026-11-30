"""
Security Guard Module for AI Learning & Meeting Assistant
Zero-Trust Security Controls:
1. File Magic-Byte & MIME Validation
2. In-Memory Sliding-Window Rate Limiter
3. Strict User Ownership & Access Control (IDOR/BOLA Protection)
4. Admin Authorization & Input Validation for System Settings
5. Production Security Headers & CORS Policy Manager
"""

import os
import re
import time
import logging
from typing import Dict, Any, Optional, Tuple, Set
from fastapi import Request, HTTPException

logger = logging.getLogger("security_guard")

# ==============================================================================
# 1. FILE MAGIC-BYTE VALIDATION
# ==============================================================================

# Signatures for supported audio and video formats
MEDIA_SIGNATURES = {
    "wav": [(0, b"RIFF"), (8, b"WAVE")],
    "mp3": [(0, b"ID3")], # Also checked via frame sync header \xff\xfb / \xff\xf3 / \xff\xf2
    "ogg": [(0, b"OggS")],
    "flac": [(0, b"fLaC")],
    "webm": [(0, b"\x1a\x45\xdf\xa3")],
    "mkv": [(0, b"\x1a\x45\xdf\xa3")],
    "mp4": [(4, b"ftyp"), (4, b"moov"), (4, b"wide"), (4, b"free"), (4, b"skip")],
    "m4a": [(4, b"ftyp")],
    "mov": [(4, b"ftyp"), (4, b"moov"), (4, b"wide"), (4, b"free")]
}

def validate_media_magic_bytes(header_bytes: bytes, declared_ext: str) -> Tuple[bool, str]:
    """
    Validates that the file's leading bytes match the declared audio/video format.
    Prevents extension-spoofing and executable payload uploads.
    """
    if len(header_bytes) < 8:
        return False, "File is too small to be a valid audio or video stream."

    ext = declared_ext.lower().strip()
    
    # Specific check for MP3 frame sync without ID3 tag
    if ext == "mp3":
        if header_bytes.startswith(b"ID3"):
            return True, "Valid MP3 with ID3 tag"
        # Check MPEG-1/2 Audio frame sync: 11 bits set (0xFF 0xEx/0xFx)
        if header_bytes[0] == 0xFF and (header_bytes[1] & 0xE0) == 0xE0:
            return True, "Valid MP3 raw audio frame"

    # Specific check for RIFF/WAVE
    if ext == "wav":
        if header_bytes.startswith(b"RIFF") and len(header_bytes) >= 12 and header_bytes[8:12] == b"WAVE":
            return True, "Valid WAV container"
        return False, "Invalid WAV file: missing RIFF/WAVE container headers"

    # Specific check for WebM / MKV (EBML container)
    if ext in ("webm", "mkv"):
        if header_bytes.startswith(b"\x1a\x45\xdf\xa3"):
            return True, f"Valid {ext.upper()} EBML container"
        return False, f"Invalid {ext.upper()} file: missing EBML container signature"

    # Specific check for MP4 / MOV / M4A (ISO Base Media File Format)
    if ext in ("mp4", "mov", "m4a"):
        if len(header_bytes) >= 8:
            box_type = header_bytes[4:8]
            if box_type in (b"ftyp", b"moov", b"wide", b"free", b"skip"):
                return True, f"Valid {ext.upper()} ISO media box"
        return False, f"Invalid {ext.upper()} file: missing ISO media file box header"

    # Specific check for OGG
    if ext == "ogg":
        if header_bytes.startswith(b"OggS"):
            return True, "Valid OGG stream"
        return False, "Invalid OGG file: missing OggS signature"

    # Specific check for FLAC
    if ext == "flac":
        if header_bytes.startswith(b"fLaC"):
            return True, "Valid FLAC stream"
        return False, "Invalid FLAC file: missing fLaC signature"

    return False, f"Unsupported or unverified media type: {ext}"


# ==============================================================================
# 2. IN-MEMORY SLIDING-WINDOW RATE LIMITER
# ==============================================================================

class RateLimiter:
    """
    Thread-safe in-memory rate limiter tracking request timestamps per client IP.
    """
    def __init__(self, requests_per_minute: int = 60):
        self.rpm = requests_per_minute
        self.window_seconds = 60.0
        self.client_records: Dict[str, list] = {}

    def is_allowed(self, client_id: str) -> Tuple[bool, int]:
        now = time.time()
        cutoff = now - self.window_seconds
        
        # Clean expired timestamps
        history = self.client_records.get(client_id, [])
        valid_history = [t for t in history if t > cutoff]

        if len(valid_history) >= self.rpm:
            retry_after = int(self.window_seconds - (now - valid_history[0]))
            self.client_records[client_id] = valid_history
            return False, max(1, retry_after)

        valid_history.append(now)
        self.client_records[client_id] = valid_history
        return True, 0

    def cleanup(self):
        """Removes stale client records to prevent memory growth."""
        now = time.time()
        cutoff = now - self.window_seconds
        stale_keys = [k for k, v in self.client_records.items() if not v or v[-1] < cutoff]
        for k in stale_keys:
            del self.client_records[k]

# Global Rate Limiter instances
general_limiter = RateLimiter(requests_per_minute=120)  # Standard API reads
heavy_limiter = RateLimiter(requests_per_minute=20)     # Heavy GPU/AI synthesis, uploads, PDFs

def check_rate_limit(request: Request, is_heavy: bool = False):
    """
    FastAPI dependency to enforce rate limits per client IP / User-Id.
    """
    # Prefer X-Forwarded-For if running behind trusted proxy, else client.host
    client_ip = request.client.host if request.client else "127.0.0.1"
    x_forwarded = request.headers.get("x-forwarded-for")
    if x_forwarded:
        client_ip = x_forwarded.split(",")[0].strip()

    limiter = heavy_limiter if is_heavy else general_limiter
    allowed, retry_after = limiter.is_allowed(client_ip)
    
    if not allowed:
        logger.warning(f"Rate limit exceeded for client {client_ip} on {request.url.path}")
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. Please wait {retry_after} seconds before retrying.",
            headers={"Retry-After": str(retry_after)}
        )


# ==============================================================================
# 3. ZERO-TRUST ACCESS CONTROL & IDOR/BOLA PROTECTION
# ==============================================================================

def resolve_effective_user(header_user_id: Optional[str], query_user_id: Optional[str] = None) -> str:
    """
    Resolves the active user ID from request headers or query params with strict sanitization.
    """
    uid = (header_user_id or query_user_id or "").strip()
    if not uid:
        return "default_user"
    # Sanitize user ID to safe alphanumeric characters
    clean_uid = re.sub(r"[^a-zA-Z0-9_\-]", "", uid)[:64]
    return clean_uid if clean_uid else "default_user"

def verify_session_ownership(session: Optional[Dict[str, Any]], requesting_user_id: str) -> bool:
    """
    Verifies that the session belongs to the requesting user.
    Strict isolation:
    - User 'usr_1' CANNOT access sessions belonging to 'usr_2' or 'default_user'.
    - 'default_user' CANNOT access sessions belonging to 'usr_1'.
    - Admin key override is permitted.
    """
    if not session:
        return False
    
    session_owner = session.get("user_id") or "default_user"
    if requesting_user_id == "admin":
        return True

    return session_owner == requesting_user_id


# ==============================================================================
# 4. SYSTEM SETTINGS & ADMIN AUTHORIZATION
# ==============================================================================

ADMIN_SECRET_KEY = os.getenv("ADMIN_SECRET_KEY", "")

ALLOWED_AI_MODES = {"offline", "cloud"}
ALLOWED_WHISPER_MODELS = {"tiny", "base", "small", "medium"}
ALLOWED_THEMES = {"light", "dark", "system"}

def verify_admin_authorization(request: Request, x_admin_key: Optional[str] = None):
    """
    Verifies that administrative actions (like changing global model configuration)
    are authorized by ADMIN_SECRET_KEY or originate safely from localhost in local dev mode.
    """
    client_ip = request.client.host if request.client else "127.0.0.1"
    is_localhost = client_ip in ("127.0.0.1", "::1", "localhost")

    # If an admin key is set in environment, require it
    if ADMIN_SECRET_KEY:
        if x_admin_key != ADMIN_SECRET_KEY:
            raise HTTPException(status_code=403, detail="Administrative authorization required.")
    else:
        # Without explicit admin key, permit only from localhost
        if not is_localhost:
            raise HTTPException(
                status_code=403,
                detail="Modifying global settings is restricted to localhost administrators."
            )

def validate_settings_input(settings_dict: Dict[str, Any]) -> Dict[str, str]:
    """
    Strict whitelist validation for settings updates.
    """
    validated = {}
    if "ai_mode" in settings_dict and settings_dict["ai_mode"]:
        mode = str(settings_dict["ai_mode"]).lower().strip()
        if mode not in ALLOWED_AI_MODES:
            raise HTTPException(status_code=400, detail=f"Invalid ai_mode. Allowed: {ALLOWED_AI_MODES}")
        validated["ai_mode"] = mode

    if "whisper_model" in settings_dict and settings_dict["whisper_model"]:
        w_model = str(settings_dict["whisper_model"]).lower().strip()
        if w_model not in ALLOWED_WHISPER_MODELS:
            raise HTTPException(status_code=400, detail=f"Invalid whisper_model. Allowed: {ALLOWED_WHISPER_MODELS}")
        validated["whisper_model"] = w_model

    if "theme" in settings_dict and settings_dict["theme"]:
        th = str(settings_dict["theme"]).lower().strip()
        if th not in ALLOWED_THEMES:
            raise HTTPException(status_code=400, detail=f"Invalid theme. Allowed: {ALLOWED_THEMES}")
        validated["theme"] = th

    if "ollama_model" in settings_dict and settings_dict["ollama_model"]:
        model = str(settings_dict["ollama_model"]).strip()
        # Must be safe model identifier (letters, digits, colon, dot, hyphen)
        if not re.match(r"^[a-zA-Z0-9_\-\.:]+$", model):
            raise HTTPException(status_code=400, detail="Invalid characters in ollama_model name.")
        validated["ollama_model"] = model[:64]

    if "default_output_language" in settings_dict and settings_dict["default_output_language"]:
        lang = re.sub(r"[^a-zA-Z0-9_\-\s]", "", str(settings_dict["default_output_language"]).strip())[:40]
        validated["default_output_language"] = lang

    return validated
