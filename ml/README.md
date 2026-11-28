# Sindhi Voice — Machine Learning & Voice Pipeline Engine

> **Scaler × Wispr Flow "India Runs on Voice" Hackathon (Round 2)**  
> **Module Path:** `ml/` (self-contained, ready to merge cleanly alongside `frontend/` and `backend/`)  
> **Core Mission:** Real-time, zero-GPU, dialect-aware voice-to-voice translation between **Telugu** and **Hindi**, purpose-built for India's regional linguistic diversity.

---

## 1. Overview & Scope

India runs on voice, but Indian spoken languages are rich in regional dialects, colloquial idioms, and spontaneous code-mixing. **Sindhi Voice** bridges cross-linguistic communication by providing bidirectional **Telugu (`te`) ↔ Hindi (`hi`)** voice-to-voice translation, with native support for:

- **Telangana Telugu:** Characteristic retroflex rhythms, colloquial sentence endings (`-antu`, `-ra`), and natural Dakhni/Urdu loanwords (ఖుషీ, జరూర్, దావత్).
- **Coastal Andhra Telugu:** Formal honorifics (మీరు, తమరు), classical registers, and harvest/cultural vocabulary.
- **Hyderabadi Dakhni Hindi:** Authentic Deccan idioms (`का को`, `नको`, `हौ`, `किधर जा रहे`, `आते क्या?`), natural vocative terms (`मियां` / `miya`), and Telugu-influenced sentence cadences (strictly distinct from Marathi).
- **Tenglish & Hinglish Code-Mixing:** Fluid urban code-switching (e.g. `meeting కి రా`, `deadline miss అయింది`, `yaar meeting cancel ho gayi`).
- **Indian English Idioms:** Meaning-based conceptual translations for idiomatic expressions (e.g. *"out of station"* → *"वह इस हफ़्ते शहर से बाहर हैं"* / *"ఈ వారం ఆయన ఊళ్ళో లేరు"*, never literal *"station"*).

---

## 2. End-to-End Pipeline Architecture

The pipeline processes spoken utterances entirely in memory using fast cloud endpoints—delivering low latency without requiring local GPU infrastructure:

```text
 ┌────────────────────────────────────────────────────────────────────────────────────────┐
 │                              SINDHI VOICE ML ENGINE                                    │
 │                                                                                        │
 │   Browser Microphone / Audio Input                                                     │
 │        │  Raw audio bytes (.webm, .wav, .mp3)                                         │
 │        ▼                                                                               │
 │   ┌───────────────────────────────────────────────────────────────┐                    │
 │   │  [Stage 1: ASR] Speech Recognition                 ~450 ms   │                    │
 │   │  Groq hosted Whisper-large-v3                                 │                    │
 │   │  • Accent-primed prompt for Telangana, Dakhni, & code-mix     │                    │
 │   │  • Returns raw recognized transcript + detected language      │                    │
 │   └───────────────────────────────┬───────────────────────────────┘                    │
 │                                   │  transcript text                                   │
 │                                   ▼                                                    │
 │   ┌───────────────────────────────────────────────────────────────┐                    │
 │   │  [Stage 2: Translation] Dialect-Aware LLM          ~950 ms   │                    │
 │   │  Groq hosted openai/gpt-oss-120b (or llama-3.3-70b-versatile) │                    │
 │   │  • 100% Target Script Purity (NO Devanagari in Telugu output) │                    │
 │   │  • Natural Vocative Mapping (Dakhni 'मियां' -> 'భయ్యా'/'అన్నా')│                    │
 │   │  • Multi-Sentence Completeness (NO truncation of clauses)     │                    │
 │   │  • English loanword transliteration (meeting -> మీటింగ్)       │                    │
 │   └───────────────────────────────┬───────────────────────────────┘                    │
 │                                   │  translated text                                   │
 │                                   ▼                                                    │
 │   ┌───────────────────────────────────────────────────────────────┐                    │
 │   │  [Stage 3: TTS] Neural Indian Speech Synthesis     ~1800 ms  │                    │
 │   │  Microsoft Edge-TTS (Azure Cognitive Neural Voices)           │                    │
 │   │  • te: te-IN-MohanNeural (Telugu male, natural cadence)       │                    │
 │   │  • hi: hi-IN-SwaraNeural (Hindi female, clear diction)        │                    │
 │   │  • en: en-IN-NeerjaNeural (Indian English female)             │                    │
 │   │  • Direct in-memory MP3 streaming (no disk I/O)               │                    │
 │   └───────────────────────────────┬───────────────────────────────┘                    │
 │                                   │  audio_bytes / Base64 MP3                          │
 │                                   ▼                                                    │
 │   FastAPI Backend -> React Frontend Client (Audio Playback)                            │
 └────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Integration Contract (`ml/src`)

The core engine is located in `ml/src/` and exposes four modular functions via `ml/src/__init__.py`. The primary interface for backend integration is `process_conversation()`:

```python
from src import process_conversation

