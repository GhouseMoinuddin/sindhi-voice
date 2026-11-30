# Sindhi Voice — Project Overview

## Hackathon Origin

**Sindhi Voice** was built for the **Scaler × Wispr Flow "India Runs on Voice" Hackathon (Round 2)**.

### Problem Statement
India's linguistic diversity creates daily communication barriers. People from different states cannot easily converse — a Telugu speaker in Hyderabad struggles to ask a Hindi-speaking auto-rickshaw driver for directions, bargain at a local market, or explain symptoms at a clinic. Standard translation tools fail because they:
- Miss regional dialects (Hyderabadi Dakhni, Telangana Telugu, Coastal Andhra)
- Truncate multi-sentence utterances
- Contaminate scripts (Devanagari in Telugu output)
- Translate idioms literally ("out of station" → "station से बाहर")

### Solution
A **voice-first, dialect-aware translation prototype** enabling two people speaking different Indian languages to converse naturally:
- **Speaker A** speaks in Telugu → **Speaker B** hears Hindi (and vice versa)
- Regional context (dialect, speaking style, slang) threaded through the translation LLM
- Mock mode for demos without API keys; real mode with Groq Whisper + GPT-OSS + Edge-TTS
- Two conversation modes: Remote (room-based WebSocket) and In-Person (pass-the-phone or two-device)

### Market Bargaining Demo Scenario
The prototype's benchmark includes 20 real-world scenarios, with the **auto-rickshaw fare negotiation** as the flagship demo:
> **Telugu**: "అన్నా, సికింద్రాబాద్ స్టేషన్ కి ఎంత తీసుకుంటావ్? మీటర్ మీద రావా?"  
> **Hindi**: "भाई, सिकंदराबाद स्टेशन तक कितना चार्ज लेगा? मीटर पर चलोगे क्या?"

This demonstrates dialect-aware translation (Hyderabadi Dakhni "अन्ना/भाई", loanword transliteration "स्टेशन/मीटर", complete multi-clause translation).

### Target Users
- Cross-regional families (grandparents/grandchildren speaking different languages)
- Travelers and tourists in India
- Market vendors and customers across language barriers
- Healthcare providers and patients
- Business teams across Indian states

### Expected Impact
Demonstrate that dialect-aware, script-pure, complete-translation voice-to-voice translation is achievable for Indian languages using cloud AI (Groq + Edge-TTS) without local GPU infrastructure.

---

## What is Sindhi Voice?

Sindhi Voice is a real-time multilingual voice translation application built for Indian languages. It enables people who speak different Indian languages to converse naturally by translating spoken audio in near real-time using a three-stage ML pipeline: **Automatic Speech Recognition (ASR)** → **Dialect-Aware Translation** → **Neural Text-to-Speech (TTS)**.

The project is structured as a **monorepo** with three independent components:

| Component | Technology | Port | Purpose |
|-----------|------------|------|---------|
| **Frontend** | React 19 + TypeScript + Vite + Tailwind CSS 4 | 5173 | Single-page application with hash-based routing |
| **Backend** | FastAPI + Uvicorn | 8000 | HTTP/WebSocket API, ML pipeline orchestration |
| **ML** | Python (Groq Whisper, Groq LLM, Edge-TTS) | — | Three-stage pipeline: ASR → Translation → TTS |

---

## Team Structure

Three-person team with clear workstream ownership:

| Contributor | Role | Workstream | Branch Ownership |
|-------------|------|------------|------------------|
| **Ghouse Moinuddin** | Full Stack Developer (Project Owner) | Frontend + Backend + Integration | `fullstack`, `main` |
| **Shaizeen** | ML Engineer | ML Pipeline (ASR, Translation, TTS) | `ml` |
| **Shaik Majid Ali** | Deployment Engineer | Docker, Infrastructure, CI/CD | `deploy` |

Integration flow: `ml` → `fullstack` → `main` (with `deploy` for infrastructure)

