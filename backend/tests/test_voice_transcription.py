from __future__ import annotations

import pytest

from app.voice_transcription import VoiceTranscriptionError, transcribe_audio


def test_empty_voice_recording_is_rejected_without_launching_services():
    with pytest.raises(VoiceTranscriptionError, match="empty"):
        transcribe_audio(b"")


def test_oversized_voice_recording_is_rejected():
    with pytest.raises(VoiceTranscriptionError, match="15 MB"):
        transcribe_audio(b"x" * (15 * 1024 * 1024 + 1))


def test_voice_endpoint_requires_an_audio_file():
    from fastapi.testclient import TestClient

    from app.server import app

    with TestClient(app) as client:
        response = client.post("/api/voice/transcribe", data={"unused": "value"})
    assert response.status_code == 400
    assert "recording is required" in response.json()["detail"]
