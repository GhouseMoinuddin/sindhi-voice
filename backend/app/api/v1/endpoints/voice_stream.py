"""WebSocket adapter for real-time Sindhi Voice communication.

Provides a WebSocket endpoint for chunked audio streaming and incremental
result delivery, reusing the existing ML pipeline from ``voice.py`` without
modifying the ML contributor's implementation.

Protocol (client -> server):
  - binary frame  : raw audio chunk (WebM/Opus from MediaRecorder)
  - text frame    : {"type": "config", ...} | {"type": "end_of_audio"} | {"type": "cancel"}

Protocol (server -> client):
  - text frame    : connection_established | audio_chunk_received |
                    transcription_result | translation_result |
                    generated_audio | simulated_response | error
"""

from __future__ import annotations

import json
import time
import uuid
from typing import Any

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect, status

from .voice import _load_pipeline, _mock_voice_response, _resolve_runtime_mode
from app.logging_config import (
    get_logger,
    log_ws_event,
    log_pipeline_stage,
    set_request_id,
    clear_request_id,
    get_current_request_id,
)

router = APIRouter()

logger = get_logger("VOICE_WS")


def _error_frame(code: str, message: str, recoverable: bool = True) -> dict[str, Any]:
    return {"type": "error", "code": code, "message": message, "recoverable": recoverable}


