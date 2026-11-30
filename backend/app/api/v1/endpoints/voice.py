"""HTTP adapter for the read-only Sindhi Voice ML pipeline."""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path
from typing import Any, Callable

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile, status, Query
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response

from app.logging_config import (
    get_logger,
    log_pipeline_stage,
    get_current_request_id,
)

router = APIRouter()

_PROJECT_ROOT = Path(__file__).resolve().parents[5]
_ML_DIRECTORY = _PROJECT_ROOT / "ml"

if str(_ML_DIRECTORY) not in sys.path:
    sys.path.insert(0, str(_ML_DIRECTORY))

logger = get_logger("VOICE")


def _resolve_runtime_mode(get_groq_api_key: Callable[[], str]) -> dict[str, str | bool]:
    """Choose a safe runtime mode without changing the ML contributor's config module."""
    requested_mode = os.getenv("SINDHI_VOICE_MODE", "auto").strip().lower() or "auto"

    if requested_mode == "mock":
        return {
            "mode": "mock",
            "ready": True,
            "configuration_error": "",
            "message": "Mock mode is enabled. Audio is validated, but no Groq transcription, translation, or speech synthesis is performed.",
        }

    if requested_mode not in {"auto", "real"}:
        return {
            "mode": "mock",
            "ready": True,
            "configuration_error": "",
            "message": "Mock mode is enabled because SINDHI_VOICE_MODE must be auto, mock, or real.",
        }

    try:
        get_groq_api_key()
    except EnvironmentError as exc:
        if requested_mode == "real":
            return {
                "mode": "real",
                "ready": False,
                "configuration_error": str(exc),
                "message": "Real mode is selected but cannot start until GROQ_API_KEY is configured.",
            }

        return {
            "mode": "mock",
            "ready": True,
            "configuration_error": "",
            "message": "Mock mode is active because GROQ_API_KEY is not configured.",
        }

    return {
        "mode": "real",
        "ready": True,
        "configuration_error": "",
        "message": "Real voice mode is enabled. Requests use the configured ML pipeline.",
    }


def _mock_voice_response(source_lang: str, target_lang: str) -> dict[str, Any]:
    """Return a clearly labelled, schema-compatible development response with no fabricated translation."""
    return {
        "audio_base64": "",
        "latency": {"asr_ms": 0, "translation_ms": 0, "tts_ms": 0, "total_ms": 0},
        "message": "SIMULATED RESPONSE: audio upload was accepted, but no transcription, translation, or audio synthesis was performed.",
        "mode": "mock",
        "simulated": True,
        "source_lang": source_lang,
        "stages": {"asr": False, "translation": False, "tts": False},
        "target_lang": target_lang,
        "transcript": "SIMULATED — no speech transcription was run in mock mode.",
        "translated_text": "SIMULATED — no translation was generated in mock mode.",
        "voice": "",
    }


def _load_pipeline() -> tuple[Callable[..., dict[str, Any]], dict[str, str], int, Callable[[], str]]:
    """Load the ML contract lazily so a missing optional dependency is a 503, not an app crash."""
    try:
        from src import process_conversation
        from src.config import MAX_AUDIO_BYTES, SUPPORTED_LANGUAGES, get_groq_api_key
    except ModuleNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Voice pipeline dependencies are unavailable. Install backend requirements before using live voice translation.",
        ) from exc

    return process_conversation, SUPPORTED_LANGUAGES, MAX_AUDIO_BYTES, get_groq_api_key


@router.get("/capabilities")
async def get_voice_capabilities(request: Request) -> dict[str, Any]:
    """Return the language codes currently implemented by the local ML pipeline."""
    request_id = get_current_request_id()
    logger.debug("Capabilities request | req_id=%s", request_id)

    _, supported_languages, max_audio_bytes, get_groq_api_key = _load_pipeline()
    runtime = _resolve_runtime_mode(get_groq_api_key)

    logger.info(
        "Capabilities response | mode=%s ready=%s req_id=%s",
        runtime["mode"],
        runtime["ready"],
        request_id,
    )

    return {
        "configuration_error": runtime["configuration_error"],
        "message": runtime["message"],
        "mode": runtime["mode"],
        "ready": runtime["ready"],
        "supported_languages": [
            {"code": code, "name": name}
            for code, name in supported_languages.items()
        ],
        "supported_pairs": [
            {"source_lang": "te", "target_lang": "hi"},
            {"source_lang": "hi", "target_lang": "te"},
        ],
        "max_audio_bytes": max_audio_bytes,
    }


