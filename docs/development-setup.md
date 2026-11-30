# Sindhi Voice — Development Setup

## Prerequisites

| Tool | Minimum Version | Notes |
|------|-----------------|-------|
| **Node.js** | 20.x | LTS recommended (for frontend) |
| **npm** | 10.x | Comes with Node.js |
| **Python** | 3.11+ | Required for backend and ML |
| **uv** | 0.4+ | Fast Python package installer (recommended) or pip/venv |
| **Git** | 2.x | For version control |

---

## Quick Start (Mock Mode — No API Keys Required)

Mock mode validates the full audio pipeline without calling Groq. Use this for frontend development, UI testing, and CI.

### 1. Clone Repository
```bash
git clone https://github.com/your-org/sindhi-voice.git
cd sindhi-voice
```

### 2. Backend Setup
```bash
cd backend

# Create virtual environment (using uv - faster)
uv venv
source .venv/bin/activate

# Install dependencies
uv pip install -r requirements.txt

# Start backend in mock mode (default when GROQ_API_KEY not set)
SINDHI_VOICE_MODE=mock uvicorn app.main:app --reload --port 8000
```

Backend runs at `http://localhost:8000`
- Health check: `GET /health`
- API docs: `GET /docs` (Swagger UI)
- Voice capabilities: `GET /api/v1/voice/capabilities`

### 3. Frontend Setup (New Terminal)
```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

Frontend runs at `http://localhost:5173`
- Vite proxies `/api/*` → `http://localhost:8000` (see `vite.config.ts`)

### 4. Open Application
Navigate to `http://localhost:5173` — you should see the landing page. Try the live sandbox or create a remote room.

---

## Real Mode (With Groq API Key)

Real mode uses the actual ML pipeline: Groq Whisper (ASR) → Groq LLM (Translation) → Edge-TTS (TTS).