@router.websocket("/stream")
async def voice_stream(
    websocket: WebSocket,
    source_lang: str = Query(..., description="Spoken language code"),
    target_lang: str = Query(..., description="Listener language code"),
    dialect_hint: str = Query("", description="Optional regional speech context"),
    source_dialect: str = Query("", description="User-selected source dialect"),
    speaking_style: str = Query("neutral", description="casual | neutral | formal"),
    regional_slang: bool = Query(True, description="Whether regional expressions are enabled"),
) -> None:
    """WebSocket endpoint for real-time voice translation."""
    await websocket.accept()
    connection_id = str(uuid.uuid4())[:12]
    audio_chunks: list[bytes] = []
    is_processing = False

    def _normalize_style(value: str) -> str:
        style = (value or "neutral").strip().lower()
        return style if style in {"casual", "neutral", "formal"} else "neutral"

    speaking_style = _normalize_style(speaking_style)
    effective_dialect = source_dialect.strip() or dialect_hint.strip()

    # Set request ID for this connection
    request_id = connection_id
    set_request_id(request_id)

    log_ws_event(logger, "CONNECT", connection_id, f"source={source_lang} target={target_lang}")

    try:
        process_conversation, supported_languages, max_audio_bytes, get_groq_api_key = (
            _load_pipeline()
        )
    except Exception:
        log_ws_event(logger, "ERROR", connection_id, "pipeline_unavailable")
        await websocket.send_json(
            _error_frame(
                "pipeline_unavailable",
                "Voice pipeline dependencies are unavailable.",
                recoverable=False,
            )
        )
        await websocket.close(code=status.WS_1011_INTERNAL_ERROR)
        clear_request_id()
        return

    for field, language_code in (("source_lang", source_lang), ("target_lang", target_lang)):
        if language_code not in supported_languages:
            log_ws_event(logger, "ERROR", connection_id, f"invalid_language field={field} code={language_code}")
            await websocket.send_json(
                _error_frame(
                    "invalid_language",
                    f"{field}='{language_code}' is not enabled for live voice translation. "
                    f"Currently available: {', '.join(supported_languages.values())}.",
                )
            )
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            clear_request_id()
            return

    runtime = _resolve_runtime_mode(get_groq_api_key)

    await websocket.send_json(
        {
            "type": "connection_established",
            "connection_id": connection_id,
            "mode": runtime["mode"],
            "ready": runtime["ready"],
            "configuration_error": runtime.get("configuration_error", ""),
            "message": runtime["message"],
            "supported_languages": [
                {"code": code, "name": name} for code, name in supported_languages.items()
            ],
            "supported_pairs": [
                {"source_lang": "te", "target_lang": "hi"},
                {"source_lang": "hi", "target_lang": "te"},
            ],
            "max_audio_bytes": max_audio_bytes,
        }
    )

    async def _run_pipeline_in_threadpool(fn, **kwargs: Any) -> dict[str, Any]:
        from fastapi.concurrency import run_in_threadpool

        return await run_in_threadpool(fn, **kwargs)

    async def _process_turn() -> None:
        nonlocal is_processing
        if not audio_chunks:
            await websocket.send_json(
                _error_frame(
                    "empty_audio", "No audio was recorded. Please speak and try again."
                )
            )
            is_processing = False
            return

        audio_bytes = b"".join(audio_chunks)
        audio_chunks.clear()

        if runtime["mode"] == "mock":
            log_pipeline_stage(logger, "ASR", "MOCK", 0, request_id)
            log_pipeline_stage(logger, "TRANSLATION", "MOCK", 0, request_id)
            log_pipeline_stage(logger, "TTS", "MOCK", 0, request_id)
            mock_response = _mock_voice_response(source_lang, target_lang)
            await websocket.send_json(
                {
                    "type": "simulated_response",
                    **mock_response,
                }
            )
            is_processing = False
            return

        if not runtime["ready"]:
            await websocket.send_json(
                _error_frame(
                    "not_ready",
                    runtime.get("configuration_error", "")
                    or "Real voice mode is not configured.",
                    recoverable=False,
                )
            )
            is_processing = False
            return

        try:
            result = await _run_pipeline_in_threadpool(
                process_conversation,
                audio_bytes=audio_bytes,
                source_lang=source_lang,
                target_lang=target_lang,
                dialect_hint=effective_dialect or None,
                source_dialect=effective_dialect or None,
                speaking_style=speaking_style,
                regional_slang=regional_slang,
                filename="streaming.webm",
            )
        except EnvironmentError as exc:
            log_ws_event(logger, "ERROR", connection_id, f"config_error={exc}")
            await websocket.send_json(_error_frame("config_error", str(exc), recoverable=False))
            is_processing = False
            return

        if not result.get("success"):
            log_ws_event(logger, "ERROR", connection_id, f"pipeline_error={result.get('error')}")
            await websocket.send_json(
                _error_frame(
                    "pipeline_error",
                    result.get("error") or "The voice service could not process this turn.",
                )
            )
            is_processing = False
            return

        log_pipeline_stage(logger, "ASR", "COMPLETED", result.get("asr_ms", 0), request_id)
        log_pipeline_stage(logger, "TRANSLATION", "COMPLETED", result.get("translation_ms", 0), request_id)

        await websocket.send_json(
            {
                "type": "transcription_result",
                "transcript": result.get("transcript", ""),
                "language": result.get("source_lang", source_lang),
                "asr_ms": result.get("asr_ms", 0),
            }
        )
        await websocket.send_json(
            {
                "type": "translation_result",
                "translated_text": result.get("translated_text", ""),
                "source_lang": result.get("source_lang", source_lang),
                "target_lang": result.get("target_lang", target_lang),
                "translation_ms": result.get("translation_ms", 0),
            }
        )
        await websocket.send_json(
            {
                "type": "generated_audio",
                "audio_base64": result.get("audio_base64", ""),
                "voice": result.get("voice", ""),
                "tts_ms": result.get("tts_ms", 0),
                "total_ms": result.get("total_ms", 0),
                "stages": result.get("stages", {"asr": True, "translation": True, "tts": True}),
            }
        )

    try:
        while True:
            message = await websocket.receive()

            if message["type"] == "websocket.disconnect":
                log_ws_event(logger, "DISCONNECT", connection_id)
                break

            if message["type"] != "websocket.receive":
                continue

            if "bytes" in message and message["bytes"] is not None:
                chunk = message["bytes"]
                accumulated = b"".join(audio_chunks) + chunk
                if len(accumulated) > max_audio_bytes:
                    audio_chunks.clear()
                    await websocket.send_json(
                        _error_frame(
                            "audio_too_large",
                            f"The recording exceeds the {max_audio_bytes // (1024 * 1024)} MB upload limit.",
                        )
                    )
                    continue

                audio_chunks.append(chunk)
                await websocket.send_json(
                    {
                        "type": "audio_chunk_received",
                        "chunk_index": len(audio_chunks),
                        "total_bytes_received": len(accumulated),
                        "message": "Audio chunk accepted",
                    }
                )
                continue

            if "text" in message and message["text"] is not None:
                try:
                    data = json.loads(message["text"])
                except json.JSONDecodeError:
                    await websocket.send_json(
                        _error_frame(
                            "invalid_message",
                            "Unable to parse control message as JSON.",
                        )
                    )
                    continue

                msg_type = data.get("type")

                if msg_type == "config":
                    new_source = data.get("source_lang", source_lang)
                    new_target = data.get("target_lang", target_lang)
                    if (
                        new_source in supported_languages
                        and new_target in supported_languages
                    ):
                        source_lang = new_source
                        target_lang = new_target
                    dialect_hint = data.get("dialect_hint", dialect_hint or "")
                    source_dialect = data.get("source_dialect", source_dialect or "")
                    speaking_style = _normalize_style(data.get("speaking_style", speaking_style))
                    regional_slang = bool(data.get("regional_slang", regional_slang))
                    effective_dialect = source_dialect.strip() or dialect_hint.strip()
                    log_ws_event(logger, "CONFIG", connection_id, f"source={source_lang} target={target_lang} dialect={effective_dialect or 'none'}")
                    await websocket.send_json(
                        {
                            "type": "config_acknowledged",
                            "source_lang": source_lang,
                            "target_lang": target_lang,
                            "dialect_hint": effective_dialect,
                        }
                    )
                    continue

                if msg_type == "end_of_audio":
                    if is_processing:
                        await websocket.send_json(
                            _error_frame(
                                "busy", "A voice turn is already being processed."
                            )
                        )
                        continue
                    is_processing = True
                    log_ws_event(logger, "END_OF_AUDIO", connection_id, f"chunks={len(audio_chunks)}")
                    await _process_turn()
                    continue

                if msg_type == "cancel":
                    audio_chunks.clear()
                    is_processing = False
                    log_ws_event(logger, "CANCEL", connection_id)
                    await websocket.send_json(
                        {"type": "cancelled", "message": "Recording cancelled."}
                    )
                    continue

                await websocket.send_json(
                    _error_frame(
                        "unknown_message_type", f"Unknown message type: {msg_type!r}"
                    )
                )

    except WebSocketDisconnect:
        log_ws_event(logger, "DISCONNECT", connection_id, "client_disconnected")
    except Exception as exc:
        log_ws_event(logger, "ERROR", connection_id, f"unexpected_error={exc}")
        logger.exception("WebSocket error | conn_id=%s", connection_id)
    finally:
        audio_chunks.clear()
        clear_request_id()