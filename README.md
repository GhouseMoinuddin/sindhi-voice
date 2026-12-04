# sindhi-voice
India's Real-Time Voice Translation Bridge

## AWS Link
https://51-21-201-145.sslip.io/

## Run with Docker
    docker compose up --build

Open http://localhost:5173
No API key is needed. Without a key, the app runs in mock mode.


 Sindhi Voice — India's Real-Time Voice Translation Bridge

Real-time, dialect-aware voice-to-voice translation for Indian languages — built for the **Scaler × Wispr Flow "India Runs on Voice" Hackathon (Round 2)**. Sindhi Voice enables two people speaking different Indian languages (currently **Telugu ↔ Hindi**, with English support) to converse naturally through a three-stage cloud ML pipeline: **ASR → Dialect-Aware Translation → Neural TTS**.

## Quick Start

### Docker (Recommended — No API Key Needed)

```bash
docker compose up --build
```

Open **http://localhost:5173**. The app runs in **mock mode** by default — full pipeline compatibility without a Groq API key. No real audio is synthesized.

### Manual Setup (Local Development)

```bash
# 1. Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
SINDHI_VOICE_MODE=mock uvicorn app.main:app --reload --port 8000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev   # http://localhost:5173, proxies /api → localhost:8000
```

---

## What It Does

| Feature | Detail |
|---------|--------|
| **Voice-to-voice translation** | Telugu ↔ Hindi (bidirectional), English supported |
| **Conversation modes** | Remote (room-based WebSocket), In-Person One Device (pass-the-phone), In-Person Two Devices (UI placeholder) |
| **Mock mode** | Full API shape without API keys — validates audio, returns simulated responses |
| **Real mode** | Groq Whisper-large-v3 (ASR) + GPT-OSS-120B (Translation) + Edge-TTS (TTS) |
| **Rooms** | 8-character room codes, max 2 participants, 2-hour TTL, in-memory |
| **Dialect awareness** | Telangana/Rayalaseema/Coastal Telugu; Hyderabadi Dakhni/Delhi NCR/Standard Hindi; casual/neutral/formal styles |

## Repository Structure

```
sindhi-voice/
├── frontend/              # React 19 + TypeScript + Vite + Tailwind CSS 4 (port 5173)
│   ├── src/
│   │   ├── pages/         # LandingPage, ModeSelection, Remote*, InPerson*, Workspace
│   │   ├── components/    # Layout, sections, UI primitives
│   │   ├── services/      # api.ts, voiceService.ts, voiceSocket.ts, languageService.ts
│   │   ├── hooks/         # useLanguages, useTheme
│   │   ├── data/          # scheduledLanguages, regionalProfiles, landingData
│   │   ├── types/         # TypeScript interfaces
│   │   └── utils/         # logger, speechPreview
│   ├── package.json
│   └── vite.config.ts
├── backend/               # FastAPI + Uvicorn (port 8000)
│   ├── app/
│   │   ├── main.py        # App factory, CORS, request-ID middleware, /health
│   │   ├── api/v1/api.py  # Router aggregation
│   │   ├── api/v1/endpoints/  # voice.py, voice_stream.py, rooms.py, languages.py
│   │   └── logging_config.py
│   ├── tests/             # unittest suite
│   ├── requirements.txt
│   └── Dockerfile
├── ml/                    # ML pipeline (Groq Whisper → GPT-OSS → Edge-TTS)
│   ├── src/               # config, pipeline, asr, translator, tts, logging_config
│   ├── tests/             # pytest mock suite
│   ├── requirements.txt
│   ├── .env.example
│   └── VOICE_PIPELINE_GUIDE.md
├── docs/                  # Project documentation
│   ├── project-overview.md
│   ├── system-architecture.md
│   ├── development-setup.md
│   ├── testing-status.md
│   └── team-and-contributions.md
├── docker-compose.yml     # Frontend + backend services
├── .dockerignore
├── .gitignore
├── .env.example
└── README.md
```

