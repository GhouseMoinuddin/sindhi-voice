"""Tests for the FastAPI voice adapter's mock and validation behaviour."""

from __future__ import annotations

import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.api.v1.endpoints import voice
from app.main import app


def _unexpected_pipeline(**_: object) -> dict[str, object]:
    raise AssertionError("The ML pipeline must not run in mock mode.")


def _unexpected_key_lookup() -> str:
    raise AssertionError("Mock mode must not request a Groq API key.")


def _missing_key_lookup() -> str:
    raise EnvironmentError("GROQ_API_KEY is not set.")


class VoiceEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)
        self.mock_pipeline = (
            _unexpected_pipeline,
            {"te": "Telugu", "hi": "Hindi", "en": "English"},
            1024,
            _unexpected_key_lookup,
        )

    def test_mock_mode_reports_capabilities_without_a_key(self) -> None:
        with (
            patch.dict(os.environ, {"SINDHI_VOICE_MODE": "mock", "GROQ_API_KEY": ""}),
            patch.object(voice, "_load_pipeline", return_value=self.mock_pipeline),
        ):
            response = self.client.get("/api/v1/voice/capabilities")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["mode"], "mock")
        self.assertTrue(response.json()["ready"])
        self.assertIn("no Groq", response.json()["message"])

    def test_mock_mode_validates_audio_and_returns_a_simulated_turn(self) -> None:
        with (
            patch.dict(os.environ, {"SINDHI_VOICE_MODE": "mock", "GROQ_API_KEY": ""}),
            patch.object(voice, "_load_pipeline", return_value=self.mock_pipeline),
        ):
            response = self.client.post(
                "/api/v1/voice/translate",
                data={"source_lang": "te", "target_lang": "hi", "dialect_hint": "Telangana"},
                files={"audio": ("turn.webm", b"recorded audio", "audio/webm")},
            )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["mode"], "mock")
        self.assertTrue(body["simulated"])
        self.assertIn("SIMULATED", body["transcript"])
        self.assertIn("SIMULATED", body["translated_text"])
        self.assertEqual(body["audio_base64"], "")
        self.assertEqual(body["stages"], {"asr": False, "translation": False, "tts": False})

    def test_mock_mode_rejects_empty_audio_and_unknown_languages(self) -> None:
        with (
            patch.dict(os.environ, {"SINDHI_VOICE_MODE": "mock", "GROQ_API_KEY": ""}),
            patch.object(voice, "_load_pipeline", return_value=self.mock_pipeline),
        ):
            empty_audio = self.client.post(
                "/api/v1/voice/translate",
                data={"source_lang": "te", "target_lang": "hi"},
                files={"audio": ("turn.webm", b"", "audio/webm")},
            )
            unknown_language = self.client.post(
                "/api/v1/voice/translate",
                data={"source_lang": "xx", "target_lang": "hi"},
                files={"audio": ("turn.webm", b"recorded audio", "audio/webm")},
            )

        self.assertEqual(empty_audio.status_code, 400)
        self.assertEqual(unknown_language.status_code, 422)

    def test_real_mode_without_a_key_remains_explicitly_unavailable(self) -> None:
        real_mode_pipeline = (
            _unexpected_pipeline,
            {"te": "Telugu", "hi": "Hindi", "en": "English"},
            1024,
            _missing_key_lookup,
        )

        with (
            patch.dict(os.environ, {"SINDHI_VOICE_MODE": "real", "GROQ_API_KEY": ""}),
            patch.object(voice, "_load_pipeline", return_value=real_mode_pipeline),
        ):
            capabilities = self.client.get("/api/v1/voice/capabilities")
            response = self.client.post(
                "/api/v1/voice/translate",
                data={"source_lang": "te", "target_lang": "hi"},
                files={"audio": ("turn.webm", b"recorded audio", "audio/webm")},
            )

        self.assertEqual(capabilities.status_code, 200)
        self.assertEqual(capabilities.json()["mode"], "real")
        self.assertFalse(capabilities.json()["ready"])
        self.assertEqual(response.status_code, 503)

    def test_mock_mode_accepts_regional_profile_fields(self) -> None:
        with (
            patch.dict(os.environ, {"SINDHI_VOICE_MODE": "mock", "GROQ_API_KEY": ""}),
            patch.object(voice, "_load_pipeline", return_value=self.mock_pipeline),
        ):
            response = self.client.post(
                "/api/v1/voice/translate",
                data={
                    "source_lang": "te",
                    "target_lang": "hi",
                    "dialect_hint": "Telangana Telugu",
                    "source_dialect": "Rayalaseema Telugu",
                    "speaking_style": "casual",
                    "regional_slang": "false",
                },
                files={"audio": ("turn.webm", b"recorded audio", "audio/webm")},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["mode"], "mock")

    def test_real_mode_forwards_regional_context_to_pipeline(self) -> None:
        captured: dict[str, object] = {}

        def _capture_pipeline(**kwargs: object) -> dict[str, object]:
            captured.update(kwargs)
            return {
                "transcript": "నమస్కారం",
                "translated_text": "नमस्ते",
                "source_lang": "te",
                "target_lang": "hi",
                "voice": "hi-IN-SwaraNeural",
                "audio_base64": "ZmFrZQ==",
                "asr_ms": 5,
                "translation_ms": 7,
                "tts_ms": 9,
                "total_ms": 21,
                "stages": {"asr": True, "translation": True, "tts": True},
                "success": True,
                "error": None,
            }

        real_mode_pipeline = (
            _capture_pipeline,
            {"te": "Telugu", "hi": "Hindi", "en": "English"},
            1024,
            lambda: "test-key",
        )

        with (
            patch.dict(os.environ, {"SINDHI_VOICE_MODE": "real", "GROQ_API_KEY": "test-key"}),
            patch.object(voice, "_load_pipeline", return_value=real_mode_pipeline),
        ):
            response = self.client.post(
                "/api/v1/voice/translate",
                data={
                    "source_lang": "te",
                    "target_lang": "hi",
                    "dialect_hint": "Telangana Telugu",
                    "source_dialect": "Rayalaseema Telugu",
                    "speaking_style": "casual",
                    "regional_slang": "false",
                },
                files={"audio": ("turn.webm", b"recorded audio", "audio/webm")},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(captured["source_dialect"], "Rayalaseema Telugu")
        self.assertEqual(captured["dialect_hint"], "Rayalaseema Telugu")
        self.assertEqual(captured["speaking_style"], "casual")
        self.assertFalse(captured["regional_slang"])


if __name__ == "__main__":
    unittest.main()
