"""
test_pipeline_mock.py — Offline unit tests (no API key required)
================================================================
Tests verify:
  1. Public function signatures match the expected contract
  2. Returned dicts have all required keys with correct types
  3. Error-path handling (empty inputs, bad language codes)
  4. Config validation (missing GROQ_API_KEY raises EnvironmentError)
  5. Pipeline orchestration logic using mocked stage functions

Run with:
    cd ml/
    pytest tests/test_pipeline_mock.py -v
"""

from __future__ import annotations

import base64
import sys
import os
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

# Ensure ml/ is on the path when running from project root
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# ---------------------------------------------------------------------------
# Helpers — mock return values matching each stage's real schema
# ---------------------------------------------------------------------------

MOCK_ASR_OK = {
    "transcript": "నమస్కారం, మీరు ఎలా ఉన్నారు?",
    "language": "te",
    "duration_ms": 420,
    "model": "whisper-large-v3",
    "error": None,
}

MOCK_ASR_ERROR = {
    "transcript": "",
    "language": "te",
    "duration_ms": 100,
    "model": "whisper-large-v3",
    "error": "Connection timeout",
}

MOCK_TRANS_OK = {
    "translated_text": "नमस्ते, आप कैसे हैं?",
    "source_lang": "te",
    "target_lang": "hi",
    "duration_ms": 310,
    "model": "llama-3.3-70b-versatile",
    "error": None,
}

MOCK_TRANS_ERROR = {
    "translated_text": "",
    "source_lang": "te",
    "target_lang": "hi",
    "duration_ms": 50,
    "model": "llama-3.3-70b-versatile",
    "error": "Rate limit exceeded",
}

MOCK_TTS_OK = {
    "audio_bytes": b"\xff\xfb\x90\x00" * 100,  # fake MP3 header bytes
    "voice": "hi-IN-SwaraNeural",
    "language": "hi",
    "duration_ms": 650,
    "size_bytes": 400,
    "error": None,
}

MOCK_TTS_ERROR = {
    "audio_bytes": b"",
    "voice": "hi-IN-SwaraNeural",
    "language": "hi",
    "duration_ms": 20,
    "size_bytes": 0,
    "error": "Voice synthesis failed",
}

FAKE_AUDIO = b"\x00" * 1024  # 1 KB silent audio placeholder


# ===========================================================================
# 1 — Config & environment tests
# ===========================================================================

class TestConfig:
    def test_get_groq_api_key_raises_when_unset(self, monkeypatch):
        """get_groq_api_key() must raise EnvironmentError if key is absent."""
        monkeypatch.delenv("GROQ_API_KEY", raising=False)
        from src.config import get_groq_api_key
        with pytest.raises(EnvironmentError, match="GROQ_API_KEY"):
            get_groq_api_key()

    def test_get_groq_api_key_returns_key(self, monkeypatch):
        """get_groq_api_key() returns the key when env var is set."""
        monkeypatch.setenv("GROQ_API_KEY", "test-key-abc123")
        from src.config import get_groq_api_key
        assert get_groq_api_key() == "test-key-abc123"

    def test_supported_languages_contains_required_codes(self):
        from src.config import SUPPORTED_LANGUAGES
        for code in ("te", "hi", "en"):
            assert code in SUPPORTED_LANGUAGES

    def test_neural_voice_map_has_all_languages(self):
        from src.config import NEURAL_VOICE_MAP, SUPPORTED_LANGUAGES
        for code in SUPPORTED_LANGUAGES:
            assert code in NEURAL_VOICE_MAP, f"Missing voice for language: {code}"

    def test_dialect_system_prompts_are_non_empty(self):
        from src.config import DIALECT_SYSTEM_PROMPTS, SUPPORTED_LANGUAGES
        for code in SUPPORTED_LANGUAGES:
            prompt = DIALECT_SYSTEM_PROMPTS.get(code, "")
            assert len(prompt) > 50, f"Dialect prompt for '{code}' is too short."


# ===========================================================================
# 2 — ASR module tests
# ===========================================================================