## API Endpoints (Backend, `:8000`)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/` | Welcome message |
| `GET` | `/api/v1/languages` | Supported languages (`te`, `hi`) |
| `GET` | `/api/v1/voice/capabilities` | Runtime mode, supported pairs, max audio size |
| `POST` | `/api/v1/voice/translate` | Single-turn voice translation (multipart upload) |
| `GET` | `/api/v1/voice/tts` | Direct text-to-speech demo (query params: `text`, `language`) |
| `WS` | `/api/v1/voice/stream` | Streaming voice translation WebSocket |
| `POST` | `/api/v1/rooms` | Create a room (returns `room_id`, `room_code`, `participant_id`) |
| `POST` | `/api/v1/rooms/{room_code}/join` | Join a room by 8-char code |
| `GET` | `/api/v1/rooms/{room_id}` | Get room state |
| `WS` | `/api/v1/rooms/{room_id}/ws?participant_id=...` | Real-time room voice relay |

## Environment Variables

### Backend (`backend/`)
| Variable | Default | Values | Description |
|----------|---------|--------|-------------|
| `SINDHI_VOICE_MODE` | `auto` | `auto`, `mock`, `real` | Runtime mode selector |
| `LOG_LEVEL` | `20` | `10`/`20`/`30` | Python logging level |
| `ENVIRONMENT` | `Development` | any | Startup banner label |
| `GROQ_API_KEY` | *(unset)* | key string | Groq API key (required for real mode) |

**Mode resolution:** `auto` → real if `GROQ_API_KEY` valid, else mock. `mock` → always mock. `real` → real only if key valid, otherwise 503.

### ML (`ml/`)
| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GROQ_API_KEY` | Yes (real) | — | Groq API key for Whisper + LLM |
| `WHISPER_MODEL` | No | `whisper-large-v3` | ASR model |
| `TRANSLATION_MODEL` | No | `openai/gpt-oss-120b` | Translation model |

### Frontend (`frontend/`)
| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:8000` | Backend base URL |

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Axios, native WebSocket, MediaRecorder API
- **Backend:** FastAPI, Uvicorn, Pydantic v2, in-memory room store, threadpool for blocking ML calls
- **ML:** Groq Whisper-large-v3 (ASR), Groq openai/gpt-oss-120b (translation), Edge-TTS (neural voices: `te-IN-MohanNeural`, `hi-IN-SwaraNeural`, `en-IN-NeerjaNeural`)
- **Docker:** `docker-compose.yml` with `frontend` (port `5173:80`) and `backend` (port `8000:8000`) services

## Testing

```bash
# Backend (unittest, mock mode)
cd backend && source .venv/bin/activate && python -m unittest discover -s tests -v

# ML pipeline (pytest, mock mode)
cd ml && source .venv/bin/activate && pytest tests/test_pipeline_mock.py -v

# Frontend quality gates
cd frontend && npm run typecheck && npm run lint && npm run build
```

- Backend: 15 tests (voice capabilities, translate, TTS, rooms CRUD, room WebSocket)
- ML: 22 mock tests (pipeline orchestration, ASR, translation, TTS stages)
- Frontend: TypeScript strict, ESLint flat config, production build

## Documentation

| Doc | Path | Purpose |
|-----|------|---------|
| Project Overview | `docs/project-overview.md` | Hackathon origin, problem, solution, features, roadmap |
| System Architecture | `docs/system-architecture.md` | Component diagrams, endpoint specs, data flows, security |
| Development Setup | `docs/development-setup.md` | Prerequisites, quick start, env vars, testing, git workflow |
| Testing Status | `docs/testing-status.md` | Test coverage, incomplete areas, CI recommendations |
| Team & Contributions | `docs/team-and-contributions.md` | Team roles, branch ownership, commit conventions, PR requirements |
| ML Voice Pipeline Guide | `ml/VOICE_PIPELINE_GUIDE.md` | Pipeline architecture walkthrough, sequence diagrams |

## License

MIT License — see repository root for details.
