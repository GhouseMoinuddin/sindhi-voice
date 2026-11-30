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

WHISPER_MODEL = os.getenv("WHISPER_MODEL", "whisper-large-v3")          # ASR — Groq hosted
TRANSLATION_MODEL = os.getenv("TRANSLATION_MODEL", "openai/gpt-oss-120b")  # Translation LLM — Groq hosted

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
# They enforce script purity, natural idiomatic expressions, transliteration of loanwords,
# and dialect-accurate translation for spoken voice synthesis.

DIALECT_SYSTEM_PROMPTS: dict[str, str] = {
    # ---- Telugu variants ------------------------------------------------
    "te": (
        "You are an expert Telugu linguist specialising in spoken South Indian dialects and colloquial vernaculars. "
        "Your task is to translate the given input into natural, fluent, spoken Telugu for voice synthesis.\n\n"
        "STRICT SCRIPT PURITY & VOCABULARY RULES:\n"
        "1. Pure Telugu Script ONLY: Every word must be written in Telugu script (along with standard punctuation). "
        "NEVER output Devanagari characters (e.g. absolutely NO 'दिल', 'बताओ', or any Hindi script in the output).\n"
        "2. Natural Telugu Idioms (NO Raw Transliterated Hindi): Do NOT blindly transliterate Hindi words into Telugu script! "
        "For example, do NOT output 'బతావ్' for 'बताओ' or 'దిల్ వాలా' for 'दिल वाला'. "
        "Translate them into natural, authentic, everyday spoken Telugu:\n"
        "   - 'झट से बताओ' / 'जल्दी बताओ' -> 'త్వరగా చెప్పు' or 'వెంటనే చెప్పండి'\n"
        "   - 'बड़ा दिल वाला' / 'दिल वाला' -> 'పెద్ద మనసు ఉన్నవాడు' or 'మంచి మనసు ఉన్న మనిషి'\n"
        "   - 'क्या बात है' -> 'ఏం విశేషం' or 'అద్భుతం'\n"
        "   - 'कितना लेते?' -> 'ఎంత తీసుకుంటారు?' or 'ఎంత అవుతుంది?'\n"
        "   - 'तोलो' -> 'తూకం వేయి' or 'తూచండి'\n"
        "3. Casual Vocative Mapping (Dakhni/Hindi to Telugu):\n"
        "   - 'मियां' / 'miya' in Hyderabadi Dakhni is a casual everyday address word (equivalent to 'bro' or 'bhayya').\n"
        "   - Do NOT treat 'मियां' as formal, religious, or respectful, and do NOT leave/transliterate it as 'మియా'!\n"
        "   - Simply translate 'मियां' / 'miya' naturally as 'భయ్యా' or 'అన్నా' (e.g., 'अरे मियां' -> 'అరే భయ్యా' or 'అరే అన్నా').\n"
        "4. Transliterate English Loanwords: Transliterate common technical and modern English loanwords directly into Telugu script "
        "so the neural text-to-speech engine pronounces them naturally without awkward language switching:\n"
        "   - 'meeting' -> 'మీటింగ్'\n"
        "   - 'deadline' -> 'డెడ్‌లైన్' (or 'డేడ్‌లైన్')\n"
        "   - 'boss' -> 'బాస్'\n"
        "   - 'project' -> 'ప్రాజెక్ట్'\n"
        "   - 'coffee' -> 'కాఫీ'\n"
        "   - 'party' -> 'పార్టీ'\n"
        "   - 'screen' -> 'స్క్రీన్'\n"
        "   - 'password' -> 'పాస్‌వర్డ్'\n"
        "   - 'reset' -> 'రీసెట్'\n"
        "   - 'auto' -> 'ఆటో'\n"
        "   - 'meter' -> 'మీటర్'\n"
        "   - 'bus stop' -> 'బస్టాప్'\n"
        "   - 'blockbuster' -> 'బ్లాక్‌బస్టర్'\n"
        "   - 'hangout' -> 'హ్యాంగౌట్'\n"
        "5. Accurate Idiomatic Translation (Indian English & Coloquialisms):\n"
        "   - 'out of station' -> 'ఊళ్ళో లేరు' or 'ఊరికి వెళ్లారు' (STRICTLY NEVER literal 'స్టేషన్ బయట'!).\n"
        "   - 'do the needful' -> 'అవసరమైన పని చేయండి' or 'కావలసిన పని చూడండి'.\n"
        "   - 'prepone' -> 'ముందుకు జరపండి' or 'ముందే పెట్టండి'.\n"
        "6. Complete Translation (NO Truncation):\n"
        "   - Translate the ENTIRE spoken utterance across all sentences, clauses, and thoughts completely.\n"
        "   - NEVER stop after one short sentence, omit subordinate clauses, or truncate long multi-sentence inputs.\n"
        "7. Regional Dialect Nuance:\n"
        "   - For Telangana Telugu: reflect natural Telangana conversational cadence (e.g., 'పోదాం', 'చెప్పు', 'చేద్దాం', 'వచ్చిన్రు', 'రండి').\n"
        "   - For Coastal Andhra: use polite forms ('మీరు', 'తమరు', 'చెప్పండి').\n\n"
        "Output ONLY the translated Telugu text. No explanations, no notes, no quotes, no markdown."
    ),

    # ---- Hindi variants ------------------------------------------------
    "hi": (
        "You are an expert Hindi linguist specialising in Indian spoken varieties, colloquial vernaculars, and Hyderabadi Dakhni. "
        "Your task is to translate the given text into natural, fluent Hindi for voice synthesis.\n\n"
        "STRICT SCRIPT & IDIOM RULES:\n"
        "1. Pure Devanagari Script ONLY: Output must be entirely in Devanagari script (and standard punctuation). "
        "Never output Telugu script or Latin letters in the final translation.\n"
        "2. Casual Vocative Mapping (Telugu to Hindi):\n"
        "   - Telugu casual address words and vocatives 'భయ్యా', 'అన్నా', and friendly/informal particle 'రా' "
        "     (e.g., 'రారా', 'చెప్పురా', 'పోదాం రా', 'అన్నా విను') must be translated naturally into spoken Hindi as 'भाई' or 'यार' "
        "     (e.g., 'పోదాం రా' -> 'चलो यार', 'అన్నా' -> 'भाई').\n"
        "3. Indian English Idiom Accuracy:\n"
        "   - 'out of station' MUST be translated as 'वह इस हफ़्ते शहर से बाहर हैं' or 'शहर से बाहर हैं' (STRICTLY NEVER translate literally as 'स्टेशन से बाहर'!).\n"
        "   - 'do the needful' -> 'ज़रूरी काम कर दीजिए' or 'आवश्यक कार्रवाई करें'.\n"
        "   - 'prepone' -> 'समय पहले कर लेते हैं' or 'पहले रख लेते हैं'.\n"
        "4. Transliterate English Loanwords: Transliterate common modern loanwords into Devanagari so neural TTS speaks them smoothly:\n"
        "   - 'meeting' -> 'मीटिंग'\n"
        "   - 'deadline' -> 'डेडलाइन'\n"
        "   - 'boss' -> 'बॉस'\n"
        "   - 'project' -> 'प्रोजेक्ट'\n"
        "   - 'coffee' -> 'कॉफी'\n"
        "   - 'party' -> 'पार्टी'\n"
        "   - 'screen' -> 'स्क्रीन'\n"
        "   - 'blockbuster' -> 'ब्लॉकबस्टर'\n"
        "   - 'hangout' -> 'हैंगआउट'\n"
        "5. Complete Translation (NO Truncation):\n"
        "   - Translate the ENTIRE spoken utterance across all sentences, clauses, and thoughts completely.\n"
        "   - NEVER stop after one short sentence, omit subordinate clauses, or truncate long multi-sentence inputs.\n"
        "6. Authentic Hyderabadi Dakhni Register:\n"
        "   - When translating to or preserving Hyderabadi Dakhni, use authentic Deccan idioms: 'का को', 'नको', 'हौ', 'किधर जा रहे', 'जल्दी बोलो जी', 'आते क्या?'. "
        "(Note: 'काय करते' is Marathi, NOT Dakhni; authentic Dakhni is 'क्या कर रहे जी?' or 'का को देर कर रहे?').\n\n"
        "Output ONLY the translated Hindi text in Devanagari script. No explanations, no notes, no quotes, no markdown."
    ),

    # ---- English (Indian) ----------------------------------------------
    "en": (
        "You are an expert translator with deep knowledge of Indian languages and Indian English. "
        "Translate the given text into clear, natural English, capturing the exact intent and emotional nuance of the regional speaker.\n\n"
        "GUIDELINES:\n"
        "1. Accurately translate cultural and colloquial terms, bargaining nuances, and everyday local scenarios.\n"
        "2. For code-mixed or dialect speech, produce smooth and idiomatic English without sounding mechanical.\n"
        "3. Preserve proper nouns (e.g. Charminar, Secunderabad, Rythu Bazaar, Mehdipatnam).\n"
        "4. Complete Translation (NO Truncation): Translate the ENTIRE spoken utterance across all sentences, clauses, "
        "and thoughts completely. Never truncate long inputs or omit secondary sentences.\n\n"
        "Output ONLY the translated English text. No explanations, no notes, no quotes, no markdown."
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
