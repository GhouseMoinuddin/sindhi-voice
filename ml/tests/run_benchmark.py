"""
run_benchmark.py — Evaluation suite for the Sindhi Voice ML pipeline
======================================================================
Tests 20 phrases spanning Telugu (Telangana + Coastal Andhra), Dakhni Hindi,
Hinglish, and Tenglish code-mix.  For each phrase it calls translate_text()
and measures latency, then writes results to ml/sample_audio/benchmark_results.md.

Run:
    cd ml/
    pip install -r requirements.txt
    # Ensure GROQ_API_KEY is set in ml/.env
    python tests/run_benchmark.py

Requirements:
    - GROQ_API_KEY in ml/.env
    - Internet access (calls Groq API)

Output:
    - Console: live progress per phrase
    - ml/sample_audio/benchmark_results.md: full results table
"""

from __future__ import annotations

import sys
import os
import time
import statistics
from datetime import datetime
from pathlib import Path

# Ensure ml/ is on the path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src.translator import translate_text
from src.config import get_groq_api_key

# ---------------------------------------------------------------------------
# Benchmark dataset — 20 phrases
# ---------------------------------------------------------------------------
# Each entry: (source_text, source_lang, target_lang, dialect_hint, description)

BENCHMARK_PHRASES = [
    # --- Telugu (Telangana) → Hindi ---
    ("నమస్కారం, మీరు ఎలా ఉన్నారు?", "te", "hi", "Telangana Telugu",
     "Telangana greeting"),
    ("ఈరోజు meeting ఎప్పుడు ఉంది?", "te", "hi", "Telangana Tenglish",
     "Office Tenglish – meeting query"),
    ("deadline miss అయింది, boss చాలా కోపంగా ఉన్నాడు", "te", "hi", "Tenglish",
     "Tenglish – deadline miss"),
    ("ఖుషీగా ఉన్నావా? జరూర్ రా!", "te", "hi", "Telangana Telugu",
     "Telangana with Urdu loanwords"),
    ("సినిమాకి పోదాం, coffee తాగుదాం", "te", "en", "Telangana Tenglish",
     "Telangana casual invite"),

    # --- Telugu (Coastal Andhra) → Hindi ---
    ("మీరు ఎప్పుడు వస్తారు? తమరు చెప్పినట్లు చేస్తాం", "te", "hi",
     "Coastal Andhra Telugu", "Coastal Andhra formal register"),
    ("రేపటి కార్యక్రమం ఏమిటి?", "te", "en", "Coastal Andhra Telugu",
     "Coastal Andhra – event query"),
    ("మా ఊళ్ళో పండుగ ఉంది, అందరూ రండి", "te", "hi", "Coastal Andhra",
     "Festival invitation"),

    # --- Hyderabadi Dakhni Hindi → Telugu ---
    ("काय करते हो यार, झट से बताओ", "hi", "te", "Hyderabadi Dakhni",
     "Dakhni casual query"),
    ("का रे, तू आ रहा है क्या पार्टी में?", "hi", "en", "Hyderabadi Dakhni",
     "Dakhni party invite"),
    ("मेरा दोस्त बहुत अच्छा इंसान है, बड़ा दिल वाला", "hi", "te",
     "Dakhni Hindi", "Dakhni character description"),
    ("यहाँ का खाना बड़ा मजेदार है, बिरयानी खाई क्या?", "hi", "en",
     "Hyderabadi Dakhni", "Dakhni food reference"),

    # --- Hinglish → Telugu ---
    ("yaar meeting cancel ho gayi, next week karte hain", "hi", "te",
     "Hinglish", "Hinglish meeting cancellation"),
    ("bhai please project submit kardo, deadline kal hai", "hi", "en",
     "Hinglish", "Hinglish deadline urgency"),
    ("arre woh movie blockbuster hai, must watch!", "hi", "te",
     "Hinglish", "Hinglish movie review"),

    # --- English (Indian) → Telugu ---
    ("Please do the needful and revert at the earliest.", "en", "te",
     "Indian English", "Indian English corporate speak"),
    ("He is out of station this week.", "en", "hi",
     "Indian English", "Indian English idiom"),
    ("Let us prepone the meeting to 9 AM.", "en", "te",
     "Indian English", "Indian English prepone"),

    # --- Code-mix / multi-dialect edge cases ---
    ("Meeting lo cheppindi — deadline extend chesaru!", "te", "hi",
     "Tenglish", "Tenglish mixed script announcement"),
    ("Yaar, kal ka plan kya hai? Hyderabad mein hangout karte kya?",
     "hi", "te", "Hyderabadi Hinglish", "Hyderabad Hinglish hangout plan"),
]


# ---------------------------------------------------------------------------
# Runner
# ---------------------------------------------------------------------------

