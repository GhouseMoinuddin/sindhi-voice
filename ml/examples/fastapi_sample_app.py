"""
fastapi_sample_app.py — Minimal FastAPI integration for the Sindhi Voice ML pipeline
======================================================================================
Run:
    cd ml/
    pip install -r requirements.txt
    uvicorn examples.fastapi_sample_app:app --reload --port 8000

Endpoints:
    POST /api/translate-voice          — full pipeline (audio in, audio + text out)
    GET  /api/health                   — liveness check
    GET  /api/voices                   — list available voices
    POST /api/translate-text           — text-only translation (no audio I/O)

This file is intentionally self-contained so the Full Stack teammate can
copy, adapt, or import it into the main backend without any ml/ internals.
"""

from __future__ import annotations

import sys
import os
from pathlib import Path

# Allow running directly from the examples/ directory
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, JSONResponse
import uvicorn

from src import process_conversation, translate_text, synthesize_speech
from src.config import NEURAL_VOICE_MAP, SUPPORTED_LANGUAGES

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

app = FastAPI(
    title="Sindhi Voice — ML API",
    description=(
        "Speech Recognition → Dialect-Aware Translation → Neural TTS pipeline "
        "for Telugu, Hindi, and English with regional dialect support."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Allow the React frontend (default CRA port) to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.get("/api/health")
def health_check():
    """Liveness probe — returns 200 when the service is up."""
    return {"status": "ok", "service": "sindhi-voice-ml"}


@app.get("/api/voices")
def list_voices():
    """Return available TTS voices keyed by language code."""
    return {
        "voices": NEURAL_VOICE_MAP,
        "languages": SUPPORTED_LANGUAGES,
    }


@app.post("/api/translate-voice")
async def translate_voice(
    audio: UploadFile = File(..., description="Audio file from browser mic (WebM/MP3/WAV)"),
    source_lang: str = Form(..., description="Source language code: te | hi | en"),
    target_lang: str = Form(..., description="Target language code: te | hi | en"),
    dialect_hint: str = Form("", description="Optional dialect hint, e.g. 'Telangana' or 'Dakhni'"),
    return_audio: bool = Form(True, description="If false, skip TTS and return text only"),
):
    """
    Full ML pipeline: audio → transcript → translated text → synthesised audio.

    **React integration example:**

    ```js
    const formData = new FormData();
    formData.append("audio", audioBlob, "recording.webm");
    formData.append("source_lang", "te");
    formData.append("target_lang", "hi");
    formData.append("dialect_hint", "Telangana");

    const res = await fetch("/api/translate-voice", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    // data.audio_base64 → decode and play as MP3
    // data.transcript   → show original text
    // data.translated_text → show translation
    ```
    """
    # Validate language codes
    for field, code in [("source_lang", source_lang), ("target_lang", target_lang)]:
        if code not in SUPPORTED_LANGUAGES:
            raise HTTPException(
                status_code=422,
                detail=f"{field}='{code}' is not supported. Use: {list(SUPPORTED_LANGUAGES)}",
            )

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Audio file is empty.")

    result = process_conversation(
        audio_bytes=audio_bytes,
        source_lang=source_lang,
        target_lang=target_lang,
        dialect_hint=dialect_hint or None,
        filename=audio.filename or "audio.webm",
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result["error"])

    # Return JSON (audio as base64 string — React can decode and play)
    return JSONResponse({
        "transcript": result["transcript"],
        "translated_text": result["translated_text"],
        "source_lang": result["source_lang"],
        "target_lang": result["target_lang"],
        "voice": result["voice"],
        "audio_base64": result["audio_base64"] if return_audio else "",
        "latency": {
            "asr_ms": result["asr_ms"],
            "translation_ms": result["translation_ms"],
            "tts_ms": result["tts_ms"],
            "total_ms": result["total_ms"],
        },
        "stages": result["stages"],
    })


@app.post("/api/translate-text")
async def translate_text_only(
    text: str = Form(..., description="Source text to translate"),
    source_lang: str = Form(..., description="Source language code: te | hi | en"),
    target_lang: str = Form(..., description="Target language code: te | hi | en"),
    dialect_hint: str = Form("", description="Optional dialect hint"),
    speak: bool = Form(False, description="If true, also synthesise TTS audio"),
):
    """
    Text-only translation — no audio input required.
    Optionally synthesises TTS audio for the translated text.
    """
    for field, code in [("source_lang", source_lang), ("target_lang", target_lang)]:
        if code not in SUPPORTED_LANGUAGES:
            raise HTTPException(
                status_code=422,
                detail=f"{field}='{code}' not supported. Use: {list(SUPPORTED_LANGUAGES)}",
            )

    trans = translate_text(
        text=text,
        source_lang=source_lang,
        target_lang=target_lang,
        dialect_hint=dialect_hint or None,
    )

    if trans["error"]:
        raise HTTPException(status_code=500, detail=trans["error"])

    response_body = {
        "original_text": text,
        "translated_text": trans["translated_text"],
        "source_lang": source_lang,
        "target_lang": target_lang,
        "translation_ms": trans["duration_ms"],
        "audio_base64": "",
        "voice": "",
    }

    if speak:
        tts = synthesize_speech(trans["translated_text"], language=target_lang)
        if not tts["error"]:
            import base64
            response_body["audio_base64"] = base64.b64encode(tts["audio_bytes"]).decode()
            response_body["voice"] = tts["voice"]

    return JSONResponse(response_body)


# ---------------------------------------------------------------------------
# Dev entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    uvicorn.run("examples.fastapi_sample_app:app", host="0.0.0.0", port=8000, reload=True)
