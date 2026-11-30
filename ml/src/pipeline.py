"""
pipeline.py — Orchestrator: Full Audio → Text → Translation → Audio
====================================================================
process_conversation(audio_bytes, source_lang, target_lang, ...) -> dict

Chains the three ML stages (ASR → Translation → TTS) into a single call
and returns a comprehensive response object including per-stage and total
latency metrics.

The returned dict is the canonical schema consumed by the FastAPI backend:

    {
        "transcript":        str,
        "translated_text":   str,
        "audio_bytes":       bytes,
        "audio_base64":      str,          # base64-encoded MP3 for JSON transport
        "source_lang":       str,
        "target_lang":       str,
        "voice":             str,
        "asr_ms":            int,
        "translation_ms":    int,
        "tts_ms":            int,
        "total_ms":          int,
        "success":           bool,
        "error":             str | None,
        "stages":            dict         # per-stage success flags
    }

Design decisions
----------------
* Fail-fast: if ASR yields an empty transcript, skip translation & TTS
  and return a structured error immediately.
* audio_base64 is included for JSON-serialisable transport over HTTP.
* All timings are wall-clock perf_counter deltas (ms precision).
* dialect_hint is threaded through to the translator for downstream context.
"""

from __future__ import annotations

import base64
import time
from typing import Optional

from .asr import transcribe_audio
from .translator import translate_text
from .tts import synthesize_speech
from .logging_config import get_logger, log_pipeline_stage, get_current_request_id

logger = get_logger("PIPELINE")


