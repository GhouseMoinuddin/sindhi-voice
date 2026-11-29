# Sindhi Voice development setup

## Run without a Groq API key (mock mode)

Mock mode is the default when `GROQ_API_KEY` is absent. It accepts and validates recorded audio through the same FastAPI endpoint as production, but it never calls Groq, produces no real transcription or translation, and returns responses explicitly marked as simulated.

```bash
cd backend
source .venv/bin/activate
pip install -r requirements.txt
SINDHI_VOICE_MODE=mock uvicorn app.main:app --reload --port 8000
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the workspace from the landing page. The workspace and `GET /api/v1/voice/capabilities` both identify mock mode. `POST /api/v1/voice/translate` returns the regular response shape with `mode: "mock"`, `simulated: true`, empty audio, and text that explicitly states no transcription or translation was performed.

## Enable the real ML pipeline later

Do not commit a key. Create `ml/.env` locally from `ml/.env.example`, then add your own key:

```env
GROQ_API_KEY=your_key_here
```

Start the backend in real mode:

```bash
cd backend
SINDHI_VOICE_MODE=real uvicorn app.main:app --reload --port 8000
```

`SINDHI_VOICE_MODE=auto` is also supported. It uses real mode only when a key is available; otherwise it safely falls back to mock mode. A valid key and external provider access are required before claiming that real voice translation works.

## Tests

Run the backend adapter tests without a key:

```bash
cd backend
.venv/bin/python -m unittest discover -s tests -v
```

Run the contributor's existing ML mock tests (they patch external providers and do not need a real key):

```bash
cd ml
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest tests/test_pipeline_mock.py -v
```