result = process_conversation(
    audio_bytes=raw_audio_bytes,    # Raw audio bytes from multipart upload (.webm, .wav, .mp3)
    source_lang="te",               # "te" | "hi" | "en"
    target_lang="hi",               # "te" | "hi" | "en"
    filename="recording.webm",      # Filename hint for format inference
    dialect_hint="Telangana Telugu" # Optional dialect weighting
)
```

### Response Schema

```json
{
  "transcript": "అన్నా సికింద్రాబాద్ స్టేషన్ కి ఎంత తీసుకుంటావ్? మీటర్ మీద రావా?",
  "translated_text": "भाई, सिकंदराबाद स्टेशन तक कितना चार्ज लेगा? मीटर पर चलोगे क्या?",
  "audio_bytes": "<raw bytes>",
  "audio_base64": "//NExAAAAANIAAAAA...",
  "source_lang": "te",
  "target_lang": "hi",
  "voice": "hi-IN-SwaraNeural",
  "asr_ms": 484,
  "translation_ms": 977,
  "tts_ms": 1853,
  "total_ms": 3314,
  "success": true,
  "error": null,
  "stages": {
    "asr": true,
    "translation": true,
    "tts": true
  }
}
```

- **Fail-Safe Contract:** The pipeline never throws unhandled exceptions. If any stage encounters an issue, `success` is set to `false`, the failing stage is flagged in `stages`, and the human-readable explanation is returned in `error`.
- **JSON Ready:** `audio_base64` contains the Base64-encoded MP3 audio, allowing direct transport in JSON responses to the frontend.

---

## 4. Next Steps for Full Stack Teammate

### 1. FastAPI Integration (`backend/main.py`)
Import `process_conversation` into your FastAPI application:

```python
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "ml"))

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from src import process_conversation
from src.config import SUPPORTED_LANGUAGES

app = FastAPI(title="Sindhi Voice API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "ok", "service": "sindhi-voice"}

@app.post("/api/translate-voice")
async def translate_voice(
    audio: UploadFile = File(..., description="Browser microphone recording"),
    source_lang: str = Form("te"),
    target_lang: str = Form("hi"),
    dialect_hint: str = Form(""),
):
    if source_lang not in SUPPORTED_LANGUAGES or target_lang not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=422, detail="Unsupported language code.")

    # Ingest raw audio bytes directly
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio recording.")

    result = process_conversation(
        audio_bytes=audio_bytes,
        source_lang=source_lang,
        target_lang=target_lang,
        dialect_hint=dialect_hint or None,
        filename=audio.filename or "recording.webm",
    )

    if not result["success"]:
        raise HTTPException(status_code=500, detail=result["error"])

    return {
        "transcript": result["transcript"],
        "translated_text": result["translated_text"],
        "audio_base64": result["audio_base64"],
        "source_lang": result["source_lang"],
        "target_lang": result["target_lang"],
        "latency_ms": result["total_ms"],
        "stages": result["stages"],
    }
