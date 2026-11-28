# Sindhi Voice — ML Pipeline

> **Hackathon:** Scaler × Wispr Flow "India Runs on Voice" — Round 2  
> **Submission Deadline:** November 30, 2026  
> **ML Contributor role:** Speech Recognition → Dialect-Aware Translation → Text-to-Speech

---

## Pipeline Overview

```
 ┌─────────────────────────────────────────────────────────────────┐
 │                    SINDHI VOICE — ML ENGINE                     │
 │                                                                 │
 │  Browser Mic                                                    │
 │      │  (WebM/WAV audio bytes)                                  │
 │      ▼                                                          │
 │  ┌────────────────────────────────────────────────────────┐     │
 │  │  Stage 1 — ASR                              ~400 ms    │     │
 │  │  Groq Whisper-large-v3                                 │     │
 │  │  • Regional accent hints (Telangana, Dakhni, Hinglish) │     │
 │  │  • Auto-detect OR language-pinned                      │     │
 │  └────────────────────────┬───────────────────────────────┘     │
 │                           │  raw transcript text                │
 │                           ▼                                     │
 │  ┌────────────────────────────────────────────────────────┐     │
 │  │  Stage 2 — Translation                      ~350 ms    │     │
 │  │  Groq Llama-3.3-70B-Versatile                          │     │
 │  │  • Dialect system prompts (Telangana / Coastal Andhra  │     │
 │  │    / Hyderabadi Dakhni / Tenglish / Hinglish)          │     │
 │  │  • Idiom normalisation + cultural term preservation    │     │
 │  └────────────────────────┬───────────────────────────────┘     │
 │                           │  translated text                    │
 │                           ▼                                     │
 │  ┌────────────────────────────────────────────────────────┐     │
 │  │  Stage 3 — TTS                              ~600 ms    │     │
 │  │  Microsoft Edge-TTS (Azure Neural Voices)              │     │
 │  │  te → te-IN-MohanNeural  (Telugu, male)                │     │
 │  │  hi → hi-IN-SwaraNeural  (Hindi, female)               │     │
 │  │  en → en-IN-NeerjaNeural (English India, female)       │     │
 │  └────────────────────────┬───────────────────────────────┘     │
 │                           │  MP3 bytes (base64 for HTTP)        │
 │                           ▼                                     │
 │             React Frontend — plays audio                        │
 └─────────────────────────────────────────────────────────────────┘
                   Total: ~1.3 s end-to-end (target < 2 s)
```

---

## Supported Languages & Dialects

| Code | Language | Dialects Covered |
|------|----------|-----------------|
| `te` | Telugu | Telangana Telugu, Coastal Andhra Telugu, Tenglish code-mix |
| `hi` | Hindi | Hyderabadi Dakhni Hindi, Standard Hinglish |
| `en` | English | Indian English (prepone, out-of-station, do the needful) |

### Dialect Details

**Telangana Telugu**  
Retroflex consonants, Urdu/Hindi loanwords (ఖుషీ, జరూర్), `antu`-endings instead of `ani`, Telugu-rhythm sentence structure.

**Coastal Andhra Telugu**  
Classical vocabulary, long vowels, formal honorifics (మీరు, తమరు), Sanskritised register.

**Hyderabadi Dakhni Hindi**  
Deccan Urdu-Hindi register — `ka` instead of `kya`, `ka re`, `jhat se`, Persian/Arabic loanwords through Urdu, Telugu intonation pattern.

**Tenglish / Hinglish Code-mix**  
Free mixing of English words with Telugu/Hindi grammar: `meeting కి రా`, `deadline miss అయింది`, `yaar meeting cancel ho gayi`.

---

## Quickstart

```bash
# 1. Clone & enter the ml/ directory
git clone https://github.com/your-org/sindhi-voice.git
cd sindhi-voice/ml

# 2. Create a virtual environment
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure API key
cp .env.example .env
# Edit .env → set GROQ_API_KEY=your_key_here

# 5. Run offline unit tests (no API key needed)
pytest tests/test_pipeline_mock.py -v

# 6. Start the FastAPI dev server
uvicorn examples.fastapi_sample_app:app --reload --port 8000
# → Docs at http://localhost:8000/docs

# 7. Run the full benchmark (requires GROQ_API_KEY)
python tests/run_benchmark.py
```

---

## Module Structure

