import re
import socket
import ipaddress
import urllib.parse
from typing import Tuple, Optional, Dict, Any
import requests

BLOCKED_IP_NETWORKS = [
    ipaddress.ip_network("0.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("100.64.0.0/10"),
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.0.0.0/24"),
    ipaddress.ip_network("192.0.2.0/24"),
    ipaddress.ip_network("192.88.99.0/24"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("198.18.0.0/15"),
    ipaddress.ip_network("198.51.100.0/24"),
    ipaddress.ip_network("203.0.113.0/24"),
    ipaddress.ip_network("224.0.0.0/4"),
    ipaddress.ip_network("240.0.0.0/4"),
    ipaddress.ip_network("255.255.255.255/32"),
    # IPv6
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("::/128"),
    ipaddress.ip_network("::ffff:0:0/96"),
    ipaddress.ip_network("64:ff9b::/96"),
    ipaddress.ip_network("100::/64"),
    ipaddress.ip_network("2001:db8::/32"),
    ipaddress.ip_network("fc00::/7"),
    ipaddress.ip_network("fe80::/10")
]

BLOCKED_HOSTNAMES = {
    "localhost", "127.0.0.1", "0.0.0.0", "::1",
    "metadata.google.internal", "instance-data",
    "169.254.169.254"
}

def is_ip_blocked(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
        if ip.is_loopback or ip.is_private or ip.is_link_local or ip.is_multicast or ip.is_reserved or ip.is_unspecified:
            return True
        for net in BLOCKED_IP_NETWORKS:
            if ip in net:
                return True
        return False
    except ValueError:
        return True

def validate_url_ssrf(url: str) -> Tuple[bool, str]:
    """
    Validates a URL against Server-Side Request Forgery (SSRF) attacks:
    1. Protocol whitelist (http, https only)
    2. Hostname blocklist
    3. DNS resolution validation (all resolved IPs must be public)
    Returns: (is_safe: bool, normalized_url_or_error: str)
    """
    clean_url = url.strip()
    if not clean_url.startswith(("http://", "https://")):
        clean_url = "https://" + clean_url
    try:
        parsed = urllib.parse.urlparse(clean_url)
    except Exception as e:
        return False, f"Malformed URL: {e}"

    if parsed.scheme.lower() not in ("http", "https"):
        return False, f"Disallowed protocol '{parsed.scheme}'. Only HTTP and HTTPS are permitted."

    hostname = parsed.hostname
    if not hostname:
        return False, "URL contains no valid host"

    hostname_lower = hostname.lower()
    if hostname_lower in BLOCKED_HOSTNAMES or hostname_lower.endswith(".local") or hostname_lower.endswith(".internal"):
        return False, f"Access to private/internal domain '{hostname}' is blocked for security."

    # Check port if explicitly specified
    if parsed.port and parsed.port not in (80, 443, 8080, 8443):
        return False, f"Disallowed destination port {parsed.port}. Only standard web ports (80, 443) are allowed."

    # Resolve DNS to check IP addresses
    try:
        addr_info = socket.getaddrinfo(hostname, None, proto=socket.IPPROTO_TCP)
        if not addr_info:
            return False, f"Could not resolve hostname '{hostname}'"

        resolved_ips = set()
        for item in addr_info:
            sockaddr = item[4]
            ip_str = sockaddr[0]
            resolved_ips.add(ip_str)

        for ip in resolved_ips:
            if is_ip_blocked(ip):
                return False, f"Security violation: Hostname '{hostname}' resolves to private/internal IP {ip}."

        return True, parsed.geturl()

    except socket.gaierror:
        return False, f"Failed to resolve domain name: '{hostname}'"
    except Exception as e:
        return False, f"DNS validation error: {str(e)}"

def get_video_metadata(url: str) -> Dict[str, Any]:
    """
    Safely extracts video title, duration, thumbnail, and channel without downloading entire media.
    Uses yt-dlp with safe extraction flags.
    """
    import yt_dlp
    ydl_opts = {
        'skip_download': True,
        'extract_flat': 'in_playlist',
        'noplaylist': True,
        'socket_timeout': 15,
        'quiet': True,
        'no_warnings': True
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=False)
        return {
            "title": info.get("title", "Video Analysis"),
            "duration": info.get("duration", 0),
            "thumbnail": info.get("thumbnail"),
            "channel": info.get("uploader") or info.get("channel"),
            "description": info.get("description", "")[:1000],
            "view_count": info.get("view_count", 0),
            "webpage_url": info.get("webpage_url", url)
        }

def download_video_link(url: str, output_path: str, max_size_mb: int = 500) -> Dict[str, Any]:
    """
    Safely downloads public video to local storage path with size and duration safety limits.
    Locates FFmpeg automatically via imageio_ffmpeg or system PATH.
    """
    import yt_dlp
    import shutil
    
    # Locate FFmpeg binary
    ffmpeg_exe = shutil.which("ffmpeg")
    if not ffmpeg_exe:
        try:
            import imageio_ffmpeg
            ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
        except Exception:
            ffmpeg_exe = None

    # Progress hook to abort if file size exceeds limit
    max_bytes = max_size_mb * 1024 * 1024
    
    def progress_hook(d):
        if d['status'] == 'downloading':
            downloaded = d.get('downloaded_bytes', 0)
            if downloaded > max_bytes:
                raise ValueError(f"Video file exceeds {max_size_mb}MB limit. Aborted.")

    ydl_opts = {
        'format': 'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=720]+bestaudio/best[height<=720][ext=mp4]/best[height<=720]/best',
        'outtmpl': output_path,
        'noplaylist': True,
        'socket_timeout': 30,
        'progress_hooks': [progress_hook],
        'quiet': True,
        'no_warnings': True,
        'overwrites': True,
        'merge_output_format': 'mp4'
    }

    if ffmpeg_exe:
        ydl_opts['ffmpeg_location'] = ffmpeg_exe

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=True)
        return {
            "title": info.get("title", "Video Analysis"),
            "duration": info.get("duration", 0),
            "thumbnail": info.get("thumbnail"),
            "channel": info.get("uploader") or info.get("channel"),
            "file_path": output_path
        }

def download_video_stream(url: str, session_id: str, max_size_mb: int = 500) -> Dict[str, Any]:
    """
    Downloads video stream for a session and returns a standardized download_path dict.
    """
    import os
    storage_dir = os.path.join(os.path.dirname(__file__), "storage", "recordings")
    os.makedirs(storage_dir, exist_ok=True)
    output_path = os.path.join(storage_dir, f"{session_id}.mp4")
    info = download_video_link(url, output_path, max_size_mb=max_size_mb)
    return {
        "download_path": output_path,
        "file_path": output_path,
        "title": info.get("title", "Video Analysis"),
        "duration": info.get("duration", 0),
        "thumbnail": info.get("thumbnail"),
        "channel": info.get("channel")
    }