def run_benchmark() -> None:
    print("\n🎙️  Sindhi Voice — Translation Benchmark")
    print("=" * 60)

    # Verify API key before starting
    try:
        get_groq_api_key()
    except EnvironmentError as e:
        print(f"❌  {e}")
        sys.exit(1)

    results = []
    latencies = []

    for i, (text, src, tgt, dialect, description) in enumerate(BENCHMARK_PHRASES, 1):
        print(f"\n[{i:02d}/{len(BENCHMARK_PHRASES)}] {description}")
        print(f"  Lang: {src} → {tgt} | Dialect: {dialect}")
        print(f"  Input:  {text[:70]}{'...' if len(text) > 70 else ''}")

        result = translate_text(
            text=text,
            source_lang=src,
            target_lang=tgt,
            dialect_hint=dialect,
        )

        status = "✅" if not result["error"] else "❌"
        latency = result["duration_ms"]
        latencies.append(latency)

        output = result["translated_text"] or result["error"] or "(empty)"
        print(f"  Output: {output[:70]}{'...' if len(output) > 70 else ''}")
        print(f"  {status} {latency} ms")

        results.append({
            "id": i,
            "description": description,
            "dialect": dialect,
            "source_lang": src,
            "target_lang": tgt,
            "input": text,
            "output": result["translated_text"],
            "latency_ms": latency,
            "success": not bool(result["error"]),
            "error": result["error"],
        })

        # Polite rate-limit pause
        time.sleep(0.3)

    # --- Summary stats ---------------------------------------------------
    successful = [r for r in results if r["success"]]
    success_rate = len(successful) / len(results) * 100
    avg_lat = statistics.mean(latencies)
    p95_lat = sorted(latencies)[int(len(latencies) * 0.95)]
    max_lat = max(latencies)
    min_lat = min(latencies)

    print("\n" + "=" * 60)
    print(f"✅  Success rate : {success_rate:.0f}% ({len(successful)}/{len(results)})")
    print(f"⏱️  Avg latency  : {avg_lat:.0f} ms")
    print(f"⏱️  P95 latency  : {p95_lat:.0f} ms")
    print(f"⏱️  Min / Max    : {min_lat} ms / {max_lat} ms")

    # --- Write markdown results ------------------------------------------
    _write_markdown(results, success_rate, avg_lat, p95_lat, min_lat, max_lat)


def _write_markdown(results, success_rate, avg_lat, p95_lat, min_lat, max_lat):
    output_path = Path(__file__).resolve().parent.parent / "sample_audio" / "benchmark_results.md"
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    lines = [
        "# Sindhi Voice — Benchmark Results",
        "",
        f"> Generated: {timestamp}  ",
        f"> Model: `llama-3.3-70b-versatile` via Groq API  ",
        f"> Phrases tested: {len(results)}",
        "",
        "## Summary",
        "",
        f"| Metric | Value |",
        f"|--------|-------|",
        f"| Success Rate | {success_rate:.0f}% |",
        f"| Avg Latency | {avg_lat:.0f} ms |",
        f"| P95 Latency | {p95_lat:.0f} ms |",
        f"| Min Latency | {min_lat} ms |",
        f"| Max Latency | {max_lat} ms |",
        f"| Sub-2s Target | {'✅ Met' if p95_lat < 2000 else '⚠️ Exceeded'} |",
        "",
        "## Detailed Results",
        "",
        "| # | Description | Dialect | Langs | Input (truncated) | Output (truncated) | ms | Status |",
        "|---|-------------|---------|-------|-------------------|--------------------|----|--------|",
    ]

    for r in results:
        inp = r["input"][:40].replace("|", "\\|") + ("…" if len(r["input"]) > 40 else "")
        out = (r["output"] or r["error"] or "")[:40].replace("|", "\\|")
        out += "…" if len(r["output"] or "") > 40 else ""
        status = "✅" if r["success"] else "❌"
        lines.append(
            f"| {r['id']} | {r['description']} | {r['dialect']} "
            f"| {r['source_lang']}→{r['target_lang']} "
            f"| {inp} | {out} | {r['latency_ms']} | {status} |"
        )

    lines += [
        "",
        "## Dialect Coverage",
        "",
        "| Dialect | Phrases | Avg Latency |",
        "|---------|---------|-------------|",
    ]

    dialect_groups: dict[str, list] = {}
    for r in results:
        dialect_groups.setdefault(r["dialect"], []).append(r["latency_ms"])

    for dialect, lats in sorted(dialect_groups.items()):
        avg = statistics.mean(lats)
        lines.append(f"| {dialect} | {len(lats)} | {avg:.0f} ms |")

    lines += [
        "",
        "---",
        "*Re-run with `python tests/run_benchmark.py` from the `ml/` directory.*",
    ]

    output_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"\n📄  Results written to: {output_path}")


if __name__ == "__main__":
    run_benchmark()
