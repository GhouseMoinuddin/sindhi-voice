"""Room management endpoints for Sindhi Voice conversations."""

from __future__ import annotations

import uuid
from typing import Any
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect, status, Body
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from app.logging_config import (
    get_logger,
    log_ws_event,
    set_request_id,
    clear_request_id,
)

router = APIRouter()

logger = get_logger("ROOMS")


class CreateRoomRequest(BaseModel):
    name: str
    language_code: str
    dialect: str = ""
    speaking_style: str = "neutral"
    regional_slang: bool = True


class JoinRoomRequest(BaseModel):
    name: str
    language_code: str
    dialect: str = ""
    speaking_style: str = "neutral"
    regional_slang: bool = True


@dataclass
class Participant:
    """A participant in a conversation room."""
    participant_id: str
    name: str
    language_code: str
    dialect: str
    speaking_style: str
    regional_slang: bool
    connected: bool = False
    websocket: WebSocket | None = None
    joined_at: datetime = field(default_factory=datetime.utcnow)


@dataclass
class Room:
    """A conversation room with up to two participants."""
    room_id: str
    room_code: str
    created_at: datetime = field(default_factory=datetime.utcnow)
    expires_at: datetime = field(default_factory=lambda: datetime.utcnow() + timedelta(hours=2))
    participants: dict[str, Participant] = field(default_factory=dict)
    host_id: str | None = None

    def is_full(self) -> bool:
        return len(self.participants) >= 2

    def is_expired(self) -> bool:
        return datetime.utcnow() > self.expires_at

    def get_other_participant(self, participant_id: str) -> Participant | None:
        for p in self.participants.values():
            if p.participant_id != participant_id:
                return p
        return None

    def has_connected_participants(self) -> bool:
        return any(p.connected for p in self.participants.values())


rooms: dict[str, Room] = {}


def _cleanup_expired_rooms() -> None:
    """Remove expired rooms from memory."""
    expired = [room_id for room_id, room in rooms.items() if room.is_expired()]
    for room_id in expired:
        del rooms[room_id]
        logger.info("Room expired and removed | room_id=%s", room_id)


def _generate_room_code() -> str:
    """Generate a human-readable room code."""
    return str(uuid.uuid4())[:8].upper()


@router.post("")
async def create_room(
    request: CreateRoomRequest = Body(...),
) -> dict[str, Any]:
    """Create a new conversation room."""
    _cleanup_expired_rooms()

    room_id = str(uuid.uuid4())
    room_code = _generate_room_code()
    participant_id = str(uuid.uuid4())[:12]

    participant = Participant(
        participant_id=participant_id,
        name=request.name,
        language_code=request.language_code,
        dialect=request.dialect,
        speaking_style=request.speaking_style,
        regional_slang=request.regional_slang,
    )

    room = Room(room_id=room_id, room_code=room_code, host_id=participant_id)
    room.participants[participant_id] = participant

    rooms[room_id] = room

    logger.info(
        "Room created | room_id=%s room_code=%s participant_id=%s participant_count=%s",
        room_id,
        room_code,
        participant_id,
        1,
    )

    return {
        "room_id": room_id,
        "room_code": room_code,
        "participant_id": participant_id,
        "invitation_link": f"/join/{room_code}",
        "participant": {
            "participant_id": participant_id,
            "name": request.name,
            "language_code": request.language_code,
            "dialect": request.dialect,
            "speaking_style": request.speaking_style,
            "regional_slang": request.regional_slang,
        },
    }


@router.post("/{room_code}/join")
async def join_room(
    room_code: str,
    request: JoinRoomRequest = Body(...),
) -> dict[str, Any]:
    """Join an existing conversation room using room code."""
    _cleanup_expired_rooms()

    room = None
    for r in rooms.values():
        if r.room_code.upper() == room_code.upper():
            room = r
            break

    if not room:
        logger.warning("Join failed: room not found | room_code=%s", room_code)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found. The room may not exist or has expired.",
        )

    if room.is_full():
        logger.warning("Join failed: room full | room_id=%s room_code=%s", room.room_id, room_code)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Room is full. This conversation is limited to two participants.",
        )

    participant_id = str(uuid.uuid4())[:12]

    participant = Participant(
        participant_id=participant_id,
        name=request.name,
        language_code=request.language_code,
        dialect=request.dialect,
        speaking_style=request.speaking_style,
        regional_slang=request.regional_slang,
    )

    room.participants[participant_id] = participant

    logger.info(
        "Participant joined room | room_id=%s room_code=%s participant_id=%s participant_count=%s",
        room.room_id,
        room_code,
        participant_id,
        len(room.participants),
    )

    other = room.get_other_participant(participant_id)
    return {
        "room_id": room.room_id,
        "room_code": room_code,
        "participant_id": participant_id,
        "participant": {
            "participant_id": participant_id,
            "name": request.name,
            "language_code": request.language_code,
            "dialect": request.dialect,
            "speaking_style": request.speaking_style,
            "regional_slang": request.regional_slang,
        },
        "other_participant": {
            "participant_id": other.participant_id,
            "name": other.name,
            "language_code": other.language_code,
            "dialect": other.dialect,
            "speaking_style": other.speaking_style,
            "regional_slang": other.regional_slang,
        } if other else None,
    }