```
ml/
├── README.md                    ← You are here
├── VOICE_PIPELINE_GUIDE.md      ← Integration guide for Full Stack teammate
├── .env.example                 ← API key template
├── .gitignore
├── requirements.txt
│
├── src/                         ← Core ML engine (import this in FastAPI)
│   ├── __init__.py              ← 4 public functions
│   ├── config.py                ← Env vars, voice map, dialect prompts
│   ├── asr.py                   ← Stage 1: transcribe_audio()
│   ├── translator.py            ← Stage 2: translate_text()
│   ├── tts.py                   ← Stage 3: synthesize_speech()
│   └── pipeline.py              ← Orchestrator: process_conversation()
│
├── examples/
│   └── fastapi_sample_app.py   ← Runnable FastAPI server
│
├── tests/
│   ├── test_pipeline_mock.py   ← Offline unit tests (pytest)
│   └── run_benchmark.py        ← 20-phrase evaluation script
│
└── sample_audio/
    ├── README.md               ← Recording instructions
    └── benchmark_results.md   ← Auto-generated benchmark table
```

---

## Public API — 4 Contract Functions

```python
from src import transcribe_audio, translate_text, synthesize_speech, process_conversation
```

### `transcribe_audio(audio_bytes, language_hint, filename) → dict`

| Key | Type | Description |
|-----|------|-------------|
| `transcript` | `str` | Raw transcription text |
| `language` | `str` | Detected / used language |
| `duration_ms` | `int` | ASR wall-clock time |
| `model` | `str` | Model identifier |
| `error` | `str\|None` | Error message if failed |

### `translate_text(text, source_lang, target_lang, dialect_hint) → dict`

| Key | Type | Description |
|-----|------|-------------|
| `translated_text` | `str` | Translated output |
| `source_lang` | `str` | Source language code |
| `target_lang` | `str` | Target language code |
| `duration_ms` | `int` | Translation wall-clock time |
| `model` | `str` | LLM identifier |
| `error` | `str\|None` | Error if failed |

### `synthesize_speech(text, language, voice_name) → dict`

| Key | Type | Description |
|-----|------|-------------|
| `audio_bytes` | `bytes` | Raw MP3 data |
| `voice` | `str` | Voice identifier used |
| `language` | `str` | Language code |
| `duration_ms` | `int` | Synthesis time |
| `size_bytes` | `int` | MP3 size |
| `error` | `str\|None` | Error if failed |

### `process_conversation(audio_bytes, source_lang, target_lang, ...) → dict`

Chains all 3 stages. Full schema includes all of the above plus:

| Key | Type | Description |
|-----|------|-------------|
| `audio_base64` | `str` | Base64-encoded MP3 for JSON transport |
| `asr_ms` | `int` | ASR stage latency |
| `translation_ms` | `int` | Translation latency |
| `tts_ms` | `int` | TTS latency |
| `total_ms` | `int` | End-to-end latency |
| `success` | `bool` | True if all stages passed |
| `stages` | `dict` | Per-stage boolean flags |

---

## Benchmark Summary

> Run `python tests/run_benchmark.py` to populate `sample_audio/benchmark_results.md`.

**20 test phrases** covering all 6 dialect categories:

| Dialect | Phrases |
|---------|---------|
| Telangana Telugu | 4 |
| Coastal Andhra Telugu | 3 |
| Hyderabadi Dakhni Hindi | 4 |
| Hinglish | 3 |
| Tenglish (code-mix) | 3 |
| Indian English | 3 |

**Latency targets:**

| Stage | Budget | Implementation |
|-------|--------|---------------|
| ASR | < 600 ms | Groq Whisper-large-v3 (fastest hosted Whisper) |
| Translation | < 500 ms | Groq Llama-3.3-70B (200 tok/s+) |
| TTS | < 900 ms | Edge-TTS streaming (no GPU, free) |
| **Total** | **< 2 000 ms** | All 3 stages via cloud APIs |

---

## Model Rationale

| Requirement | Choice | Why |
|-------------|--------|-----|
| ASR | Groq Whisper-large-v3 | 50× faster than OpenAI API; best WER on Indian-accented speech |
| Translation | Groq Llama-3.3-70B-Versatile | Strong multilingual ability; supports Telugu, Hindi, English; dialect system-prompting works well |
| TTS | Microsoft Edge-TTS | Free, no API key, 15+ Indian neural voices, low latency streaming |

---

## Contributing

- All secrets go in `ml/.env` — never hardcode.
- Run `pytest tests/test_pipeline_mock.py -v` before every commit.
- New languages: add to `SUPPORTED_LANGUAGES`, `NEURAL_VOICE_MAP`, and `DIALECT_SYSTEM_PROMPTS` in `src/config.py`.
- New dialects: extend the system prompt for the target language and add phrases to the benchmark dataset.