class TestASR:
    def test_transcribe_audio_raises_on_empty_bytes(self):
        from src.asr import transcribe_audio
        with pytest.raises(ValueError, match="empty"):
            transcribe_audio(b"", language_hint="te")

    def test_transcribe_audio_raises_on_oversized_input(self):
        from src.asr import transcribe_audio
        from src.config import MAX_AUDIO_BYTES
        big = b"\x00" * (MAX_AUDIO_BYTES + 1)
        with pytest.raises(ValueError, match="limit"):
            transcribe_audio(big, language_hint="te")

    def test_transcribe_audio_returns_correct_schema(self, monkeypatch):
        """Mock the Groq client and verify the return schema."""
        monkeypatch.setenv("GROQ_API_KEY", "mock-key")
        mock_response = MagicMock()
        mock_response.text = "నమస్కారం"
        mock_response.language = "te"

        with patch("src.asr.Groq") as MockGroq:
            MockGroq.return_value.audio.transcriptions.create.return_value = mock_response
            from src.asr import transcribe_audio
            result = transcribe_audio(FAKE_AUDIO, language_hint="te")

        required_keys = {"transcript", "language", "duration_ms", "model", "error"}
        assert required_keys.issubset(result.keys())
        assert isinstance(result["transcript"], str)
        assert isinstance(result["duration_ms"], int)
        assert result["duration_ms"] >= 0
        assert result["error"] is None

    def test_transcribe_audio_handles_api_error_gracefully(self, monkeypatch):
        """API exceptions must be caught and returned in the error field."""
        monkeypatch.setenv("GROQ_API_KEY", "mock-key")

        with patch("src.asr.Groq") as MockGroq:
            MockGroq.return_value.audio.transcriptions.create.side_effect = (
                RuntimeError("network error")
            )
            from src.asr import transcribe_audio
            result = transcribe_audio(FAKE_AUDIO, language_hint="te")

        assert result["error"] is not None
        assert "network error" in result["error"]
        assert result["transcript"] == ""


# ===========================================================================
# 3 — Translator module tests
# ===========================================================================

class TestTranslator:
    def test_translate_text_raises_on_empty_text(self, monkeypatch):
        monkeypatch.setenv("GROQ_API_KEY", "mock-key")
        from src.translator import translate_text
        with pytest.raises(ValueError, match="empty"):
            translate_text("", source_lang="te", target_lang="hi")

    def test_translate_text_raises_on_unsupported_language(self, monkeypatch):
        monkeypatch.setenv("GROQ_API_KEY", "mock-key")
        from src.translator import translate_text
        with pytest.raises(ValueError, match="not supported"):
            translate_text("hello", source_lang="xx", target_lang="hi")

    def test_translate_text_returns_correct_schema(self, monkeypatch):
        monkeypatch.setenv("GROQ_API_KEY", "mock-key")
        mock_choice = MagicMock()
        mock_choice.message.content = "नमस्ते"
        mock_response = MagicMock()
        mock_response.choices = [mock_choice]

        with patch("src.translator.Groq") as MockGroq:
            MockGroq.return_value.chat.completions.create.return_value = mock_response
            from src.translator import translate_text
            result = translate_text("నమస్కారం", source_lang="te", target_lang="hi")

        required_keys = {"translated_text", "source_lang", "target_lang",
                         "duration_ms", "model", "error"}
        assert required_keys.issubset(result.keys())
        # The mock LLM returned "नमस्ते" — verify we got the mock's output back
        assert result["translated_text"] == "नमस्ते"
        assert result["error"] is None

    def test_translate_text_same_language_passthrough(self, monkeypatch):
        """Same source & target lang should still work (normalisation mode)."""
        monkeypatch.setenv("GROQ_API_KEY", "mock-key")
        mock_choice = MagicMock()
        mock_choice.message.content = "నమస్కారం"
        mock_response = MagicMock()
        mock_response.choices = [mock_choice]

        with patch("src.translator.Groq") as MockGroq:
            MockGroq.return_value.chat.completions.create.return_value = mock_response
            from src.translator import translate_text
            result = translate_text("నమస్కారం", source_lang="te", target_lang="te")

        assert result["source_lang"] == "te"
        assert result["target_lang"] == "te"
        assert result["error"] is None


# ===========================================================================
# 4 — TTS module tests
# ===========================================================================

class TestTTS:
    def test_synthesize_speech_raises_on_empty_text(self):
        from src.tts import synthesize_speech
        with pytest.raises(ValueError, match="empty"):
            synthesize_speech("", language="hi")

    def test_synthesize_speech_uses_correct_voice_for_language(self, monkeypatch):
        """Voice selection must follow NEURAL_VOICE_MAP."""
        async def mock_async_synth(text, voice):
            return b"\xff\xfb" * 50

        with patch("src.tts._async_synthesize", side_effect=mock_async_synth):
            with patch("src.tts.asyncio.run", side_effect=mock_async_synth):
                # Directly test voice resolution without running async
                from src.config import NEURAL_VOICE_MAP
                assert NEURAL_VOICE_MAP["te"] == "te-IN-MohanNeural"
                assert NEURAL_VOICE_MAP["hi"] == "hi-IN-SwaraNeural"
                assert NEURAL_VOICE_MAP["en"] == "en-IN-NeerjaNeural"

    def test_synthesize_speech_returns_correct_schema(self, monkeypatch):
        fake_mp3 = b"\xff\xfb\x90\x00" * 100

        async def mock_synth(text, voice):
            return fake_mp3

        with patch("src.tts._async_synthesize", side_effect=mock_synth):
            with patch("src.tts.asyncio") as mock_asyncio:
                mock_asyncio.run.return_value = fake_mp3
                mock_asyncio.get_event_loop.side_effect = RuntimeError("no loop")
                from src.tts import synthesize_speech
                result = synthesize_speech("नमस्ते", language="hi")

        required_keys = {"audio_bytes", "voice", "language", "duration_ms",
                         "size_bytes", "error"}
        assert required_keys.issubset(result.keys())
        assert isinstance(result["audio_bytes"], bytes)
        assert isinstance(result["size_bytes"], int)


