import os
import shutil
import subprocess
import tempfile
from pathlib import Path

U64_MASK = (1 << 64) - 1

def dhash64_from_gray9x8(frame72: bytes) -> int:
    assert len(frame72) == 72
    bits = 0
    idx = 0
    for _y in range(8):
        row = frame72[idx:idx+9]
        idx += 9
        for x in range(8):
            bits = (bits << 1) | (1 if row[x] > row[x+1] else 0)
    return bits & U64_MASK

def extract_claim_hashes(video_file: str, interval_ms: int) -> list[int]:
    fps = 1000.0 / interval_ms
    ffmpeg_bin = os.environ.get("FFMPEG_PATH") or shutil.which("ffmpeg") or "ffmpeg"

    with tempfile.TemporaryDirectory() as d:
        out = str(Path(d) / "out.gray")

        cmd = [
            ffmpeg_bin, "-y",
            "-noautorotate",
            "-i", video_file,
            "-vf", f"fps={fps},scale=9:8:flags=neighbor,format=gray",
            "-f", "rawvideo",
            "-pix_fmt", "gray",
            "-vsync", "vfr",
            out
        ]

        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        hashes = []
        with open(out, "rb") as f:
            while True:
                frame = f.read(72)
                if len(frame) < 72:
                    break
                hashes.append(dhash64_from_gray9x8(frame))
        return hashes