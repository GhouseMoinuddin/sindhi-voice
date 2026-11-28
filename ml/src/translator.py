"""
translator.py — Stage 2: Dialect-Aware Translation
====================================================
translate_text(text, source_lang, target_lang) -> dict

Uses a Groq-hosted LLM (Llama 3.3 70B) with carefully crafted dialect
system prompts to translate between Telugu, Hindi, and English while
preserving regional speech patterns:

  • Telangana Telugu  — retroflex sounds, Urdu loanwords, 'antu' endings
  • Coastal Andhra    — classical vocabulary, long vowels, formal honorifics
  • Hyderabadi Dakhni Hindi — Deccan register, 'ka' instead of 'kya', Telugu rhythm
  • Tenglish / Hinglish code-mix — natural mixed-language output

Design decisions
----------------
* Same Groq client used for ASR and translation → single API key, low latency.
* System prompt (from config.DIALECT_SYSTEM_PROMPTS) handles dialect context;
  user message carries the source text.
* temperature=0.3 balances translation naturalness vs. determinism.
* max_tokens=1024 is sufficient for conversational utterances.
"""

from __future__ import annotations

import time
from typing import Optional

from groq import Groq

from .config import (
    get_groq_api_key,
    TRANSLATION_MODEL,
    DIALECT_SYSTEM_PROMPTS,
    SUPPORTED_LANGUAGES,
)


def translate_text(
    text: str,
    source_lang: str,
    target_lang: str,
    dialect_hint: Optional[str] = None,
) -> dict:
    """
    Translate ``text`` from ``source_lang`` to ``target_lang`` with
    dialect and idiom awareness.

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
            f"Normalise dialectal/colloquial forms and return fluent {target_label}:\n\n"
            f"{text.strip()}"
        )
    else:
        user_msg = (
            f"Translate the following {source_label} text into {target_label}:\n\n"
            f"{text.strip()}"
        )

    if dialect_hint:
        user_msg += f"\n\n[Dialect context: {dialect_hint}]"

    # --- Call Groq -------------------------------------------------------
    client = Groq(api_key=get_groq_api_key())
    t0 = time.perf_counter()

    try:
        response = client.chat.completions.create(
            model=TRANSLATION_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_msg},
            ],
            temperature=0.3,
            max_tokens=1024,
            top_p=0.9,
        )
        duration_ms = int((time.perf_counter() - t0) * 1000)
        translated = response.choices[0].message.content.strip()

        return {
            "translated_text": translated,
            "source_lang": source_lang,
            "target_lang": target_lang,
            "duration_ms": duration_ms,
            "model": TRANSLATION_MODEL,
            "error": None,
        }

    except Exception as exc:  # noqa: BLE001
        duration_ms = int((time.perf_counter() - t0) * 1000)
        return {
            "translated_text": "",
            "source_lang": source_lang,
            "target_lang": target_lang,
            "duration_ms": duration_ms,
            "model": TRANSLATION_MODEL,
            "error": str(exc),
        }