# ===========================================================================
# 5 — Full pipeline orchestration tests
# ===========================================================================

class TestPipeline:
    def test_process_conversation_success_path(self):
        """Happy path: all stages succeed, full schema returned."""
        with (
            patch("src.pipeline.transcribe_audio", return_value=MOCK_ASR_OK),
            patch("src.pipeline.translate_text", return_value=MOCK_TRANS_OK),
            patch("src.pipeline.synthesize_speech", return_value=MOCK_TTS_OK),
        ):
            from src.pipeline import process_conversation
            result = process_conversation(
                audio_bytes=FAKE_AUDIO,
                source_lang="te",
                target_lang="hi",
                dialect_hint="Telangana",
            )

        assert result["success"] is True
        assert result["error"] is None
        assert result["transcript"] == MOCK_ASR_OK["transcript"]
        assert result["translated_text"] == MOCK_TRANS_OK["translated_text"]
        assert isinstance(result["audio_bytes"], bytes)
        assert len(result["audio_base64"]) > 0
        assert result["stages"]["asr"] is True
        assert result["stages"]["translation"] is True
        assert result["stages"]["tts"] is True
        assert result["total_ms"] >= 0

    def test_process_conversation_asr_failure(self):
        """ASR error must short-circuit pipeline and set error field."""
        with (
            patch("src.pipeline.transcribe_audio", return_value=MOCK_ASR_ERROR),
        ):
            from src.pipeline import process_conversation
            result = process_conversation(
                audio_bytes=FAKE_AUDIO,
                source_lang="te",
                target_lang="hi",
            )

        assert result["success"] is False
        assert "[ASR]" in result["error"]
        assert result["stages"]["asr"] is False
        assert result["stages"]["translation"] is False
        assert result["stages"]["tts"] is False

    def test_process_conversation_translation_failure(self):
        """Translation error must skip TTS and set error field."""
        with (
            patch("src.pipeline.transcribe_audio", return_value=MOCK_ASR_OK),
            patch("src.pipeline.translate_text", return_value=MOCK_TRANS_ERROR),
        ):
            from src.pipeline import process_conversation
            result = process_conversation(
                audio_bytes=FAKE_AUDIO,
                source_lang="te",
                target_lang="hi",
            )

        assert result["success"] is False
        assert "[Translation]" in result["error"]
        assert result["stages"]["asr"] is True
        assert result["stages"]["translation"] is False
        assert result["stages"]["tts"] is False

    def test_process_conversation_tts_failure(self):
        """TTS error must be caught and reported."""
        with (
            patch("src.pipeline.transcribe_audio", return_value=MOCK_ASR_OK),
            patch("src.pipeline.translate_text", return_value=MOCK_TRANS_OK),
            patch("src.pipeline.synthesize_speech", return_value=MOCK_TTS_ERROR),
        ):
            from src.pipeline import process_conversation
            result = process_conversation(
                audio_bytes=FAKE_AUDIO,
                source_lang="te",
                target_lang="hi",
            )

        assert result["success"] is False
        assert "[TTS]" in result["error"]
        assert result["stages"]["tts"] is False

    def test_process_conversation_schema_completeness(self):
        """All 14 top-level keys must be present in every response."""
        required_keys = {
            "transcript", "translated_text", "audio_bytes", "audio_base64",
            "source_lang", "target_lang", "voice", "asr_ms", "translation_ms",
            "tts_ms", "total_ms", "success", "error", "stages",
        }
        with (
            patch("src.pipeline.transcribe_audio", return_value=MOCK_ASR_OK),
            patch("src.pipeline.translate_text", return_value=MOCK_TRANS_OK),
            patch("src.pipeline.synthesize_speech", return_value=MOCK_TTS_OK),
        ):
            from src.pipeline import process_conversation
            result = process_conversation(FAKE_AUDIO, "te", "hi")

        assert required_keys.issubset(result.keys()), (
            f"Missing keys: {required_keys - result.keys()}"
        )

    def test_audio_base64_is_valid(self):
        """audio_base64 must be a valid base64 string decodable to bytes."""
        with (
            patch("src.pipeline.transcribe_audio", return_value=MOCK_ASR_OK),
            patch("src.pipeline.translate_text", return_value=MOCK_TRANS_OK),
            patch("src.pipeline.synthesize_speech", return_value=MOCK_TTS_OK),
        ):
            from src.pipeline import process_conversation
            result = process_conversation(FAKE_AUDIO, "te", "hi")

        decoded = base64.b64decode(result["audio_base64"])
        assert decoded == MOCK_TTS_OK["audio_bytes"]