### 1. Get Groq API Key
1. Sign up at [console.groq.com](https://console.groq.com)
2. Create an API key
3. Copy the key

### 2. Configure ML Environment
```bash
cd ml
cp .env.example .env
# Edit .env and add your key:
# GROQ_API_KEY=your_groq_api_key_here
```

Optional: Override models in `.env`:
```env
WHISPER_MODEL=whisper-large-v3
TRANSLATION_MODEL=openai/gpt-oss-120b
```

### 3. Install ML Dependencies
```bash
cd ml
uv venv
source .venv/bin/activate
uv pip install -r requirements.txt
```

### 4. Start Backend in Real Mode
```bash
cd ../backend
source .venv/bin/activate
SINDHI_VOICE_MODE=real uvicorn app.main:app --reload --port 8000
```

### 5. Verify Real Mode
```bash
curl http://localhost:8000/api/v1/voice/capabilities
# Should return: "mode": "real", "ready": true
```

---

## Environment Variables Reference

### Backend (`.env` or shell)
| Variable | Default | Values | Description |
|----------|---------|--------|-------------|
| `LOG_LEVEL` | `20` | `10` (DEBUG), `20` (INFO), `30` (WARNING) | Python logging level |
| `ENVIRONMENT` | `Development` | Any string | Label in startup banner |
| `SINDHI_VOICE_MODE` | `auto` | `auto`, `mock`, `real` | Runtime mode selector |

**Mode Resolution Logic** (`backend/app/api/v1/endpoints/voice.py:_resolve_runtime_mode`):
- `mock` → Always mock mode
- `real` → Real mode **only if** `GROQ_API_KEY` is valid; otherwise error
- `auto` → Real mode if `GROQ_API_KEY` valid; otherwise mock mode (safe default)

### ML (`ml/.env`)
| Variable | Required | Description |
|----------|----------|-------------|
| `GROQ_API_KEY` | Yes (real mode) | Groq API key for Whisper + LLM |
| `WHISPER_MODEL` | No | Groq ASR model (default: `whisper-large-v3`) |
| `TRANSLATION_MODEL` | No | Groq translation model (default: `openai/gpt-oss-120b`) |

### Frontend (`frontend/.env` or shell)
| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:8000` | Backend base URL for API calls |

---

## Running Tests

### Backend Tests (Unit + Adapter)
```bash
cd backend
source .venv/bin/activate

# All tests (includes mock mode tests)
.venv/bin/python -m unittest discover -s tests -v

# Specific test file
.venv/bin/python -m unittest tests.test_voice_endpoints -v
```

**Test Coverage** (15 tests):
- Voice capabilities endpoint (mock & real mode)
- Voice translate endpoint (validation, mock response, error handling)
- TTS endpoint (valid/invalid language, error handling)
- Room endpoints (create, join, get, full/expired/not found)
- Room WebSocket (connect, partner events, audio flow, disconnect)

### ML Pipeline Tests (Mock)
```bash
cd ml
source .venv/bin/activate

# Mock tests (patch external providers — no API key needed)
.venv/bin/python -m pytest tests/test_pipeline_mock.py -v

# With coverage
.venv/bin/python -m pytest tests/test_pipeline_mock.py --cov=src --cov-report=term-missing
```

**Test Coverage** (22 tests):
- Full pipeline orchestration (success, ASR failure, translation failure, TTS failure)
- ASR stage (Groq Whisper integration, language hints, errors)
- Translation stage (dialect prompts, style/slang, Groq LLM integration)
- TTS stage (Edge-TTS voices, language mapping, audio generation)

### Frontend Tests
```bash
cd frontend

# Type checking
npm run typecheck

# Linting
npm run lint

# Format check
npm run format:check

# Unit tests (if configured)
npm test
```

---

## Git Workflow

### Branch Structure (Hackathon Team)

| Branch | Owner | Purpose | Integration Flow |
|--------|-------|---------|------------------|
| `main` | Ghouse Moinuddin | Stable releases, production-ready code | Protected, PR required. Receives from `fullstack` after integration testing |
| `fullstack` | Ghouse Moinuddin | Frontend + Backend integration | Primary integration branch. Receives from `ml` (ML pipeline) and feature branches |
| `ml` | Shaizeen | ML pipeline development | ML Engineer workstream. PRs to `fullstack` when pipeline changes are ready |
| `deploy` | Shaik Majid Ali | Infrastructure / CI/CD | Deployment Engineer workstream. Infrastructure changes, Docker, Nginx, CI/CD configs |

### Branch Ownership & Responsibilities

- **`ml` branch (Shaizeen)**: All ML pipeline code in `ml/src/`, `ml/tests/`, `ml/requirements.txt`, dialect prompts, model configs. Changes tested with `pytest tests/test_pipeline_mock.py -v` before PR to `fullstack`.

- **`fullstack` branch (Ghouse Moinuddin)**: Frontend (`frontend/`), Backend (`backend/`), integration of ML pipeline via `sys.path` import. Runs full test suite: backend unittest, ML mock tests, frontend typecheck/lint/build.

- **`deploy` branch (Shaik Majid Ali)**: Dockerfiles, docker-compose.yml, Nginx configs, GitHub Actions workflows, infrastructure-as-code. Does not contain application code.

- **`main` branch (Ghouse Moinuddin)**: Stable tagged releases only. Protected. Receives merges from `fullstack` after full integration verification.

### Typical Integration Flow

```bash
# 1. ML Engineer develops on ml branch
git checkout ml
git pull origin ml
# ... develop ML features ...
git add .
git commit -m "feat(ml): add new dialect prompt for X"
git push origin ml
# Open PR: ml → fullstack
# After review & CI: merge to fullstack

# 2. Full Stack Developer integrates on fullstack branch
git checkout fullstack
git pull origin fullstack
# ... develop frontend/backend features ...
# Or merge ml PR when ready
git add .
git commit -m "feat(frontend): add dialect selector to remote workspace"
git push origin fullstack
# Run full test suite locally
cd backend && .venv/bin/python -m unittest discover -s tests -v
cd ../ml && .venv/bin/python -m pytest tests/test_pipeline_mock.py -v
cd ../frontend && npm run typecheck && npm run lint && npm run build
# Open PR: fullstack → main (for release)

# 3. Deployment Engineer works on deploy branch
git checkout deploy
git pull origin deploy
# ... Docker, Nginx, CI/CD configs ...
git push origin deploy
```

### Commit Message Convention

```
type(scope): short description

Longer description if needed.

Types: feat, fix, docs, style, refactor, test, chore, perf
Scopes: frontend, backend, ml, deploy, docs, ci
```

Examples:
```
feat(frontend): add dialect selector to remote workspace
fix(backend): handle empty audio upload in voice translate
feat(ml): add Telangana Telugu dialect prompt for translator
docs: update development setup with uv instructions
refactor(ml): extract dialect prompt builder from translator
deploy: add Nginx reverse proxy config for HTTPS
```

### Pull Request Requirements

- **ML → fullstack**: All 22 ML mock tests pass, `test_pipeline_mock.py` covers new behavior
- **fullstack → main**: All backend tests (15), ML mock tests (22), frontend typecheck/lint/build pass
- **No secrets** in diffs — `.env` files are gitignored
- **Documentation updated** if endpoints, configs, or contracts change
- **Frontend integration verified** manually if API contracts changed

---

## Project Structure Reference

```
sindhi-voice/
├── frontend/                    # React + Vite + Tailwind
│   ├── src/
│   │   ├── pages/              # Route components
│   │   ├── components/         # Reusable UI
│   │   ├── services/           # API clients (api.ts, voiceService.ts, voiceSocket.ts)
│   │   ├── hooks/              # Custom React hooks
│   │   ├── data/               # Static data (languages, profiles)
│   │   ├── types/              # TypeScript interfaces
│   │   └── utils/              # Logger, helpers
│   ├── public/
│   ├── package.json
│   ├── vite.config.ts          # Vite config + /api proxy
│   ├── tsconfig.json
│   ├── eslint.config.js        # Flat ESLint config
│   └── .prettierrc
│
├── backend/                     # FastAPI
│   ├── app/
│   │   ├── main.py             # App factory, middleware, /health
│   │   ├── api/v1/
│   │   │   ├── api.py          # Router aggregation
│   │   │   └── endpoints/      # voice.py, voice_stream.py, rooms.py, languages.py
│   │   └── logging_config.py   # Structured logging, request IDs
│   ├── tests/                  # Unit tests (unittest)
│   ├── requirements.txt
│   ├── pyproject.toml          # Tool config (ruff, mypy, pytest)
│   └── .python-version
│
├── ml/                          # ML Pipeline
│   ├── src/
│   │   ├── config.py           # Constants, dialect prompts, voice map
│   │   ├── pipeline.py         # process_conversation() orchestrator
│   │   ├── asr.py              # Groq Whisper transcription
│   │   ├── translator.py       # Groq LLM translation
│   │   ├── tts.py              # Edge-TTS synthesis
│   │   └── logging_config.py
│   ├── tests/
│   │   └── test_pipeline_mock.py
│   ├── requirements.txt
│   ├── .env.example
│   └── pyproject.toml
│
├── docs/                        # Documentation
│   ├── project-overview.md
│   ├── system-architecture.md
│   ├── development-setup.md
│   └── testing-status.md
│
├── AGENTS.md                    # Agent instructions
├── .gitignore
└── README.md                    # Root readme (if exists)
```

---

## Common Development Tasks

### Add a New Language to UI (Not ML)
```bash
# Edit frontend/src/data/scheduledLanguages.ts
# Add entry to SCHEDULED_LANGUAGES array
# No backend/ML changes needed — UI only
```

### Add a New Language to ML Pipeline
1. `ml/src/config.py`: Add to `SUPPORTED_LANGUAGES`, `NEURAL_VOICE_MAP`, `WHISPER_LANGUAGE_HINTS`, `DIALECT_SYSTEM_PROMPTS`
2. `ml/src/asr.py`: Verify Whisper supports the language code
3. `ml/src/translator.py`: Verify prompt works for target language
4. `ml/src/tts.py`: Verify Edge-TTS has a voice for the language
5. `backend/app/api/v1/endpoints/voice.py`: `supported_pairs` includes new pair
6. Test: `cd ml && .venv/bin/python -m pytest tests/ -v`

### Modify Dialect Prompts
```bash
# Edit ml/src/config.py → DIALECT_SYSTEM_PROMPTS
# Changes take effect on next backend restart (auto-reload in dev)
```

### Debug WebSocket Issues
```bash
# Backend logs show structured WS events:
# LOG_LEVEL=10 uvicorn app.main:app --reload --port 8000

# Frontend: open DevTools → Network → WS → inspect frames
# Console logs from voiceSocket.ts (createLogger("VOICE_SOCKET"))
```

### Frontend Proxy Issues
```bash
# Check vite.config.ts → server.proxy
# Should be: "/api": { "target": "http://localhost:8000", "changeOrigin": true }
# If backend on different port, update VITE_API_BASE_URL
```

---

## Troubleshooting

| Issue | Cause | Fix |
|-------|-------|-----|
| `ModuleNotFoundError: src` in backend | ML not on sys.path | Backend adds `ml` to sys.path in `voice.py:_load_pipeline()` |
| `GROQ_API_KEY not set` | Real mode without key | Set `SINDHI_VOICE_MODE=mock` or add key to `ml/.env` |
| WebSocket connection fails | Wrong URL or room expired | Check `ws://localhost:8000/api/v1/rooms/{room_id}/ws?participant_id=...` |
| CORS error | Frontend port not allowed | Update `allow_origins` in `backend/app/main.py` |
| Audio playback blocked | Browser autoplay policy | User must interact (tap mic) before audio plays |
| `edge-tts` fails | Missing system deps | `pip install edge-tts` (included in requirements.txt) |
| Frontend build fails | TypeScript errors | Run `npm run typecheck` to see exact errors |

---

## IDE Setup Recommendations

### VS Code Extensions
- **Python** (Microsoft) — Pylance, debugging
- **TypeScript/JavaScript** — Built-in
- **Tailwind CSS IntelliSense** — Class completion
- **ESLint** — Linting in editor
- **Prettier** — Format on save
- **GitLens** — Git integration

### Settings (`.vscode/settings.json`)
```json
{
  "python.defaultInterpreterPath": "${workspaceFolder}/backend/.venv/bin/python",
  "typescript.tsdk": "${workspaceFolder}/frontend/node_modules/typescript/lib",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "files.associations": {
    "*.css": "tailwindcss"
  }
}
```

---

## CI/CD Notes

- **GitHub Actions** (if configured): Run backend tests, ML tests, frontend lint/typecheck
- **Docker**: Each component can be containerized separately
- **Deploy**: Frontend → static hosting (Vercel, Netlify); Backend → container/VM; ML → same as backend or separate service

---

## License

MIT License — see repository root for details.