@router.get("/{room_id}")
async def get_room(room_id: str) -> dict[str, Any]:
    """Get room information."""
    _cleanup_expired_rooms()

    room = rooms.get(room_id)
    if not room:
        logger.warning("Get room failed: not found | room_id=%s", room_id)
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found or expired.",
        )

    participants = [
        {
            "participant_id": p.participant_id,
            "name": p.name,
            "language_code": p.language_code,
            "dialect": p.dialect,
            "speaking_style": p.speaking_style,
            "regional_slang": p.regional_slang,
            "connected": p.connected,
            "joined_at": p.joined_at.isoformat(),
            "is_host": p.participant_id == room.host_id,
        }
        for p in room.participants.values()
    ]

    return {
        "room_id": room.room_id,
        "room_code": room.room_code,
        "created_at": room.created_at.isoformat(),
        "expires_at": room.expires_at.isoformat(),
        "participants": participants,
        "participant_count": len(participants),
        "is_full": room.is_full(),
    }


async def _process_voice_turn(
    audio_bytes: bytes,
    source_lang: str,
    target_lang: str,
    dialect: str,
    speaking_style: str,
    regional_slang: bool,
) -> dict[str, Any]:
    """Process a voice turn using the existing ML pipeline."""
    from .voice import _load_pipeline, _mock_voice_response, _resolve_runtime_mode

    process_conversation, supported_languages, max_audio_bytes, get_groq_api_key = _load_pipeline()

    runtime = _resolve_runtime_mode(get_groq_api_key)

    if runtime["mode"] == "mock":
        return _mock_voice_response(source_lang, target_lang)

    if not runtime["ready"]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=runtime.get("configuration_error", "Real voice mode is not configured."),
        )

    if len(audio_bytes) > max_audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Audio exceeds {max_audio_bytes // (1024 * 1024)} MB limit.",
        )

    result = await run_in_threadpool(
        process_conversation,
        audio_bytes=audio_bytes,
        source_lang=source_lang,
        target_lang=target_lang,
        dialect_hint=dialect or None,
        source_dialect=dialect or None,
        speaking_style=speaking_style,
        regional_slang=regional_slang,
        filename="room_turn.webm",
    )

    if not result.get("success"):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=result.get("error") or "Voice service could not process turn.",
        )

    return {
        "transcript": result.get("transcript", ""),
        "translated_text": result.get("translated_text", ""),
        "source_lang": result.get("source_lang", source_lang),
        "target_lang": result.get("target_lang", target_lang),
        "voice": result.get("voice", ""),
        "audio_base64": result.get("audio_base64", ""),
        "message": "Real pipeline response.",
        "mode": "real",
        "simulated": False,
        "latency": {
            "asr_ms": result.get("asr_ms", 0),
            "translation_ms": result.get("translation_ms", 0),
            "tts_ms": result.get("tts_ms", 0),
            "total_ms": result.get("total_ms", 0),
        },
        "stages": result.get("stages", {"asr": True, "translation": True, "tts": True}),
    }


