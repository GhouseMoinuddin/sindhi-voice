"""
translator.py — Stage 2: Dialect-Aware Translation
==================================================
translate_text(text, source_lang, target_lang) -> dict

Uses a Groq-hosted LLM (Llama 3.3 70B / GPT-OSS 120B) with carefully crafted dialect
system prompts to translate between Telugu, Hindi, and English while
preserving regional speech patterns and enforcing strict script purity:

  • Pure Script Rule: Telugu output must NEVER contain Devanagari characters or raw
    Hindi transliterated into Telugu script. Hindi output must be pure Devanagari.
  • Transliterated Loanwords: Common English words (meeting, deadline, screen, etc.)
    are transliterated into target script for smooth edge-tts pronunciation.
  • Idiom Normalization: Indian idioms like 'out of station' are translated conceptually
    ('शहर से बाहर हैं' / 'ఊ�ో లేరు', never literal 'station').
  • Authentic Regional Registers: Real Hyderabadi Dakhni and Telangana/Andhra Telugu.

Design decisions
----------------
* Same Groq client used for ASR and translation → single API key, low latency.
* System prompt (from config.DIALECT_SYSTEM_PROMPTS) handles dialect context.
* Critical script purity instructions are reinforced in both system and user prompts.
* Post-processing cleans unwanted markdown or quotation wrappers.
"""

from __future__ import annotations

import re
import time
from typing import Optional

from groq import Groq

from .config import (
    get_groq_api_key,
    TRANSLATION_MODEL,
    DIALECT_SYSTEM_PROMPTS,
    SUPPORTED_LANGUAGES,
)
from .logging_config import get_logger, log_model_call, get_current_request_id

logger = get_logger("TRANSLATION")


def _clean_translated_output(text: str) -> str:
    """Strip unnecessary markdown wrappers, surrounding quotes, and prefixes."""
    t = text.strip()
    # Strip markdown code fence if returned
    if t.startswith("```") and t.endswith("```"):
        lines = t.splitlines()
        if len(lines) >= 2:
            t = "\n".join(lines[1:-1]).strip()
        else:
            t = t.strip("`").strip()

    # Strip surrounding quotes
    if (t.startswith('"') and t.endswith('"')) or (t.startswith("'") and t.endswith("'")):
        t = t[1:-1].strip()

    # Strip conversational prefixes
    for prefix in ("translation:", "translated text:", "output:"):
        if t.lower().startswith(prefix):
            t = t[len(prefix):].strip()
            break

    # Strip surrounding asterisks (bold/italic)
    if (t.startswith("**") and t.endswith("**")) or (t.startswith("*") and t.endswith("*")):
        t = t.strip("*").strip()

    return t


