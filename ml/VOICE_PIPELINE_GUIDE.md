# Voice Pipeline Integration Guide

> **Audience:** Full Stack teammate integrating the ML pipeline into the FastAPI backend and React frontend.  
> **ML Module location:** `ml/` folder on the `ml` branch.

---

## Table of Contents

1. [How the Pipeline Works](#1-how-the-pipeline-works)
2. [End-to-End Sequence Walkthrough](#2-end-to-end-sequence-walkthrough)
3. [FastAPI Integration](#3-fastapi-integration)
4. [React Frontend Wiring](#4-react-frontend-wiring)
5. [Model & Voice Rationale](#5-model--voice-rationale)
6. [Error Handling Contract](#6-error-handling-contract)
7. [Environment Setup](#7-environment-setup)
8. [Latency Budget](#8-latency-budget)

---

## 1. How the Pipeline Works

The ML engine transforms a **spoken audio utterance** into **spoken audio in another language** through three chained stages:

```
Audio bytes (WebM/WAV)
        │
        ▼
  [Stage 1 — ASR]
  Groq Whisper-large-v3
  Accent-primed for Telangana/Dakhni/code-mix
        │
        │  transcript: "ఈరోజు meeting ఎప్పుడు?"
        ▼
  [Stage 2 — Translation]
  Groq Llama-3.3-70B-Versatile
  Dialect-aware system prompt
        │
        │  translated_text: "आज meeting कब है?"
        ▼
  [Stage 3 — TTS]
  Microsoft Edge-TTS
  hi-IN-SwaraNeural voice
        │
        │  audio_bytes (MP3) + audio_base64
        ▼
  JSON response → React plays audio
```

All three stages run **sequentially** (each feeds the next). If any stage fails, the pipeline **short-circuits** and returns an error — no partial audio is ever returned.

---

## 2. End-to-End Sequence Walkthrough

```
React Frontend                FastAPI Backend              ML Engine (ml/src/)
─────────────                 ───────────────              ──────────────────
1. User speaks into mic
2. MediaRecorder produces
   audio blob (WebM/Opus)
3. POST /api/translate-voice
   FormData:
     audio:       <Blob>
     source_lang: "te"
     target_lang: "hi"
     dialect_hint:"Telangana"
                               4. Receives FormData
                               5. Reads audio bytes
                               6. Calls:
                                  process_conversation(
                                    audio_bytes,
                                    source_lang="te",
                                    target_lang="hi",
                                    dialect_hint="Telangana"
                                  )
                                                            7. transcribe_audio()
                                                               → Groq Whisper API
                                                               ← transcript str
                                                            8. translate_text()
                                                               → Groq LLM API
                                                               ← translated str
                                                            9. synthesize_speech()
                                                               → Edge-TTS
                                                               ← MP3 bytes
                                                            10. Returns dict:
                                                                {success, transcript,
                                                                 translated_text,
                                                                 audio_base64, ...}
                               11. Returns JSON response
12. Receives JSON
13. Decodes audio_base64
14. Plays MP3 in <audio>
15. Renders transcript +
    translated_text in UI
```

---

## 3. FastAPI Integration

### Option A — Import directly (recommended)

```python
# backend/main.py  (your FastAPI app)
import sys
sys.path.insert(0, "../ml")           # adjust path relative to your backend/

from src import process_conversation  # the one-shot pipeline function
from src.config import SUPPORTED_LANGUAGES
```

### Option B — Run the sample server

```bash
cd ml/
uvicorn examples.fastapi_sample_app:app --reload --port 8000
```

Then proxy from your main backend or use it standalone.

### Full Route Implementation

```python
from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.responses import JSONResponse
import sys; sys.path.insert(0, "../ml")
from src import process_conversation
from src.config import SUPPORTED_LANGUAGES

app = FastAPI()

@app.post("/api/translate-voice")
async def translate_voice(
    audio: UploadFile = File(...),
    source_lang: str = Form(...),    # "te" | "hi" | "en"
    target_lang: str = Form(...),    # "te" | "hi" | "en"
    dialect_hint: str = Form(""),    # e.g. "Telangana", "Dakhni"
):
    # Validate language codes
    for field, code in [("source_lang", source_lang), ("target_lang", target_lang)]:
        if code not in SUPPORTED_LANGUAGES:
            raise HTTPException(422, detail=f"{field}='{code}' not supported")

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(400, detail="Empty audio file")

    result = process_conversation(
        audio_bytes=audio_bytes,
        source_lang=source_lang,
        target_lang=target_lang,
        dialect_hint=dialect_hint or None,
        filename=audio.filename or "audio.webm",
    )

    if not result["success"]:
        raise HTTPException(500, detail=result["error"])

    return JSONResponse({
        "transcript":      result["transcript"],
        "translated_text": result["translated_text"],
        "audio_base64":    result["audio_base64"],   # decode on frontend to play
        "voice":           result["voice"],
        "latency": {
            "asr_ms":        result["asr_ms"],
            "translation_ms":result["translation_ms"],
            "tts_ms":        result["tts_ms"],
            "total_ms":      result["total_ms"],
        },
    })
```

### Response Schema

```json
{
  "transcript": "ఈరోజు meeting ఎప్పుడు?",
  "translated_text": "आज meeting कब है?",
  "audio_base64": "//NExAA...",
  "voice": "hi-IN-SwaraNeural",
  "latency": {
    "asr_ms": 420,
    "translation_ms": 310,
    "tts_ms": 580,
    "total_ms": 1310
  }
}
```

---

## 4. React Frontend Wiring

### Recording Audio

```js
// hooks/useVoiceRecorder.js
import { useRef, useState } from "react";

export function useVoiceRecorder() {
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const [isRecording, setIsRecording] = useState(false);

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });
    chunksRef.current = [];
    recorder.ondataavailable = (e) => chunksRef.current.push(e.data);
    recorder.start();
    mediaRecorderRef.current = recorder;
    setIsRecording(true);
  };

  const stopRecording = () =>
    new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        resolve(blob);
      };
      recorder.stop();
      setIsRecording(false);
    });

  return { startRecording, stopRecording, isRecording };
}
```

### Calling the API

```js
// api/translateVoice.js
export async function translateVoice({ audioBlob, sourceLang, targetLang, dialectHint = "" }) {
  const formData = new FormData();
  formData.append("audio", audioBlob, "recording.webm");
  formData.append("source_lang", sourceLang);
  formData.append("target_lang", targetLang);
  formData.append("dialect_hint", dialectHint);

  const response = await fetch("/api/translate-voice", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.detail || "Pipeline error");
  }

  return response.json();
  // Returns: { transcript, translated_text, audio_base64, voice, latency }
}
```

### Playing the Returned Audio

```js
// components/VoicePlayer.jsx
export function playBase64Audio(base64String) {
  const binary = atob(base64String);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const blob = new Blob([bytes], { type: "audio/mpeg" });
  const url = URL.createObjectURL(blob);

  const audio = new Audio(url);
  audio.play();
  audio.onended = () => URL.revokeObjectURL(url); // cleanup
}
```

### Full Component Example

```jsx
// components/VoiceTranslator.jsx
import { useState } from "react";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import { translateVoice } from "../api/translateVoice";
import { playBase64Audio } from "./VoicePlayer";

export default function VoiceTranslator() {
  const { startRecording, stopRecording, isRecording } = useVoiceRecorder();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleRecord = async () => {
    if (isRecording) {
      const blob = await stopRecording();
      setLoading(true);
      setError(null);
      try {
        const data = await translateVoice({
          audioBlob: blob,
          sourceLang: "te",         // ← wire to your language selector
          targetLang: "hi",
          dialectHint: "Telangana",
        });
        setResult(data);
        playBase64Audio(data.audio_base64);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    } else {
      await startRecording();
    }
  };

  return (
    <div>
      <button onClick={handleRecord} disabled={loading}>
        {isRecording ? "⏹ Stop & Translate" : "🎙 Speak"}
      </button>

      {loading && <p>Processing… (~1.3 s)</p>}
      {error && <p style={{ color: "red" }}>Error: {error}</p>}

      {result && (
        <div>
          <p><strong>You said:</strong> {result.transcript}</p>
          <p><strong>Translation:</strong> {result.translated_text}</p>
          <p><small>⏱ {result.latency.total_ms} ms</small></p>
        </div>
      )}
    </div>
  );
}
```

---

## 5. Model & Voice Rationale

### ASR — Groq Whisper-large-v3

| Factor | Detail |
|--------|--------|
| **Why Groq?** | Runs Whisper at ~300 tokens/s — 50× faster than local CPU |
| **Why large-v3?** | Best word-error-rate on Indian-accented speech; turbo variant available if speed > accuracy |
| **Accent priming** | `prompt` field seeds Whisper's vocabulary beam with regional words: `ఖుషీ, జరూర్, ka re, jhat se` |
| **Code-mix** | `language=None` lets Whisper auto-detect mixed-language audio |
| **Cost** | ~\$0.0001 / minute (Groq Whisper pricing) |

### Translation — Groq Llama-3.3-70B-Versatile

| Factor | Detail |
|--------|--------|
| **Why Llama-3.3-70B?** | Strong multilingual capability; Telugu, Hindi, English all well-represented |
| **Why Groq?** | 200+ tokens/s — sub-500 ms for conversational utterances |
| **Dialect prompts** | System message primes dialect context before the user message; avoids post-hoc correction |
| **Fallback** | Downgrade to `llama-3.1-8b-instant` by changing `TRANSLATION_MODEL` in `.env` |
| **Cost** | ~\$0.0006 / 1K tokens (Groq Llama pricing) |

### TTS — Microsoft Edge-TTS

| Factor | Detail |
|--------|--------|
| **Why Edge-TTS?** | Free, no API key, Azure-quality neural voices |
| **Indian voices** | 15+ voices: `te-IN-MohanNeural`, `hi-IN-SwaraNeural`, `en-IN-NeerjaNeural`, etc. |
| **Streaming** | Audio chunks streamed into BytesIO buffer — no disk I/O |
| **Prosody** | Rate `-5%` to `-8%` slows speech slightly for clarity |
| **Format** | MP3 output (base64 for JSON transport) |

---

## 6. Error Handling Contract

The pipeline **never raises exceptions** — it always returns a dict.  
Check `result["success"]` before using the data.

```python
result = process_conversation(audio_bytes, "te", "hi")

if not result["success"]:
    # result["error"] is a string like "[ASR] Connection timeout"
    # result["stages"] shows which stage failed:
    #   {"asr": False, "translation": False, "tts": False}
    handle_error(result["error"])
else:
    play_audio(result["audio_bytes"])
    show_text(result["transcript"], result["translated_text"])
```

**Stage-level error prefixes:**

| Prefix | Meaning |
|--------|---------|
| `[ASR] ...` | Whisper call failed or returned empty transcript |
| `[Translation] ...` | LLM call failed or returned empty text |
| `[TTS] ...` | Edge-TTS synthesis failed |

**HTTP status codes from FastAPI:**

| Code | Cause |
|------|-------|
| 200 | Success |
| 400 | Empty audio file |
| 422 | Invalid language code |
| 500 | ML pipeline internal error (see `detail` field) |

---

## 7. Environment Setup

```bash
# In ml/ directory:
cp .env.example .env
# Edit .env:
# GROQ_API_KEY=gsk_...your_key_here...

# Install
pip install -r requirements.txt

# Verify (offline — no key needed)
pytest tests/test_pipeline_mock.py -v
```

**Get a Groq API key (free):**  
→ https://console.groq.com/keys  
→ Free tier: 14,400 Whisper minutes/day + 1M LLM tokens/day

---

## 8. Latency Budget

| Stage | Expected | P95 Target | Bottleneck |
|-------|----------|-----------|------------|
| ASR (Groq Whisper) | 350–500 ms | < 600 ms | Network RTT to Groq |
| Translation (Groq LLM) | 250–400 ms | < 500 ms | Token generation |
| TTS (Edge-TTS) | 500–800 ms | < 900 ms | Azure streaming |
| **End-to-end** | **1.1–1.7 s** | **< 2.0 s** | Sum of above |

**Optimisation levers (if needed):**

1. Switch to `whisper-large-v3-turbo` (set `WHISPER_MODEL` in `.env`) — saves ~150 ms on ASR.
2. Switch to `llama-3.1-8b-instant` for translation — saves ~200 ms, some quality tradeoff.
3. Run TTS in parallel with the translation response returning (requires streaming LLM output).
4. Cache frequent phrases (Redis or in-memory LRU) to skip ASR + translation on repeated utterances.