@router.post("/translate")
async def translate_voice_turn(
    request: Request,
    audio: UploadFile = File(..., description="Browser microphone recording"),
    source_lang: str = Form(..., description="Spoken language code"),
    target_lang: str = Form(..., description="Listener language code"),
    dialect_hint: str = Form("", description="Optional regional speech context"),
    source_dialect: str = Form("", description="User-selected source dialect"),
    speaking_style: str = Form("neutral", description="casual | neutral | formal"),
    regional_slang: bool = Form(True, description="Whether regional expressions are enabled"),
) -> dict[str, Any]:
    """Process one recorded turn: audio → transcript → translation → synthesised speech."""
    request_id = get_current_request_id()
    start_time = time.perf_counter()

    effective_dialect = source_dialect.strip() or dialect_hint.strip() or ""
    normalized_style = speaking_style.strip().lower() if speaking_style else "neutral"
    if normalized_style not in {"casual", "neutral", "formal"}:
        normalized_style = "neutral"

    logger.info(
        "Voice translate request | source=%s target=%s dialect=%s style=%s slang=%s size=unknown req_id=%s",
        source_lang,
        target_lang,
        effective_dialect or "none",
        normalized_style,
        regional_slang,
        request_id,
    )

    process_conversation, supported_languages, max_audio_bytes, get_groq_api_key = _load_pipeline()

    for field, language_code in (("source_lang", source_lang), ("target_lang", target_lang)):
        if language_code not in supported_languages:
            logger.warning(
                "Invalid language | field=%s code=%s available=%s req_id=%s",
                field,
                language_code,
                list(supported_languages.values()),
                request_id,
            )
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"{field}='{language_code}' is not enabled for live voice translation. "
                    f"Currently available: {', '.join(supported_languages.values())}."
                ),
            )

    audio_bytes = await audio.read()
    audio_size = len(audio_bytes)

    if not audio_bytes:
        logger.warning("Empty audio upload | req_id=%s", request_id)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The recording was empty. Please try again.",
        )

    if audio_size > max_audio_bytes:
        logger.warning(
            "Audio too large | size=%d limit=%d req_id=%s",
            audio_size,
            max_audio_bytes,
            request_id,
        )
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"The recording exceeds the {max_audio_bytes // (1024 * 1024)} MB upload limit.",
        )

    logger.debug("Audio validation passed | size=%d bytes req_id=%s", audio_size, request_id)

    runtime = _resolve_runtime_mode(get_groq_api_key)
    if runtime["mode"] == "mock":
        logger.info("Mock mode response | req_id=%s", request_id)
        return _mock_voice_response(source_lang, target_lang)

    if not runtime["ready"]:
        logger.error("Real mode not ready | error=%s req_id=%s", runtime["configuration_error"], request_id)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=runtime["configuration_error"] or "Real voice mode is not configured.",
        )

    try:
        result = await run_in_threadpool(
            process_conversation,
            audio_bytes=audio_bytes,
            source_lang=source_lang,
            target_lang=target_lang,
            dialect_hint=effective_dialect or None,
            source_dialect=effective_dialect or None,
            speaking_style=normalized_style,
            regional_slang=regional_slang,
            filename=audio.filename or "recording.webm",
        )
    except EnvironmentError as exc:
        logger.error("Pipeline environment error | error=%s req_id=%s", exc, request_id)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    if not result["success"]:
        logger.error("Pipeline failed | error=%s req_id=%s", result["error"], request_id)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=result["error"] or "The voice service could not process this turn.",
        )

    total_duration = (time.perf_counter() - start_time) * 1000
    logger.info(
        "Voice translate completed | total=%.2fms asr=%dms translation=%dms tts=%dms req_id=%s",
        total_duration,
        result["asr_ms"],
        result["translation_ms"],
        result["tts_ms"],
        request_id,
    )

    return {
        "transcript": result["transcript"],
        "translated_text": result["translated_text"],
        "source_lang": result["source_lang"],
        "target_lang": result["target_lang"],
        "voice": result["voice"],
        "audio_base64": result["audio_base64"],
        "message": "Real pipeline response.",
        "mode": "real",
        "simulated": False,
        "latency": {
            "asr_ms": result["asr_ms"],
            "translation_ms": result["translation_ms"],
            "tts_ms": result["tts_ms"],
            "total_ms": result["total_ms"],
        },
        "stages": result["stages"],
    }


@router.get("/tts")
async def synthesize_tts(
    request: Request,
    text: str = Query(..., description="Text to synthesize", min_length=1, max_length=500),
    language: str = Query(..., description="Language code (te, hi, en)", pattern="^(te|hi|en)$"),
    voice_name: str | None = Query(None, description="Optional voice override"),
) -> Response:
    """Synthesize text to speech using Edge-TTS neural voices.
    
    Returns MP3 audio bytes directly for browser playback.
    """
    request_id = get_current_request_id()
    logger.info("TTS demo request | language=%s text_len=%d req_id=%s", language, len(text), request_id)

    try:
        from src.tts import synthesize_speech
    except ModuleNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="TTS dependencies are unavailable.",
        ) from exc

    try:
        result = await run_in_threadpool(
            synthesize_speech,
            text=text.strip(),
            language=language,
            voice_name=voice_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        logger.error("TTS synthesis failed | error=%s req_id=%s", exc, request_id)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="TTS synthesis failed") from exc

    if result["error"]:
        logger.error("TTS returned error | error=%s req_id=%s", result["error"], request_id)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=result["error"])

    audio_bytes = result["audio_bytes"]
    if not audio_bytes:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="No audio generated")

    return Response(
        content=audio_bytes,
        media_type="audio/mpeg",
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "Content-Length": str(len(audio_bytes)),
            "Accept-Ranges": "bytes",
        },
    )