```

### 2. Frontend UI (`frontend/src/`)
- **Microphone Capture:** Use `MediaRecorder` with `audio/webm;codecs=opus` to capture voice input when the user holds or clicks the microphone button.
- **Language Toggle:** Provide a simple directional toggle: `Telugu ↔ Hindi`.
- **Auto-Playback & Replay:** Decode the returned `audio_base64` string into an `Audio` object and call `.play()`. Add a "Listen Again" / "Replay" button so users can re-trigger playback without re-translating:
  ```javascript
  const playAudio = (base64) => {
    const snd = new Audio(`data:audio/mp3;base64,${base64}`);
    snd.play();
  };
  ```

---

## 5. Next Steps for Deployment Teammate

- **Slim Production Container:** Use `ml/requirements.txt` which contains only production dependencies (`groq`, `edge-tts`, `fastapi`, `uvicorn`, `python-multipart`, `python-dotenv`). Local audio test libraries (`sounddevice`, `numpy`, `pygame`) are strictly excluded from the container.
- **Zero Secrets in Docker Images:** Never copy or bake `.env` into Docker images. Inject `GROQ_API_KEY` at runtime via Docker environment variables or container orchestrator secrets (`-e GROQ_API_KEY=...`).
- **Reverse Proxy Routing:** Configure Nginx or Caddy to proxy `/api/*` to FastAPI port `8000` and serve static frontend files.
- **HTTPS Requirement:** Browser security requires **HTTPS** (or `localhost`) to access `navigator.mediaDevices.getUserMedia()`. Ensure SSL/TLS is enabled in production.

---

## 6. Local Verification Commands

All development dependencies and test suites run cleanly on Python 3.10+:

```bash
# 1. Setup virtual environment
cd ml/
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Environment configuration
cp .env.example .env
# Edit .env and paste your GROQ_API_KEY

# 4. Run offline mock unit tests (no API key required)
pytest tests/test_pipeline_mock.py -v

# 5. Run complete voice-to-voice benchmark (all 20 regional scenarios)
python tests/run_benchmark.py

# 6. Interactive microphone test (speak into mic -> listen to translated audio)
# (Requires local sounddevice/pygame: pip install sounddevice pygame numpy)
python live_voice_test.py
```

---

## 7. Benchmark & Evaluation Summary

Full evaluation results across 20 real-world Indian dialogue scenarios are logged in [sample_audio/benchmark_results.md](sample_audio/benchmark_results.md):

- **Success Rate:** **100.0%** (20/20 scenarios executed cleanly)
- **Scenarios Evaluated:** Auto-rickshaw fare bargaining, Rythu Bazaar weights and pricing, bus stop directions, phone screen lock help, Irani chai/Osmania biscuit culture, and Hinglish/Tenglish code-mixing.
- **Script Purity Verified:** Zero Devanagari contamination in Telugu output; authentic casual Dakhni address mapping (`मियां` → `భయ్యా` / `అన్నా`).
- **Complete Outputs:** Full clause coverage with zero truncation across multi-sentence utterances.

---

## 8. File Structure

```text
ml/
├── README.md                        # Master ML documentation & team handoff guide
├── VOICE_PIPELINE_GUIDE.md          # Architectural walkthrough & sequence guide
├── live_voice_test.py               # Interactive CLI live microphone test tool
├── requirements.txt                 # Exact production & testing dependencies
├── .env.example                     # API key placeholder template
├── .gitignore                       # Ignores .env, virtualenvs, audio files, and temp artifacts
│
├── src/                             # Core ML Voice Engine (imported by FastAPI)
│   ├── __init__.py                  # Public contract interface (process_conversation, etc.)
│   ├── config.py                    # Environment validation, voice maps, and dialect prompts
│   ├── asr.py                       # Stage 1: Whisper-large-v3 with accent priming
│   ├── translator.py                # Stage 2: Script-pure dialect translation (gpt-oss-120b)
│   ├── tts.py                       # Stage 3: Azure neural speech synthesis (edge-tts)
│   └── pipeline.py                  # Full pipeline orchestrator with per-stage latency metrics
│
├── examples/
│   └── fastapi_sample_app.py        # Reference FastAPI server demonstrating POST /api/translate-voice
│
├── tests/
│   ├── test_pipeline_mock.py        # 22 offline unit tests (CI/CD ready, zero API key needed)
│   └── run_benchmark.py             # 20-scenario voice-to-voice evaluation suite
│
└── sample_audio/                    # Evaluation artifacts
    ├── README.md                    # Instructions for custom mic fixtures
    ├── benchmark_results.md         # Evaluator report with latency tables and dialect breakdown
    ├── inputs/                      # Cached input audio fixtures (.mp3)
    ├── outputs/                     # Generated translated audio outputs (.mp3)
    └── real_mic/                    # Directory for optional raw microphone recordings
```
