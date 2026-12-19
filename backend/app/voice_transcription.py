from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SWIFT_SCRIPT = ROOT / "app" / "speech_transcribe.swift"
FFMPEG = os.getenv("MYCOMIND_FFMPEG") or shutil.which("ffmpeg") or "ffmpeg"


class VoiceTranscriptionError(RuntimeError):
    pass


def transcribe_audio(data: bytes, filename: str = "voice.webm") -> dict:
    if not data:
        raise VoiceTranscriptionError("The recording was empty.")
    if len(data) > 15 * 1024 * 1024:
        raise VoiceTranscriptionError("Voice recordings must be 15 MB or smaller.")
    if not shutil.which(FFMPEG) and not Path(FFMPEG).is_file():
        raise VoiceTranscriptionError("The local audio converter is not installed.")
    with tempfile.TemporaryDirectory(prefix="mycomind-voice-") as temp:
        folder = Path(temp)
        suffix = ".m4a" if "mp4" in filename.lower() or "m4a" in filename.lower() else ".webm"
        source = folder / ("recording" + suffix)
        wav = folder / "recording.wav"
        source.write_bytes(data)
        convert = subprocess.run(
            [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
             "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(wav)],
            capture_output=True, text=True, timeout=20, check=False,
        )
        if convert.returncode:
            raise VoiceTranscriptionError("Could not decode the browser recording.")
        result = subprocess.run(
            ["/usr/bin/swift", str(SWIFT_SCRIPT), str(wav)],
            capture_output=True, text=True, timeout=55, check=False,
        )
        try:
            payload = json.loads(result.stdout.strip().splitlines()[-1])
        except (ValueError, IndexError):
            payload = {}
        if result.returncode:
            raise VoiceTranscriptionError(str(payload.get("error") or result.stderr or "Local speech recognition failed.")[-1200:])
        transcript = str(payload.get("text") or "").strip()
        if not transcript:
            raise VoiceTranscriptionError("No speech was recognized. Try again a little closer to the microphone.")
        return {"text": transcript, "engine": "Apple Speech on-device", "audio_retained": False}