See [Team & Contributions](team-and-contributions.md) for detailed roles, responsibilities, and workflow.

---

## Conversation Modes

### 1. Remote Conversation (Room-Based)
- **Two participants on separate devices** connect via a room code
- Host creates a room → gets an 8-character code (e.g., `A1B2C3D4`)
- Partner joins using the code
- Real-time WebSocket communication via `ws://localhost:8000/api/v1/rooms/{room_id}/ws`
- Each participant selects their own language, dialect, speaking style
- Voice turns are streamed, processed, and delivered to the partner's device

### 2. In-Person — One Device
- **Two people sharing one device** (pass-the-phone style)
- Speaker A records → translation plays → Speaker B records → translation plays
- Manual speaker switching with a toggle button
- Same ML pipeline, no WebSocket needed (uses HTTP `/api/v1/voice/translate`)

### 3. In-Person — Two Devices *(Planned / UI Only)*
- Landing page and mode selection include this option
- Implementation pending

---

## Supported Languages

| Code | Language | Native Name | Status |
|------|----------|-------------|--------|
| `te` | **Telugu** | తెలుగు | ✅ **Live** — Full pipeline support |
| `hi` | **Hindi** | हिन्दी | ✅ **Live** — Full pipeline support |
| `en` | **English (India)** | English | ✅ **Live** — Full pipeline support |

**22 Scheduled Languages (UI selectors only — not yet ML-enabled):**
Assamese, Bengali, Bodo, Dogri, Gujarati, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Meitei, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, **Sindhi**, Tamil, **Telugu**, Urdu

The UI includes all 22 Eighth Schedule languages for future expansion, but **only Telugu ↔ Hindi (and English) have working ML pipelines today**.

---

## Key Features

| Feature | Description |
|---------|-------------|
| **Dialect-Aware Translation** | Telangana/Rayalaseema/Coastal Telugu; Hyderabadi Dakhni / Delhi NCR / Standard Hindi |
| **Speaking Style** | Casual / Neutral / Formal — adjusts translation tone |
| **Regional Slang Toggle** | Enable/disable colloquial expressions per speaker |
| **Auto Dialect Detection** | Geolocation-based dialect suggestion (frontend) |
| **Mock Mode** | Full API compatibility without Groq API key — validates audio, returns simulated responses |
| **Real Mode** | Uses Groq Whisper (ASR) + Groq LLM (Translation) + Edge-TTS (TTS) |
| **Room Lifecycle** | 2-hour TTL, auto-cleanup on expiry, reconnection support |
| **Audio Streaming** | Chunked WebSocket upload (100ms MediaRecorder intervals) |
| **Latency Metrics** | Per-stage (ASR/Translation/TTS) and total latency returned |
| **Theme Support** | Light/Dark mode with CSS variables, persisted in localStorage |

---

## Tech Stack

### Frontend
- **React 19** + **TypeScript** + **Vite 6**
- **Tailwind CSS 4** (CSS-first, `@import "tailwindcss"`)
- **Hash-based routing** (`#/remote`, `#/in-person-one-device`, etc.)
- **Axios** for HTTP, native `WebSocket` for real-time
- **MediaRecorder API** for microphone capture (WebM/Opus)
- **ESLint** (flat config) + **Prettier** + **TypeScript strict mode**

### Backend
- **FastAPI** + **Uvicorn** (async)
- **Pydantic v2** for validation
- **In-memory room store** (dict) with 2-hour TTL
- **WebSocket endpoints** for room communication
- **Threadpool execution** for blocking ML pipeline calls
- **Structured logging** with request IDs, pipeline stage timings

### ML Pipeline
- **ASR**: Groq-hosted **Whisper Large v3** (`whisper-large-v3`)
- **Translation**: Groq-hosted **OpenAI GPT-OSS-120B** (`openai/gpt-oss-120b`)
- **TTS**: **Edge-TTS** (Microsoft Azure neural voices)
  - Telugu: `te-IN-MohanNeural` (male)
  - Hindi: `hi-IN-SwaraNeural` (female)
  - English: `en-IN-NeerjaNeural` (female, Indian accent)
