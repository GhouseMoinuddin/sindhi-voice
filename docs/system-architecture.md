# Sindhi Voice — System Architecture

## Hackathon Context & Workstream Ownership

This prototype was built for the **Scaler × Wispr Flow "India Runs on Voice" Hackathon (Round 2)** by a three-person team:

| Workstream | Owner | Branch | Responsibilities |
|------------|-------|--------|------------------|
| **Full Stack** | Ghouse Moinuddin | `fullstack` | Frontend (React + TypeScript + Vite + Tailwind), Backend (FastAPI + WebSocket), API integration, room management, overall integration |
| **ML** | Shaizeen | `ml` | ML pipeline (ASR → Translation → TTS), Groq Whisper-large-v3, GPT-OSS-120B, Edge-TTS, dialect system prompts, benchmark evaluation |
| **Deployment** | Shaik Majid Ali | `deploy` | Docker, infrastructure, CI/CD, Nginx reverse proxy, container orchestration |

Integration flow: `ml` → `fullstack` → `main` (with `deploy` for infrastructure).

**Implemented components** are documented below. **Planned components** (Redis-backed rooms, multi-worker scaling, authentication, VAD, full-duplex) are marked as such and detailed in [Future Improvements](#future-improvements).

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              FRONTEND (React 19 + Vite)                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │
│  │  Landing    │  │  Mode       │  │  In-Person  │  │  Remote         │   │
│  │  Page       │  │  Selection  │  │  One Device │  │  Workspace      │   │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └────────┬────────┘   │
│         │                │                │                    │            │
│         └────────────────┴────────────────┴────────────────────┘            │
│                                  │                                           │
│                    ┌─────────────▼─────────────┐                            │
│                    │      Services Layer       │                            │
│                    │  api.ts  │ voiceService.ts │                            │
│                    │  voiceSocket.ts            │                            │
│                    └─────────────┬─────────────┘                            │
└──────────────────────────────────│──────────────────────────────────────────┘
                                   │ HTTP / WebSocket
                                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              BACKEND (FastAPI)                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      API Router (/api/v1)                           │   │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │   │
│  │  │ /voice   │ │/voice    │ │ /rooms   │ │ /languages│ │ /voice   │  │   │
│  │  │capabilities│ │/translate│ │ (CRUD)   │ │          │ │/stream   │  │   │
│  │  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘  │   │
│  └───────│─────────────│────────────│────────────│───────────│──────────┘   │
│          │             │            │            │           │              │
│          ▼             ▼            ▼            ▼           ▼              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    ML Pipeline Adapter (voice.py)                   │   │
│  │  _load_pipeline() → process_conversation() from ml/src/pipeline.py  │   │
│  │  _resolve_runtime_mode() → mock | real                              │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────│──────────────────────────────────────────┘
                                   │ Python import (sys.path)
                                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              ML PIPELINE (Python)                           │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    process_conversation()                           │   │
│  │  ┌─────────────┐   ┌─────────────────┐   ┌─────────────────────┐  │   │
│  │  │    ASR      │   │   Translation   │   │        TTS          │  │   │
│  │  │ Groq Whisper│   │  Groq LLM       │   │  Edge-TTS (Azure)   │  │   │
│  │  │ whisper-    │   │  openai/gpt-    │   │  Neural voices:     │  │   │
│  │  │ large-v3    │   │  oss-120b       │   │  te: MohanNeural    │  │   │
│  │  └──────┬──────┘   └────────┬────────┘   │  hi: SwaraNeural    │  │   │
│  │         │                   │            │  en: NeerjaNeural   │  │   │
│  │         └───────────────────┴────────────┴─────────┬──────────┘  │   │
│  │                                                     │             │   │
│  │                    Returns: {transcript, translated_text,       │   │
│  │                    audio_base64, latency, stages, success}      │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Frontend Architecture

### Routing (Hash-Based)
| Route | Component | Description |
|-------|-----------|-------------|
| `#/` | `LandingPage` | Hero, live sandbox, how it works, scenarios, languages, CTA |
| `#/mode-selection` | `ModeSelection` | Choose: Remote / In-Person One Device / In-Person Two Devices |
| `#/remote/create` | `RemoteCreateRoom` | Create room: name, language, dialect, style, slang |
| `#/remote/join` | `RemoteJoinRoom` | Join room: enter code, name, language, dialect, style, slang |
| `#/remote/workspace` | `RemoteConversationWorkspace` | **Main remote conversation UI** — WebSocket, microphone, transcript |
| `#/in-person-one-device` | `InPersonOneDevice` | Pass-the-phone mode, HTTP translate, speaker toggle |
| `#/in-person-two-device` | `InPersonOptions` | Placeholder / device pairing flow (UI only) |

### Global Layout (`App.tsx`)
- **Navbar** (sticky, only on non-landing routes): Brand, theme toggle, active section indicator
- **Route rendering** via `window.location.hash` parsing
- **Theme provider**: Light/Dark via CSS variables, persisted in `localStorage`
- **Language service**: Fetches `/api/v1/languages` on load, caches in state

### Key Services

#### `api.ts` (Axios Instance)
```typescript
baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
timeout: 10s
Interceptors: strips Content-Type for FormData (multipart)
```

#### `voiceService.ts` (HTTP)
```typescript
getVoiceCapabilities() → GET /api/v1/voice/capabilities
  Returns: { mode, ready, supported_languages[], supported_pairs[], max_audio_bytes }

translateVoiceTurn({audio, source_lang, target_lang, dialect_hint, ...}) → POST /api/v1/voice/translate
  Returns: { transcript, translated_text, audio_base64, latency, mode, simulated }
```

#### `voiceSocket.ts` (WebSocket — Streaming)
```
URL: ws://localhost:8000/api/v1/voice/stream?source_lang=te&target_lang=hi&...

Client → Server messages (binary or JSON):
  - Binary audio chunks (ArrayBuffer)
  - JSON: { type: "config", source_lang, target_lang, dialect_hint, ... }
  - JSON: { type: "end_of_audio" }
  - JSON: { type: "cancel" }

Server → Client messages (JSON):
  - connection_established
  - audio_chunk_received
  - transcription_result
  - translation_result
  - generated_audio
  - simulated_response
  - error
  - config_acknowledged
  - cancelled
```

### State Management
- **React hooks** (`useState`, `useRef`, `useCallback`, `useEffect`)
- **LocalStorage**: Regional profiles (`sindhi-voice-regional-profiles`), theme
- **No external state library** (Redux, Zustand, etc.)

---

## Backend Architecture

### FastAPI App (`app/main.py`)
```python
FastAPI(
    title="Sindhi Voice API",
    version="1.0.0"
)
Middleware (order):
  1. RequestIdMiddleware  — injects X-Request-ID
  2. CORS — allow_origins=["http://localhost:5173", "http://localhost:5174"]
  3. log_requests — structured HTTP logging with timing

Routers:
  /api/v1/voice      → voice.py (capabilities, translate, tts, stream)
  /api/v1/rooms      → rooms.py (create, join, get, websocket)
  /api/v1/languages  → languages.py
```

### Endpoints

#### Voice Endpoints (`voice.py`)

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/v1/voice/capabilities` | Returns supported languages, pairs, mode (mock/real), readiness |
| `POST` | `/api/v1/voice/translate` | Single turn: audio upload → full pipeline → JSON response |
| `GET` | `/api/v1/voice/tts` | Demo TTS: text → MP3 audio bytes (direct playback) |
| `WS` | `/api/v1/voice/stream` | Streaming: chunked audio → incremental results |

#### Room Endpoints (`rooms.py`)

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/v1/rooms` | Create room → returns `room_id`, `room_code`, `participant_id`, `invitation_link` |
| `POST` | `/api/v1/rooms/{room_code}/join` | Join room → returns room info + other participant |
| `GET` | `/api/v1/rooms/{room_id}` | Get room state (participants, connected status, expiry) |
| `WS` | `/api/v1/rooms/{room_id}/ws?participant_id=...` | Real-time room communication |

### Room WebSocket Protocol (`rooms.py`)

**Connection:**
```
ws://localhost:8000/api/v1/rooms/{room_id}/ws?participant_id={participant_id}
```

**Server → Client Messages:**
```json
// On connect
{ "type": "room_joined", "connection_id", "room_id", "participant_id", 
  "your_language", "your_dialect", "other_participant", "waiting_for_partner" }

// Partner connects
{ "type": "partner_connected", "partner": {...} }

// Partner disconnects
{ "type": "partner_disconnected", "participant_id" }

// Voice turn received (from partner)
{ "type": "turn_received", "turn_id", "from_participant_id", "from_name",
  "source_lang", "target_lang", "transcript", "translated_text",
  "audio_base64", "voice", "latency", "simulated" }

// Own turn confirmed
{ "type": "turn_sent", "turn_id", "from_participant_id", "from_name", ... }

// Processing started
{ "type": "translation_started", "turn_id", "to_participant_id" }

// Error / failure
{ "type": "translation_failed", "message" }
{ "type": "error", "code", "message" }

// Cancelled
{ "type": "cancelled", "message" }
```

**Client → Server Messages:**
```json
// Binary audio chunks (MediaRecorder dataavailable)
// Text messages:
{ "type": "end_of_audio" }
{ "type": "cancel" }
{ "type": "leave" }
```

### Room Lifecycle
1. **Create** → `Room` object with `room_id` (UUID), `room_code` (8-char), 2-hour TTL
2. **Join** → Second participant added, room becomes full (max 2)
3. **WebSocket Connect** → Participant marked `connected=true`, `websocket` stored
4. **Voice Turn** → Audio chunks buffered → `end_of_audio` → ML pipeline → results sent to both
5. **Disconnect** → Participant `connected=false`, `websocket=null`
6. **Cleanup** → Room deleted when: (a) expired (2hr) AND no connected participants, OR (b) empty AND expired
   - **Not deleted** if empty but not expired (allows reconnection)

### In-Memory Storage
```python
rooms: dict[str, Room] = {}  # key = room_id (UUID)
```
- **No persistence** — lost on backend restart
- **No horizontal scaling** — single process only
- **Cleanup** runs on every room endpoint call (`_cleanup_expired_rooms()`)

---

## ML Pipeline Architecture

### Pipeline Orchestrator (`ml/src/pipeline.py`)
```python
def process_conversation(
    audio_bytes: bytes,
    source_lang: str,      # 'te', 'hi', 'en'
    target_lang: str,      # 'te', 'hi', 'en'
    dialect_hint: str | None = None,
    filename: str = "audio.webm",
    voice_name: str | None = None,
    source_dialect: str | None = None,
    speaking_style: str = "neutral",  # casual | neutral | formal
    regional_slang: bool = True,
) -> dict:
    # Returns:
    # {
    #   "transcript": str,
    #   "translated_text": str,
    #   "audio_bytes": bytes,
    #   "audio_base64": str,
    #   "source_lang": str,
    #   "target_lang": str,
    #   "voice": str,
    #   "asr_ms": int,
    #   "translation_ms": int,
    #   "tts_ms": int,
    #   "total_ms": int,
    #   "success": bool,
    #   "error": str | None,
    #   "stages": {"asr": bool, "translation": bool, "tts": bool}
    # }
```

### Stage 1: ASR (`ml/src/asr.py`)
```python
def transcribe_audio(
    audio_bytes: bytes,
    language_hint: str,      # 'te', 'hi', 'en'
    filename: str,
    dialect_hint: str | None = None,
) -> dict:
    # Calls Groq API: client.audio.transcriptions.create(
    #   model="whisper-large-v3",
    #   file=(filename, audio_bytes),
    #   language=language_hint,
    #   response_format="verbose_json"
    # )
    # Returns: { transcript, language, duration_ms, error }
```

### Stage 2: Translation (`ml/src/translator.py`)
```python
def translate_text(
    text: str,
    source_lang: str,
    target_lang: str,
    dialect_hint: str | None = None,
    speaking_style: str = "neutral",
    regional_slang: bool = True,
) -> dict:
    # Builds system prompt from DIALECT_SYSTEM_PROMPTS[target_lang]
    # Appends dialect/style/slang context
    # Calls Groq API: client.chat.completions.create(
    #   model="openai/gpt-oss-120b",
    #   messages=[{"role": "system", "content": prompt}, {"role": "user", "content": text}],
    #   temperature=0.3
    # )
    # Returns: { translated_text, duration_ms, error }
```

**Dialect System Prompts** (`ml/src/config.py`):
- **Telugu**: Script purity (Telugu script only), natural idioms, loanword transliteration, Telangana/Coastal/Rayalaseema variants, complete translation
- **Hindi**: Devanagari only, Dakhni vocative mapping, Indian English idioms, loanword transliteration, complete translation
- **English**: Indian English, cultural terms, proper nouns preserved, complete translation

### Stage 3: TTS (`ml/src/tts.py`)
```python
def synthesize_speech(
    text: str,
    language: str,      # 'te', 'hi', 'en'
    voice_name: str | None = None,
) -> dict:
    # Uses edge-tts (Microsoft Azure voices via edge-tts library)
    # Voice map: te→te-IN-MohanNeural, hi→hi-IN-SwaraNeural, en→en-IN-NeerjaNeural
    # Communicate(text, voice).save() → MP3 bytes
    # Returns: { audio_bytes, voice, duration_ms, error }
```

### Configuration (`ml/src/config.py`)

| Constant | Value |
|----------|-------|
| `SUPPORTED_LANGUAGES` | `{"te": "Telugu", "hi": "Hindi", "en": "English"}` |
| `WHISPER_MODEL` | `whisper-large-v3` (env `WHISPER_MODEL`) |
| `TRANSLATION_MODEL` | `openai/gpt-oss-120b` (env `TRANSLATION_MODEL`) |
| `NEURAL_VOICE_MAP` | `{"te": "te-IN-MohanNeural", "hi": "hi-IN-SwaraNeural", "en": "en-IN-NeerjaNeural"}` |
| `MAX_AUDIO_BYTES` | `25 * 1024 * 1024` (25 MB) |
| `STAGE_TIMEOUT_SECONDS` | `20` |

---

## Conversation Flows

### Remote Conversation Flow (WebSocket)
```
User A (Device 1)                    Backend                         User B (Device 2)
     │                                  │                                  │
     ├─ POST /rooms (create) ──────────►│                                  │
     │◄──── {room_id, room_code, ...} ──┤                                  │
     │                                  │                                  │
     │                                  │◄─── POST /rooms/{code}/join ─────┤
     │                                  │──── {room_id, participant_id} ──►│
     │                                  │                                  │
     ├─ WS /rooms/{id}/ws?pid=A ───────►│                                  │
     │◄──── room_joined (waiting) ──────┤                                  │
     │                                  │                                  │
     │                                  │◄─── WS /rooms/{id}/ws?pid=B ─────┤
     │                                  │──── room_joined + partner ──────►│
     │                                  │──── partner_connected ──────────►│
     │                                  │                                  │
     ├─ [Audio chunks] ────────────────►│                                  │
     │                                  │                                  │
     ├─ {type: "end_of_audio"} ───────►│                                  │
     │                                  │                                  │
     │◄──── translation_started ────────┤                                  │
     │                                  │                                  │
     │                                  ├──── process_conversation() ─────►│ (ML)
     │                                  │◄──── {transcript, translated,    │
     │                                  │      audio_base64, latency} ────┤
     │                                  │                                  │
     │◄──── turn_sent (own) ────────────┤                                  │
     │                                  ├──── turn_received ──────────────►│
     │                                  │                                  │
     │                                  │                                  ├─ Audio plays
```

### In-Person One Device Flow (HTTP)
```
Speaker A                                    Backend
   │                                           │
   ├─ Tap microphone → MediaRecorder starts   │
   ├─ [Audio chunks]                          │
   ├─ Tap microphone → stop → Blob created    │
   │                                           │
   ├─ POST /voice/translate (FormData) ──────►│
   │      audio + source_lang + target_lang   │
   │      + dialect + style + slang           │
   │                                           │
   │◄──── {transcript, translated_text, ──────┤
   │      audio_base64, latency, mode} ───────┤
   │                                           │
   ├─ Audio playback (auto)                   │
   ├─ Speaker switches to B                   │
   └─ Repeat for Speaker B                    │
```

---

## Security Considerations

| Area | Current State | Notes |
|------|---------------|-------|
| **Authentication** | None | Room access via 8-char code only |
| **Authorization** | None | Any participant can join any room with code |
| **Transport Security** | HTTP/WS (localhost) | Production needs HTTPS/WSS |
| **Audio Storage** | Ephemeral only | Not persisted; in-memory during processing |
| **Rate Limiting** | None | Vulnerable to abuse |
| **Input Validation** | Pydantic + size limits | 25 MB max audio, language code validation |
| **CORS** | Restricted to localhost:5173/5174 | Configurable via env |
| **Secrets** | `GROQ_API_KEY` in `ml/.env` (gitignored) | Never committed |

---

## Scalability Constraints

| Constraint | Impact |
|------------|--------|
| **In-memory rooms** | Single backend instance only; no horizontal scaling |
| **WebSocket per connection** | Each room WS holds a connection; limited by file descriptors |
| **Threadpool for ML** | Blocking Groq/Edge-TTS calls run in threadpool; CPU-bound |
| **No message queue** | Voice turns processed inline; no async job queue |
| **No persistence** | Room state lost on restart |

---

## Environment Variables

### Backend
| Variable | Default | Description |
|----------|---------|-------------|
| `LOG_LEVEL` | `20` (INFO) | Python logging level |
| `ENVIRONMENT` | `Development` | Environment label in startup banner |
| `SINDHI_VOICE_MODE` | `auto` | `auto` \| `mock` \| `real` |

### ML
| Variable | Default | Description |
|----------|---------|-------------|
| `GROQ_API_KEY` | *(required for real mode)* | Groq API key for Whisper + LLM |
| `WHISPER_MODEL` | `whisper-large-v3` | Groq ASR model |
| `TRANSLATION_MODEL` | `openai/gpt-oss-120b` | Groq translation model |

### Frontend
| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:8000` | Backend base URL |

---

## Data Flow Summary

```
┌─────────────┐     ┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│  Microphone │────►│  MediaRec.  │────►│  WebSocket /    │────►│   Backend   │
│  (Browser)  │     │  (WebM)     │     │  HTTP (FormData)│     │  (FastAPI)  │
└─────────────┘     └─────────────┘     └────────┬────────┘     └──────┬──────┘
                                                  │                   │
                    ┌─────────────────────────────┘                   │
                    ▼                                                 ▼
           ┌─────────────────┐                              ┌─────────────────┐
           │   In-Person     │                              │   Remote        │
           │   (HTTP)        │                              │   (WebSocket)   │
           └────────┬────────┘                              └────────┬────────┘
                    │                                              │
                    ▼                                              ▼
           ┌─────────────────┐                              ┌─────────────────┐
           │ voice.py        │                              │ rooms.py        │
           │ translate_voice_│                              │ room_websocket  │
           │ _turn()         │                              │ _process_voice  │
           └────────┬────────┘                              │ _turn()         │
                    │                                       └────────┬────────┘
                    ▼                                                ▼
           ┌─────────────────────────────────────────────────────────────┐
           │              ML Pipeline (process_conversation)             │
           │  ASR (Groq Whisper) → Translation (Groq LLM) → TTS (Edge)  │
           └─────────────────────────────────────────────────────────────┘
                    │
                    ▼
           ┌─────────────────┐
           │ JSON Response   │
           │ {transcript,    │
           │  translated,    │
           │  audio_base64,  │
           │  latency}       │
           └────────┬────────┘
                    │
                    ▼
           ┌─────────────────┐
           │  Frontend UI    │
           │  Transcript +   │
           │  Audio Playback │
           └─────────────────┘
```

---

## Implemented vs Planned Components

### Implemented (Hackathon Prototype ✅)

| Component | Status | Details |
|-----------|--------|---------|
| **Frontend** | ✅ Complete | React 19 + TypeScript + Vite + Tailwind CSS 4, hash routing, all pages (Landing, ModeSelection, RemoteCreateJoin, RemoteWaitingRoom, RemoteConversationWorkspace, InPersonOptions, InPersonOneDevice, InPersonTwoDevices placeholder) |
| **Backend REST** | ✅ Complete | FastAPI with `/health`, `/languages`, `/voice/capabilities`, `/voice/translate`, `/voice/tts`, `/rooms` (create/join/get) |
| **Backend WebSocket** | ✅ Complete | `/voice/stream` (single-user streaming), `/rooms/{id}/ws` (two-party room relay with auto-reconnect) |
| **Room Management** | ✅ Complete | In-memory store, 2-hour TTL, create/join/get, partner connect/disconnect notifications |
| **ML Pipeline** | ✅ Complete | `process_conversation()` orchestrator with fail-fast stages: ASR (Whisper-large-v3) → Translation (GPT-OSS-120B) → TTS (Edge-TTS) |
| **Dialect System** | ✅ Complete | Hand-crafted system prompts for Telugu (3 variants), Hindi (3 variants), English; script purity, loanword transliteration, idiom normalization, complete translation |
| **Mock Mode** | ✅ Complete | Full schema-compatible responses without API keys (`simulated: true`, empty audio) |
| **Real Mode** | ✅ Complete | Groq API integration with `SINDHI_VOICE_MODE=real` and valid `GROQ_API_KEY` |
| **Testing** | ✅ Complete | 15 backend unittest + 22 ML pytest (mock), frontend typecheck/lint/build |

### Planned (Post-Hackathon 📋)

| Component | Status | Details |
|-----------|--------|---------|
| **Redis-backed Rooms** | 📋 Planned | Persistent room store with TTL, pub/sub for multi-worker WebSocket support |
| **Multi-worker Scaling** | 📋 Planned | Gunicorn/Uvicorn multi-worker, sticky sessions or Redis WebSocket broker |
| **Database Persistence** | 📋 Planned | PostgreSQL for room/conversation history, audio blob storage (S3) |
| **Authentication** | 📋 Planned | JWT tokens, participant identity verification, rate limiting |
| **Expanded Languages** | 📋 Planned | More `SUPPORTED_LANGUAGES` + `NEURAL_VOICE_MAP` + dialect prompts as ML models improve |
| **Observability** | 📋 Planned | OpenTelemetry tracing, Prometheus metrics, structured JSON logs |
| **Voice Activity Detection** | 📋 Planned | Server-side VAD to auto-split turns |
| **Full-Duplex Streaming** | 📋 Planned | Overlapping speech handling, streaming translation without `end_of_audio` |
| **CI/CD Pipeline** | 📋 Planned | GitHub Actions for backend/ML/frontend tests, contract tests, load tests |
| **Docker/Nginx Deployment** | 📋 Planned | Container orchestration, reverse proxy, HTTPS/WSS termination |

See [Project Overview Roadmap](project-overview.md#roadmap) for versioned milestones.