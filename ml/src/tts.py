"""
tts.py — Stage 3: Text-to-Speech (Neural, Indian voices)
========================================================
synthesize_speech(text, language, voice_name) -> dict

Uses Microsoft Edge-TTS (via the ``edge-tts`` Python package) to call
Azure Cognitive Services' neural voices.  Returns MP3 audio as raw bytes
so the caller can stream it directly to the browser without writing to disk.

Voice map (from config.NEURAL_VOICE_MAP):
  te → te-IN-MohanNeural   (Telugu, male)
  hi → hi-IN-SwaraNeural   (Hindi, female)
  en → en-IN-NeerjaNeural  (English India, female)

Design decisions
----------------
* edge-tts is async-native; we run it via asyncio.run() so the public
  function stays synchronous for easy FastAPI/thread-pool use.
* MP3 bytes are assembled in-memory using an io.BytesIO buffer — no temp
  files, no disk I/O.
* The caller can override voice_name for A/B testing or accessibility.
* SSML rate/pitch adjustments are applied for a natural conversational pace.
"""

from __future__ import annotations

import asyncio
import io
import time
from typing import Optional

import edge_tts

from .config import NEURAL_VOICE_MAP, DEFAULT_VOICE, SUPPORTED_LANGUAGES
from .logging_config import get_logger, log_model_call, get_current_request_id

logger = get_logger("TTS")

# ---------------------------------------------------------------------------
# SSML-compatible rate & pitch tuning per voice style
# ---------------------------------------------------------------------------

_PROSODY: dict[str, dict[str, str]] = {
    "te-IN-MohanNeural":  {"rate": "-5%",  "pitch": "+0Hz"},
    "hi-IN-SwaraNeural":  {"rate": "-8%",  "pitch": "+2Hz"},
    "en-IN-NeerjaNeural": {"rate": "-5%",  "pitch": "+0Hz"},
}


async def _async_synthesize(text: str, voice: str) -> bytes:
    """Internal coroutine — returns MP3 bytes from edge-tts."""
    prosody = _PROSODY.get(voice, {"rate": "-5%", "pitch": "+0Hz"})

    communicate = edge_tts.Communicate(
        text=text,
        voice=voice,
        rate=prosody["rate"],
        pitch=prosody["pitch"],
    )

    buf = io.BytesIO()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            buf.write(chunk["data"])

    buf.seek(0)
    return buf.read()


def synthesize_speech(
    text: str,
    language: str = "en",
    voice_name: Optional[str] = None,
) -> dict:
    """
    Convert ``text`` to MP3 speech using a native Indian neural voice.

    Parameters
    ----------
    text : str
        The text to speak.  Should be in the target ``language``.
    language : str
        ISO 639-1 code ('te', 'hi', 'en') used to select the default voice.
    voice_name : str | None
        Override the voice (e.g., 'te-IN-ShrutiNeural').
        Defaults to the configured voice for ``language``.

    Returns
    -------
    dict with keys:
        audio_bytes   (bytes)  — raw MP3 data
        voice         (str)    — voice identifier used
        language      (str)    — as provided
        duration_ms   (int)    — synthesis wall-clock time in milliseconds
        size_bytes    (int)    — size of the returned MP3
        error         (str | None)

    Raises
    ------
    ValueError — if text is empty.
    """
    request_id = get_current_request_id()

    if not text or not text.strip():
        raise ValueError("text must not be empty.")

    # Resolve voice
    if voice_name:
        voice = voice_name
    else:
        voice = NEURAL_VOICE_MAP.get(language, DEFAULT_VOICE)

    t0 = time.perf_counter()

    logger.debug(
        "TTS request | voice=%s language=%s text_len=%d req_id=%s",
        voice,
        language,
        len(text),
        request_id,
    )

    try:
        # Run async synthesis in a synchronous context
        try:
            loop = asyncio.get_event_loop()
            if loop.is_closed():
                raise RuntimeError("closed")
            audio_bytes = loop.run_until_complete(_async_synthesize(text, voice))
        except RuntimeError:
            # No running loop or loop is closed — create a new one
            audio_bytes = asyncio.run(_async_synthesize(text, voice))

        duration_ms = int((time.perf_counter() - t0) * 1000)
        audio_size = len(audio_bytes)

        log_model_call(logger, f"edge-tts:{voice}", "synthesize", duration_ms, request_id, success=True)

        logger.info(
            "TTS completed | voice=%s audio_size=%d duration=%dms req_id=%s",
            voice,
            audio_size,
            duration_ms,
            request_id,
        )

        return {
            "audio_bytes": audio_bytes,
            "voice": voice,
            "language": language,
            "duration_ms": duration_ms,
            "size_bytes": audio_size,
            "error": None,
        }

    except Exception as exc:  # noqa: BLE001
        duration_ms = int((time.perf_counter() - t0) * 1000)
        error_msg = str(exc)

        log_model_call(logger, f"edge-tts:{voice}", "synthesize", duration_ms, request_id, success=False, error=error_msg)

        logger.error("TTS failed | error=%s duration=%dms req_id=%s", error_msg, duration_ms, request_id)

        return {
            "audio_bytes": b"",
            "voice": voice,
            "language": language,
            "duration_ms": duration_ms,
            "size_bytes": 0,
            "error": error_msg,
        }