- **Dialect System Prompts**: Hand-crafted per language for script purity, idiom accuracy, loanword transliteration
- **Max Audio**: 25 MB (Groq limit)
- **Stage Timeout**: 20 seconds per stage

---

## Use Cases

1. **Cross-regional family calls** — Grandparent in Telangana speaks Telugu, grandchild in Delhi hears Hindi
2. **Business meetings** — Teams across Karnataka, Maharashtra, Tamil Nadu using native languages
3. **Tourism & hospitality** — Hotel staff and guests communicating without shared language
4. **Healthcare** — Doctor-patient consultations in preferred languages
5. **Education** — Language learning with real-time spoken feedback

---

## Goals & Limitations

### Goals
- **Near real-time** voice translation (< 3s total latency target)
- **Cultural fidelity** — not just word-for-word translation
- **Privacy-first** — no persistent audio storage, ephemeral rooms
- **Offline-capable mock mode** for development and demos

### Current Limitations
- **Only Telugu ↔ Hindi (and English) work end-to-end**
- **No persistent rooms** — in-memory only, lost on backend restart
- **Max 2 participants per room**
- **Mock mode returns empty audio** — no TTS playback
- **No authentication/authorization** on room endpoints
- **Single backend instance** — no horizontal scaling for WebSockets

---

## Roadmap

| Phase | Scope |
|-------|-------|
| **v1.0** (Current) | Telugu ↔ Hindi live, mock mode, 3 conversation modes, 22 languages in UI |
| **v1.1** | Add more language pairs (kn↔te, ta↔ml, gu↔hi, etc.) |
| **v1.2** | Persistent rooms (Redis), room history, reconnection robustness |
| **v1.3** | Authentication, user accounts, saved conversations |
| **v2.0** | Multi-party rooms, broadcast mode, mobile apps |

---

## Repository Structure

```
sindhi-voice/
├── frontend/              # React + Vite + Tailwind
│   ├── src/
│   │   ├── pages/         # Landing, ModeSelection, Remote*, InPerson*, Workspace
│   │   ├── components/    # UI components, sections, layout
│   │   ├── services/      # api.ts, voiceService.ts, voiceSocket.ts, languageService.ts
│   │   ├── hooks/         # useLanguages, useTheme
│   │   ├── data/          # scheduledLanguages, regionalProfiles, landingData
│   │   ├── types/         # TypeScript interfaces
│   │   └── utils/         # logger
│   ├── package.json
│   └── vite.config.ts
├── backend/               # FastAPI
│   ├── app/
│   │   ├── main.py        # App factory, CORS, middleware, /health
│   │   ├── api/v1/endpoints/  # voice.py, voice_stream.py, rooms.py, languages.py
│   │   └── logging_config.py
│   ├── requirements.txt
│   └── pyproject.toml
├── ml/                    # ML Pipeline
│   ├── src/
│   │   ├── config.py      # SUPPORTED_LANGUAGES, NEURAL_VOICE_MAP, DIALECT_SYSTEM_PROMPTS
│   │   ├── pipeline.py    # process_conversation() orchestrator
│   │   ├── asr.py         # transcribe_audio() → Groq Whisper
│   │   ├── translator.py  # translate_text() → Groq LLM
│   │   ├── tts.py         # synthesize_speech() → Edge-TTS
│   │   └── logging_config.py
│   ├── requirements.txt
│   ├── .env.example
│   └── tests/
├── docs/                  # Documentation (this directory)
└── AGENTS.md              # Agent instructions
```

---

## Branches & Workflow

| Branch | Purpose |
|--------|---------|
| `main` | Stable releases |
| `fullstack` | Frontend + Backend integration |
| `ml` | ML pipeline development |
| `deploy` | Infrastructure / CI/CD |

---

## License

MIT License — see repository root for details.