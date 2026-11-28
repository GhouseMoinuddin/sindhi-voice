"""
config.py — Centralised environment validation, constants, and dialect maps.

All secrets are loaded from ml/.env (copy ml/.env.example → ml/.env and fill in GROQ_API_KEY).
Nothing here is ever hardcoded.
"""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

# ---------------------------------------------------------------------------
# Environment bootstrap
# ---------------------------------------------------------------------------

_ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(_ENV_FILE, override=False)  # already-set env vars take priority


def get_groq_api_key() -> str:
    """Return the Groq API key or raise a clear error."""
    key = os.getenv("GROQ_API_KEY", "").strip()
    if not key:
        raise EnvironmentError(
            "GROQ_API_KEY is not set. "
            "Copy ml/.env.example → ml/.env and add your key."
        )
    return key


# ---------------------------------------------------------------------------
# Supported languages
# ---------------------------------------------------------------------------

SUPPORTED_LANGUAGES: dict[str, str] = {
    "te": "Telugu",
    "hi": "Hindi",
    "en": "English",
}

# ---------------------------------------------------------------------------
# Groq model identifiers
# ---------------------------------------------------------------------------

WHISPER_MODEL = "whisper-large-v3"          # ASR — Groq hosted
TRANSLATION_MODEL = "llama-3.3-70b-versatile"  # Translation LLM — Groq hosted

# ---------------------------------------------------------------------------
# Azure / Edge-TTS neural voice map
# (edge-tts uses Microsoft Azure Cognitive Services voices under the hood)
# ---------------------------------------------------------------------------

# lang_code → edge-tts voice name
NEURAL_VOICE_MAP: dict[str, str] = {
    "te": "te-IN-MohanNeural",       # Telugu (India) — male, natural cadence
    "hi": "hi-IN-SwaraNeural",       # Hindi (India) — female, clear diction
    "en": "en-IN-NeerjaNeural",      # English (India) — female, Indian accent
}

# Fallback for unknown / unsupported target language
DEFAULT_VOICE = "en-IN-NeerjaNeural"

# ---------------------------------------------------------------------------
# Dialect-aware system prompts for the translation LLM
# ---------------------------------------------------------------------------

# These prompts are injected as the "system" message in the Groq chat call.
# They prime the model to handle regional speech patterns before translating.

DIALECT_SYSTEM_PROMPTS: dict[str, str] = {
    # ---- Telugu variants ------------------------------------------------
    "te": (
        "You are an expert Telugu linguist specialising in spoken South Indian dialects. "
        "Your task is to translate the given text into natural, fluent Telugu. "
        "Understand the following dialectal contexts and adapt output accordingly:\n\n"
        "• **Telangana Telugu** – characterised by retroflex consonants, the use of 'antu' "
        "  instead of 'ani', and loanwords from Urdu/Hindi (e.g., ఖుషీ, జరూర్).\n"
        "• **Coastal Andhra Telugu** – uses classical vocabulary, long vowels, and formal "
        "  honorifics (e.g., మీరు, తమరు).\n"
        "• **Code-mixed Tenglish** – freely mixes English words with Telugu grammar "
        "  (e.g., 'meeting కి రా', 'deadline miss అయింది').\n\n"
        "Preserve the speaker's dialect cues in the translation. "
        "If the source is already Telugu or Tenglish, normalise and return fluent Telugu. "
        "Output ONLY the translated text — no explanations, no markdown."
    ),

    # ---- Hindi variants ------------------------------------------------
    "hi": (
        "You are an expert Hindi linguist specialising in spoken South Indian Hindi varieties. "
        "Your task is to translate the given text into natural, fluent Hindi. "
        "Understand the following dialectal contexts:\n\n"
        "• **Hyderabadi Dakhni Hindi** – a Deccan register that blends Urdu-Dakhni words "
        "  (e.g., काय करते हो, का रे, झट से) with the Telugu sentence rhythm. "
        "  Dakhni uses 'ka' instead of 'kya', drops post-positions often, and borrows "
        "  Persian/Arabic loanwords through Urdu.\n"
        "• **Standard Hinglish** – code-mixed Hindi-English common in metros "
        "  (e.g., 'yaar meeting cancel ho gayi').\n\n"
        "Preserve dialect flavour where it aids comprehension. "
        "If the source is already Hindi/Dakhni, normalise and return fluent Hindi. "
        "Output ONLY the translated text — no explanations, no markdown."
    ),

    # ---- English (Indian) ----------------------------------------------
    "en": (
        "You are an expert translator with deep knowledge of Indian English. "
        "Translate the given text into clear, natural Indian English. "
        "Preserve culturally relevant terms (e.g., keep 'roti', 'chai', 'jugaad' as-is "
        "with inline context if needed). "
        "If the source contains Hinglish or Tenglish, render into fluent Indian English. "
        "Output ONLY the translated text — no explanations, no markdown."
    ),
}

# ---------------------------------------------------------------------------
# Whisper language-hint map (passed as `language` to the transcription API)
# ---------------------------------------------------------------------------

WHISPER_LANGUAGE_HINTS: dict[str, str] = {
    "te": "te",   # Telugu
    "hi": "hi",   # Hindi
    "en": "en",   # English
    # For code-mixed audio, leaving the hint as None lets Whisper auto-detect.
}

# ---------------------------------------------------------------------------
# Pipeline tuning
# ---------------------------------------------------------------------------

# Hard ceiling on how long (seconds) the pipeline will wait for each stage.
# Exceeding this triggers a timeout error returned in the pipeline response.
STAGE_TIMEOUT_SECONDS = 20

# Maximum audio file size accepted (bytes) — 25 MB Groq limit
MAX_AUDIO_BYTES = 25 * 1024 * 1024
