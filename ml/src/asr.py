"""
asr.py — Stage 1: Automatic Speech Recognition
==============================================
transcribe_audio(audio_bytes, language_hint, filename) -> dict

Sends audio to Groq's hosted Whisper-large-v3 endpoint.  Returns a
structured dict with the raw transcript, detected language, and timing.

Regional accent / code-mix hints are passed to Whisper via the `prompt`
parameter, nudging the model toward the correct vocabulary.

Design decisions
----------------
* Groq Whisper is used instead of a local model to achieve sub-2-second
  ASR latency without a GPU.
* The `prompt` field (max 224 tokens) is seeded with regional vocabulary
  so Whisper correctly transcribes retroflex Telugu consonants, Dakhni
  Hindi contractions, and Hinglish/Tenglish code-mix.
* `temperature=0` gives deterministic, highest-accuracy output for benchmarks.
* Audio is streamed as bytes — no temporary files are written to disk.
"""

from __future__ import annotations

import io
import time
from typing import Optional

from groq import Groq

from .config import (
    get_groq_api_key,
    WHISPER_MODEL,
    WHISPER_LANGUAGE_HINTS,
    MAX_AUDIO_BYTES,
)
from .logging_config import get_logger, log_model_call, log_audio_validation, get_current_request_id

logger = get_logger("ASR")

# ---------------------------------------------------------------------------
# Accent/vocabulary seeding prompts for Whisper
# These short phrases prime the model's vocabulary beam-search.
# ---------------------------------------------------------------------------

_ACCENT_PROMPTS: dict[str, str] = {
    "te": (
        "Telugu Telangana Andhra Pradesh Hyderabad. "
        "అవునా, కాదు, ఖుషీ, జనూర్, meeting కి రా, deadline miss అయింది, "
        "మీరు, తమరు, వస్తున్నారు, Tenglish code-mix."
    ),
    "hi": (
        "Hindi Hyderabadi Dakhni. "
        "काय करते हो, का रे, झट से, यार, Hinglish, "
        "bolte hain, kya baat hai, arre bhai, meeting cancel ho gayi."
    ),
    "en": (
        "Indian English. "
        "roti, chai, jugaad, prepone, do the needful, "
        "out of station, revert back."
    ),
}


def transcribe_audio(
    audio_bytes: bytes,
    language_hint: Optional[str] = None,
    filename: str = "audio.webm",
    dialect_hint: Optional[str] = None,
) -> dict:
    """
    Transcribe spoken audio using Groq Whisper-large-v3.

    Parameters
    ----------
    audio_bytes : bytes
        Raw audio data.  Accepts WebM, MP3, WAV, OGG, FLAC, M4A.
        Maximum size: 25 MB (Groq limit).
    language_hint : str | None
        ISO 639-1 code for the expected language ('te', 'hi', 'en').
        Pass None to let Whisper auto-detect (useful for code-mix).
    filename : str
        Filename sent to the API — determines format interpretation.

    Returns
    -------
    dict with keys:
        transcript    (str)   — raw transcription text
        language      (str)   — language detected / used
        duration_ms   (int)   — ASR wall-clock time in milliseconds
        model         (str)   — model identifier used
        error         (str | None) — set only on failure

    Raises
    ------
    ValueError  — if audio_bytes is empty or exceeds MAX_AUDIO_BYTES.
    EnvironmentError — if GROQ_API_KEY is not set.
    """
    request_id = get_current_request_id()

    # --- Input validation ------------------------------------------------
    if not audio_bytes:
        raise ValueError("audio_bytes must not be empty.")
    if len(audio_bytes) > MAX_AUDIO_BYTES:
        raise ValueError(
            f"Audio size {len(audio_bytes):,} bytes exceeds the "
            f"{MAX_AUDIO_BYTES // (1024*1024)} MB limit."
        )

    log_audio_validation(logger, len(audio_bytes), MAX_AUDIO_BYTES, True, request_id)

    # --- Build Whisper prompt hint ----------------------------------------
    lang_key = language_hint if language_hint in _ACCENT_PROMPTS else "en"
    accent_prompt = _ACCENT_PROMPTS.get(lang_key, "")

    if dialect_hint:
        dialect_label = dialect_hint.strip()
        if dialect_label and dialect_label.lower() not in accent_prompt.lower():
            accent_prompt = f"{accent_prompt} {dialect_label}.".strip()

    # Map language hint to Whisper-understood ISO code
    whisper_lang = WHISPER_LANGUAGE_HINTS.get(language_hint or "", None)

    # --- Call Groq -------------------------------------------------------
    client = Groq(api_key=get_groq_api_key())
    t0 = time.perf_counter()

    logger.debug(
        "ASR request | model=%s lang=%s filename=%s audio_size=%d req_id=%s",
        WHISPER_MODEL,
        whisper_lang or "auto",
        filename,
        len(audio_bytes),
        request_id,
    )

    try:
        response = client.audio.transcriptions.create(
            model=WHISPER_MODEL,
            file=(filename, io.BytesIO(audio_bytes)),
            language=whisper_lang,          # None → auto-detect
            prompt=accent_prompt,           # vocabulary seeding
            temperature=0,                  # deterministic
            response_format="verbose_json", # includes detected_language
        )
        duration_ms = int((time.perf_counter() - t0) * 1000)

        transcript = response.text.strip()
        detected_lang = getattr(response, "language", language_hint or "auto")

        log_model_call(logger, WHISPER_MODEL, "transcribe", duration_ms, request_id, success=True)

        logger.info(
            "ASR completed | transcript_len=%d lang=%s duration=%dms req_id=%s",
            len(transcript),
            detected_lang,
            duration_ms,
            request_id,
        )

        return {
            "transcript": transcript,
            "language": detected_lang,
            "duration_ms": duration_ms,
            "model": WHISPER_MODEL,
            "error": None,
        }

    except Exception as exc:  # noqa: BLE001
        duration_ms = int((time.perf_counter() - t0) * 1000)
        error_msg = str(exc)

        log_model_call(logger, WHISPER_MODEL, "transcribe", duration_ms, request_id, success=False, error=error_msg)

        logger.error("ASR failed | error=%s duration=%dms req_id=%s", error_msg, duration_ms, request_id)

        return {
            "transcript": "",
            "language": language_hint or "auto",
            "duration_ms": duration_ms,
            "model": WHISPER_MODEL,
            "error": error_msg,
        }