def translate_text(
    text: str,
    source_lang: str,
    target_lang: str,
    dialect_hint: Optional[str] = None,
    speaking_style: str = "neutral",
    regional_slang: bool = True,
) -> dict:
    """
    Translate ``text`` from ``source_lang`` to ``target_lang`` with
    dialect and idiom awareness and strict script purity.

    Parameters
    ----------
    text : str
        Source text (may be code-mixed / dialect-heavy).
    source_lang : str
        ISO 639-1 code of the source language ('te', 'hi', 'en').
    target_lang : str
        ISO 639-1 code of the target language ('te', 'hi', 'en').
    dialect_hint : str | None
        Optional free-text hint about the dialect or regional variety
        (e.g., 'Telangana', 'Dakhni', 'Hinglish'). Appended to the
        user message so the model can weight its output accordingly.

    Returns
    -------
    dict with keys:
        translated_text  (str)   — translated output
        source_lang      (str)   — as provided
        target_lang      (str)   — as provided
        duration_ms      (int)   — wall-clock time in milliseconds
        model            (str)   — model identifier used
        error            (str | None)

    Raises
    ------
    ValueError — if text is empty or languages are unsupported.
    EnvironmentError — if GROQ_API_KEY is not set.
    """
    request_id = get_current_request_id()

    # --- Validation ------------------------------------------------------
    if not text or not text.strip():
        raise ValueError("text must not be empty.")

    for code, label in [("source_lang", source_lang), ("target_lang", target_lang)]:
        if label not in SUPPORTED_LANGUAGES:
            raise ValueError(
                f"{code}='{label}' is not supported. "
                f"Choose from: {list(SUPPORTED_LANGUAGES.keys())}"
            )

    # Same-language pass-through (normalise only)
    is_passthrough = source_lang == target_lang

    # --- Build messages --------------------------------------------------
    system_prompt = DIALECT_SYSTEM_PROMPTS.get(target_lang, DIALECT_SYSTEM_PROMPTS["en"])

    source_label = SUPPORTED_LANGUAGES.get(source_lang, source_lang)
    target_label = SUPPORTED_LANGUAGES.get(target_lang, target_lang)

    if is_passthrough:
        user_msg = (
            f"The following text is in {source_label}. "
            f"Normalise dialectal/colloquial forms and return fluent, spoken {target_label}:\n\n"
            f"{text.strip()}"
        )
    else:
        user_msg = (
            f"Translate the following {source_label} text into {target_label}:\n\n"
            f"{text.strip()}"
        )

    if dialect_hint:
        user_msg += f"\n\n[Dialect context: {dialect_hint}]"

    normalized_style = (speaking_style or "neutral").strip().lower()
    if normalized_style not in {"casual", "neutral", "formal"}:
        normalized_style = "neutral"

    user_msg += (
        "\n\n[Regional identity context]\n"
        f"- Source dialect: {dialect_hint or 'unspecified'}\n"
        f"- Speaking style: {normalized_style}\n"
        f"- Regional expressions: {'enabled' if regional_slang else 'disabled'}\n"
        "Rules:\n"
        "- Understand regional expressions and colloquialisms in the source and preserve the original meaning.\n"
        "- Produce a natural, conversational translation in the target language.\n"
        "- Do NOT invent slang or regional expressions that are not present in the source.\n"
        "- Preserve names, numbers, and factual details exactly.\n"
        "- Handle code-switching (mixed languages) where possible without dropping meaning."
    )

    # Specific script reinforcement for target languages
    if target_lang == "te":
        user_msg += (
            "\n\n[CRITICAL SCRIPT & TRANSLATION REQUIREMENTS]:\n"
            "- Output MUST be 100% in pure Telugu script. NEVER output Devanagari characters (like दिल, बताओ).\n"
            "- Casual Vocative Mapping: In Hyderabadi Dakhni, 'मियां' / 'miya' is just a casual everyday address word ('bro' / 'bhayya').\n"
            "  Do NOT treat 'मियां' as formal, religious, or respectful, and do NOT leave/transliterate it as 'మియా'!\n"
            "  Simply translate 'मियां' / 'miya' naturally as 'భయ్యా' or 'అన్నా' (e.g., 'अरे मियां' -> 'అరే భయ్యా' or 'అరే అన్నా').\n"
            "- Do NOT transliterate raw Hindi into Telugu script (e.g., do not output బతావ్, use త్వరగా చెప్పు; do not output దిల్ వాలా, use మంచి మనసు ఉన్నవాడు).\n"
            "- Transliterate common English loanwords into Telugu script (e.g. meeting -> మీటింగ్, deadline -> డెడ్‌లైన్, screen -> స్క్రీన్).\n"
            "- COMPLETE TRANSLATION (NO TRUNCATION): Translate the entire spoken utterance across ALL sentences and clauses completely. "
            "Never stop after one short sentence, omit subordinate clauses, or truncate long inputs.\n"
            "- Output ONLY the final translated Telugu text."
        )
    elif target_lang == "hi":
        user_msg += (
            "\n\n[CRITICAL SCRIPT & TRANSLATION REQUIREMENTS]:\n"
            "- Output MUST be in pure Devanagari script.\n"
            "- Casual Vocative Mapping: Translate Telugu 'భయ్యా', 'అన్నా', and friendly/informal particle 'రా' "
            "naturally as 'भाई' or 'यार' (e.g., 'పోదాం రా' -> 'चलो यार', 'అన్నా' -> 'भाई').\n"
            "- Accurately translate idioms (e.g., 'out of station' -> 'वह इस हफ़्ते शहर से बाहर हैं' or 'शहर से बाहर हैं', NEVER 'स्टेशन से बाहर').\n"
            "- Transliterate common English loanwords into Devanagari (e.g. meeting -> मीटिंग, deadline -> डेडलाइन).\n"
            "- COMPLETE TRANSLATION (NO TRUNCATION): Translate the entire spoken utterance across ALL sentences and clauses completely. "
            "Never stop after one short sentence, omit subordinate clauses, or truncate long inputs.\n"
            "- Output ONLY the final translated Hindi text."
        )
    elif target_lang == "en":
        user_msg += (
            "\n\n[CRITICAL REQUIREMENTS]:\n"
            "- Output natural, idiomatic English capturing the exact meaning and tone of the original speaker.\n"
            "- COMPLETE TRANSLATION (NO TRUNCATION): Translate the entire spoken utterance across ALL sentences and clauses completely without truncation.\n"
            "- Output ONLY the final translated English text."
        )

    # --- Call Groq -------------------------------------------------------
    client = Groq(api_key=get_groq_api_key())
    t0 = time.perf_counter()

    logger.debug(
        "Translation request | model=%s source=%s target=%s dialect=%s text_len=%d req_id=%s",
        TRANSLATION_MODEL,
        source_lang,
        target_lang,
        dialect_hint or "none",
        len(text),
        request_id,
    )

    try:
        response = client.chat.completions.create(
            model=TRANSLATION_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_msg},
            ],
            temperature=0.2,
            max_tokens=2048,
            top_p=0.9,
        )
        duration_ms = int((time.perf_counter() - t0) * 1000)
        msg = response.choices[0].message
        raw_translated = (getattr(msg, "content", None) or "").strip()
        cleaned = _clean_translated_output(raw_translated)

        log_model_call(logger, TRANSLATION_MODEL, "translate", duration_ms, request_id, success=True)

        logger.info(
            "Translation completed | translated_len=%d duration=%dms req_id=%s",
            len(cleaned),
            duration_ms,
            request_id,
        )

        return {
            "translated_text": cleaned,
            "source_lang": source_lang,
            "target_lang": target_lang,
            "duration_ms": duration_ms,
            "model": TRANSLATION_MODEL,
            "error": None,
        }

    except Exception as exc:  # noqa: BLE001
        duration_ms = int((time.perf_counter() - t0) * 1000)
        error_msg = str(exc)

        log_model_call(logger, TRANSLATION_MODEL, "translate", duration_ms, request_id, success=False, error=error_msg)

        logger.error("Translation failed | error=%s duration=%dms req_id=%s", error_msg, duration_ms, request_id)

        return {
            "translated_text": "",
            "source_lang": source_lang,
            "target_lang": target_lang,
            "duration_ms": duration_ms,
            "model": TRANSLATION_MODEL,
            "error": error_msg,
        }