import os
import subprocess
import shutil
import platform
import psutil

def get_system_hardware_info():
    info = {
        "os": f"{platform.system()} {platform.release()}",
        "cpu": platform.processor(),
        "cpu_cores": psutil.cpu_count(logical=False),
        "logical_cpus": psutil.cpu_count(logical=True),
        "total_ram_gb": round(psutil.virtual_memory().total / (1024**3), 2),
        "free_ram_gb": round(psutil.virtual_memory().available / (1024**3), 2),
        "has_gpu": False,
        "gpu_name": None,
        "vram_mb": 0,
        "recommended_whisper": "base",
        "recommended_llm": "qwen2.5:1.5b",
        "reason": "CPU execution"
    }

    # Check for NVIDIA GPU
    try:
        cmd = ["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"]
        output = subprocess.check_output(cmd, stderr=subprocess.DEVNULL, text=True).strip()
        if output:
            parts = output.split(",")
            info["has_gpu"] = True
            info["gpu_name"] = parts[0].strip()
            info["vram_mb"] = int(parts[1].strip())
            
            # Recommendation based on VRAM
            if info["vram_mb"] >= 5000:
                info["recommended_whisper"] = "small"
                info["recommended_llm"] = "qwen2.5:3b"
                info["reason"] = f"Dedicated NVIDIA GPU with {round(info['vram_mb']/1024, 1)}GB VRAM"
            elif info["vram_mb"] >= 3000:
                info["recommended_whisper"] = "base"
                info["recommended_llm"] = "qwen2.5:1.5b"
                info["reason"] = f"NVIDIA GPU with {round(info['vram_mb']/1024, 1)}GB VRAM"
    except Exception:
        pass

    return info

if __name__ == "__main__":
    import pprint
    pprint.pprint(get_system_hardware_info())