@router.websocket("/{room_id}/ws")
async def room_websocket(
    websocket: WebSocket,
    room_id: str,
    participant_id: str = Query(..., description="Participant ID"),
) -> None:
    """WebSocket endpoint for room communication."""
    await websocket.accept()

    _cleanup_expired_rooms()

    room = rooms.get(room_id)
    if not room:
        logger.warning("WebSocket rejected: room not found | room_id=%s participant_id=%s", room_id, participant_id)
        await websocket.send_json({"type": "error", "code": "room_not_found", "message": "Room not found or expired."})
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    participant = room.participants.get(participant_id)
    if not participant:
        logger.warning("WebSocket rejected: participant not found in room | room_id=%s participant_id=%s", room_id, participant_id)
        await websocket.send_json({"type": "error", "code": "participant_not_found", "message": "Participant not found in room."})
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    participant.connected = True
    participant.websocket = websocket

    connection_id = str(uuid.uuid4())[:12]
    set_request_id(connection_id)

    log_ws_event(logger, "ROOM_CONNECT", connection_id, f"room={room_id} participant={participant_id}")

    other = room.get_other_participant(participant_id)

    await websocket.send_json({
        "type": "room_joined",
        "connection_id": connection_id,
        "room_id": room_id,
        "participant_id": participant_id,
        "your_language": participant.language_code,
        "your_dialect": participant.dialect,
        "other_participant": {
            "participant_id": other.participant_id,
            "name": other.name,
            "language_code": other.language_code,
            "dialect": other.dialect,
            "speaking_style": other.speaking_style,
            "regional_slang": other.regional_slang,
        } if other else None,
        "waiting_for_partner": other is None or not other.connected,
    })

    if other and other.connected and other.websocket:
        try:
            await other.websocket.send_json({
                "type": "partner_connected",
                "partner": {
                    "participant_id": participant_id,
                    "name": participant.name,
                    "language_code": participant.language_code,
                    "dialect": participant.dialect,
                    "speaking_style": participant.speaking_style,
                    "regional_slang": participant.regional_slang,
                },
            })
        except Exception:
            pass

    audio_chunks: list[bytes] = []
    is_processing = False

    try:
        while True:
            message = await websocket.receive()

            if message["type"] == "websocket.disconnect":
                log_ws_event(logger, "ROOM_DISCONNECT", connection_id, f"room={room_id} participant={participant_id}")
                break

            if message["type"] != "websocket.receive":
                continue

            if "bytes" in message and message["bytes"] is not None:
                chunk = message["bytes"]
                audio_chunks.append(chunk)
                continue

            if "text" in message and message["text"] is not None:
                try:
                    import json
                    data = json.loads(message["text"])
                except json.JSONDecodeError:
                    await websocket.send_json({"type": "error", "code": "invalid_message", "message": "Unable to parse message."})
                    continue

                msg_type = data.get("type")

                if msg_type == "end_of_audio":
                    if is_processing:
                        await websocket.send_json({"type": "error", "code": "busy", "message": "A voice turn is already being processed."})
                        continue

                    if not audio_chunks:
                        await websocket.send_json({"type": "error", "code": "empty_audio", "message": "No audio was recorded."})
                        continue

                    is_processing = True
                    audio_bytes = b"".join(audio_chunks)
                    audio_chunks.clear()

                    other_participant = room.get_other_participant(participant_id)
                    if not other_participant:
                        await websocket.send_json({"type": "error", "code": "no_partner", "message": "No conversation partner connected."})
                        is_processing = False
                        continue

                    await websocket.send_json({
                        "type": "translation_started",
                        "turn_id": None,
                        "to_participant_id": other_participant.participant_id,
                    })

                    try:
                        result = await _process_voice_turn(
                            audio_bytes=audio_bytes,
                            source_lang=participant.language_code,
                            target_lang=other_participant.language_code,
                            dialect=participant.dialect,
                            speaking_style=participant.speaking_style,
                            regional_slang=participant.regional_slang,
                        )

                        turn_id = str(uuid.uuid4())[:12]

                        turn_payload = {
                            "turn_id": turn_id,
                            "from_participant_id": participant_id,
                            "from_name": participant.name,
                            "source_lang": result["source_lang"],
                            "target_lang": result["target_lang"],
                            "transcript": result["transcript"],
                            "translated_text": result["translated_text"],
                            "audio_base64": result["audio_base64"],
                            "voice": result["voice"],
                            "latency": result["latency"],
                            "simulated": result["simulated"],
                        }

                        # Echo the completed turn back to the sender so they see their own message.
                        await websocket.send_json({"type": "turn_sent", "is_outgoing": True, **turn_payload})

                        # Deliver the translated turn to the intended recipient only.
                        if other_participant.websocket:
                            await other_participant.websocket.send_json({
                                "type": "turn_received",
                                "to_participant_id": other_participant.participant_id,
                                "is_outgoing": False,
                                **turn_payload,
                            })

                    except HTTPException as exc:
                        await websocket.send_json({"type": "translation_failed", "message": exc.detail})
                    except Exception as exc:
                        logger.exception("Voice processing error", exc_info=exc)
                        await websocket.send_json({"type": "translation_failed", "message": "Failed to process voice turn."})

                    is_processing = False

                elif msg_type == "cancel":
                    audio_chunks.clear()
                    is_processing = False
                    await websocket.send_json({"type": "cancelled", "message": "Recording cancelled."})

                elif msg_type == "leave":
                    break

    except WebSocketDisconnect:
        log_ws_event(logger, "ROOM_DISCONNECT", connection_id, f"room={room_id} participant={participant_id} client_disconnected")
    except Exception as exc:
        log_ws_event(logger, "ROOM_ERROR", connection_id, f"room={room_id} error={exc}")
        logger.exception("Room WebSocket error", exc_info=exc)
    finally:
        participant.connected = False
        participant.websocket = None

        other = room.get_other_participant(participant_id)
        if other and other.connected and other.websocket:
            try:
                await other.websocket.send_json({
                    "type": "partner_disconnected",
                    "participant_id": participant_id,
                })
            except Exception:
                pass

        # Only remove room if no participants are connected AND room is expired
        # This prevents premature deletion during reconnection scenarios
        if not room.has_connected_participants() and room.is_expired():
            if room_id in rooms:
                del rooms[room_id]
                logger.info("Room removed after all participants disconnected and expired | room_id=%s", room_id)
        elif not room.has_connected_participants():
            logger.info("Room empty but not expired, retaining for potential reconnection | room_id=%s expires_at=%s", room_id, room.expires_at.isoformat())

        clear_request_id()