def process_conversation(
    audio_bytes: bytes,
    source_lang: str,
    target_lang: str,
    dialect_hint: Optional[str] = None,
    filename: str = "audio.webm",
    voice_name: Optional[str] = None,
    source_dialect: Optional[str] = None,
    speaking_style: str = "neutral",
    regional_slang: bool = True,
) -> dict:
    """
    Run the complete Sindhi Voice ML pipeline on a single audio utterance.

    Parameters
    ----------
    audio_bytes : bytes
        Raw audio (WebM, MP3, WAV, etc.) from the browser microphone.
    source_lang : str
        Language spoken in the audio ('te', 'hi', 'en').
    target_lang : str
        Language to translate into and speak back ('te', 'hi', 'en').
    dialect_hint : str | None
        Optional dialect label, e.g. 'Telangana', 'Dakhni', 'Hinglish'.
    filename : str
        Filename hint for Whisper MIME inference (default: 'audio.webm').
    voice_name : str | None
        Override TTS voice; None uses the default for target_lang.

    Returns
    -------
    dict — see module docstring for full schema.
    """
    request_id = get_current_request_id()
    pipeline_start = time.perf_counter()

    effective_dialect = (source_dialect or dialect_hint or "").strip() or None
    normalized_style = (speaking_style or "neutral").strip().lower()
    if normalized_style not in {"casual", "neutral", "formal"}:
        normalized_style = "neutral"

    logger.info(
        "Pipeline started | source=%s target=%s dialect=%s style=%s slang=%s audio_size=%d req_id=%s",
        source_lang,
        target_lang,
        effective_dialect or "none",
        normalized_style,
        regional_slang,
        len(audio_bytes),
        request_id,
    )

    result: dict = {
        "transcript": "",
        "translated_text": "",
        "audio_bytes": b"",
        "audio_base64": "",
        "source_lang": source_lang,
        "target_lang": target_lang,
        "voice": "",
        "asr_ms": 0,
        "translation_ms": 0,
        "tts_ms": 0,
        "total_ms": 0,
        "success": False,
        "error": None,
        "stages": {
            "asr": False,
            "translation": False,
            "tts": False,
        },
    }

    # ------------------------------------------------------------------
    # Stage 1 — Automatic Speech Recognition
    # ------------------------------------------------------------------
    asr_result = transcribe_audio(
        audio_bytes=audio_bytes,
        language_hint=source_lang,
        filename=filename,
        dialect_hint=effective_dialect,
    )
    result["asr_ms"] = asr_result["duration_ms"]

    if asr_result["error"]:
        result["error"] = f"[ASR] {asr_result['error']}"
        result["total_ms"] = int((time.perf_counter() - pipeline_start) * 1000)
        log_pipeline_stage(logger, "ASR", "FAILED", asr_result["duration_ms"], request_id, f"error={asr_result['error']}")
        logger.error("Pipeline failed at ASR | error=%s req_id=%s", asr_result["error"], request_id)
        return result

    transcript = asr_result["transcript"]
    if not transcript:
        result["error"] = "[ASR] Empty transcript — no speech detected."
        result["total_ms"] = int((time.perf_counter() - pipeline_start) * 1000)
        log_pipeline_stage(logger, "ASR", "EMPTY", asr_result["duration_ms"], request_id)
        logger.warning("Pipeline failed: empty transcript | req_id=%s", request_id)
        return result

    result["transcript"] = transcript
    result["stages"]["asr"] = True
    log_pipeline_stage(logger, "ASR", "COMPLETED", asr_result["duration_ms"], request_id, f"transcript_len={len(transcript)}")

    # ------------------------------------------------------------------
    # Stage 2 — Dialect-Aware Translation
    # ------------------------------------------------------------------
    trans_result = translate_text(
        text=transcript,
        source_lang=source_lang,
        target_lang=target_lang,
        dialect_hint=effective_dialect,
        speaking_style=normalized_style,
        regional_slang=regional_slang,
    )
    result["translation_ms"] = trans_result["duration_ms"]

    if trans_result["error"]:
        result["error"] = f"[Translation] {trans_result['error']}"
        result["total_ms"] = int((time.perf_counter() - pipeline_start) * 1000)
        log_pipeline_stage(logger, "TRANSLATION", "FAILED", trans_result["duration_ms"], request_id, f"error={trans_result['error']}")
        logger.error("Pipeline failed at Translation | error=%s req_id=%s", trans_result["error"], request_id)
        return result

    translated_text = trans_result["translated_text"]
    if not translated_text:
        result["error"] = "[Translation] Empty translation returned."
        result["total_ms"] = int((time.perf_counter() - pipeline_start) * 1000)
        log_pipeline_stage(logger, "TRANSLATION", "EMPTY", trans_result["duration_ms"], request_id)
        logger.warning("Pipeline failed: empty translation | req_id=%s", request_id)
        return result

    result["translated_text"] = translated_text
    result["stages"]["translation"] = True
    log_pipeline_stage(logger, "TRANSLATION", "COMPLETED", trans_result["duration_ms"], request_id, f"translated_len={len(translated_text)}")

    # ------------------------------------------------------------------
    # Stage 3 — Neural Text-to-Speech
    # ------------------------------------------------------------------
    tts_result = synthesize_speech(
        text=translated_text,
        language=target_lang,
        voice_name=voice_name,
    )
    result["tts_ms"] = tts_result["duration_ms"]
    result["voice"] = tts_result["voice"]

    if tts_result["error"]:
        result["error"] = f"[TTS] {tts_result['error']}"
        result["total_ms"] = int((time.perf_counter() - pipeline_start) * 1000)
        log_pipeline_stage(logger, "TTS", "FAILED", tts_result["duration_ms"], request_id, f"error={tts_result['error']}")
        logger.error("Pipeline failed at TTS | error=%s req_id=%s", tts_result["error"], request_id)
        return result

    audio = tts_result["audio_bytes"]
    result["audio_bytes"] = audio
    result["audio_base64"] = base64.b64encode(audio).decode("utf-8")
    result["stages"]["tts"] = True
    log_pipeline_stage(logger, "TTS", "COMPLETED", tts_result["duration_ms"], request_id, f"audio_size={len(audio)} voice={tts_result['voice']}")

    # ------------------------------------------------------------------
    # Finalise
    # ------------------------------------------------------------------
    result["total_ms"] = int((time.perf_counter() - pipeline_start) * 1000)
    result["success"] = True

    logger.info(
        "Pipeline completed | total=%dms asr=%dms translation=%dms tts=%dms req_id=%s",
        result["total_ms"],
        result["asr_ms"],
        result["translation_ms"],
        result["tts_ms"],
        request_id,
    )

    return result