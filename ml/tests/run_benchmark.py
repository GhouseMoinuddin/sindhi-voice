"""
run_benchmark.py — End-to-End Voice-to-Voice Evaluation Suite for Sindhi Voice
================================================================================
Executes the full pipeline: Audio Input -> Whisper ASR -> Translation -> Edge-TTS Audio Output.

Workflow for each benchmark scenario:
  1. Checks for real microphone audio in ml/sample_audio/real_mic/ (supports .wav, .mp3, .webm, .m4a).
  2. If no real mic recording exists, synthesizes native Indian neural speech for the phrase using
     synthesize_speech() and saves it to ml/sample_audio/inputs/{stem}.mp3.
  3. Feeds raw audio bytes into process_conversation() to run Whisper-large-v3 ASR,
     dialect-aware translation, and Edge-TTS synthesis.
  4. Saves the resulting translated audio to ml/sample_audio/outputs/{stem}_translated_{target_lang}.mp3.
  5. Logs per-stage latency (ASR ms, Translation ms, TTS ms, Total ms), ASR transcript, and
     final translated text into ml/sample_audio/benchmark_results.md.

Run:
    cd ml/
    python tests/run_benchmark.py
"""

from __future__ import annotations

import sys
import os
import time
import statistics
from datetime import datetime
from pathlib import Path
from typing import Optional

# Ensure ml/ is on the path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src.pipeline import process_conversation
from src.tts import synthesize_speech
from src.config import get_groq_api_key, WHISPER_MODEL, TRANSLATION_MODEL, NEURAL_VOICE_MAP

# ---------------------------------------------------------------------------
# Directories
# ---------------------------------------------------------------------------
SAMPLE_AUDIO_DIR = Path(__file__).resolve().parent.parent / "sample_audio"
INPUTS_DIR = SAMPLE_AUDIO_DIR / "inputs"
OUTPUTS_DIR = SAMPLE_AUDIO_DIR / "outputs"
REAL_MIC_DIR = SAMPLE_AUDIO_DIR / "real_mic"

# ---------------------------------------------------------------------------
# Benchmark dataset — 20 authentic regional & everyday scenarios
# ---------------------------------------------------------------------------
# Each tuple: (source_text, source_lang, target_lang, dialect_hint, description, slug)

BENCHMARK_SCENARIOS = [
    # --- 1-4: Auto-rickshaw fare bargaining & Rythu Bazaar weights ---
    (
        "అన్నా సికింద్రాబాద్ స్టేషన్ కి ఎంత తీసుకుంటావ్? మీటర్ మీద రావా?",
        "te", "hi", "Telangana Telugu",
        "Auto fare bargaining – Secunderabad station",
        "auto_fare_bargaining_te",
    ),
    (
        "भैया चारमीनार को कितना लेते? पचास रुपये बोलो, आते क्या?",
        "hi", "te", "Hyderabadi Dakhni",
        "Auto fare bargaining – Charminar (Dakhni)",
        "auto_fare_bargaining_dakhni",
    ),
    (
        "రైతు బజార్ లో టమాటాలు కిలో ఎంత? రెండు కిలోలు తూకం వేయి అన్నా.",
        "te", "hi", "Telangana Telugu",
        "Rythu Bazaar vegetable weights & price",
        "rythu_bazaar_weights_te",
    ),
    (
        "बाज़ार में प्याज़ का क्या भाव है? एक किलो अच्छा देख के तोलो।",
        "hi", "te", "Hyderabadi Dakhni",
        "Rythu Bazaar vegetable price inquiry (Dakhni)",
        "rythu_bazaar_onion_dakhni",
    ),

    # --- 5-8: Bus stop directions & Phone screen help ---
    (
        "ఈ బస్సు మెహదీపట్నం వైపు పోతుందా? ఏ బస్టాప్ లో దిగాలి?",
        "te", "en", "Telangana Telugu",
        "Bus stop & route directions",
        "bus_stop_directions_te",
    ),
    (
        "भाई, अफ़ज़लगंज जाने वाली बस कौन से स्टॉप पे ठहरती?",
        "hi", "te", "Hyderabadi Dakhni",
        "Bus stop inquiry – Afzalgunj (Dakhni)",
        "bus_stop_query_dakhni",
    ),
    (
        "ఫోన్ స్క్రీన్ ఆన్ కావడం లేదు, కొంచెం చూసి సెట్ చేసి పెడతారా?",
        "te", "en", "Telangana Tenglish",
        "Phone screen technical help",
        "phone_screen_help_te",
    ),
    (
        "अरे भाई, मोबाइल का स्क्रीन लॉक हो गया, पासवर्ड रीसेट कैसे करना?",
        "hi", "te", "Hyderabadi Dakhni",
        "Phone screen & password reset help (Dakhni)",
        "phone_screen_lock_dakhni",
    ),

    # --- 9-10: Telangana Telugu casual social interactions ---
    (
        "ఖుషీగా ఉన్నావా? జరూర్ దావత్ కి రా!",
        "te", "hi", "Telangana Telugu",
        "Telangana social invite with Urdu loanwords",
        "telangana_dawat_invite",
    ),
    (
        "సినిమాకి పోదాం, కాఫీ తాగుదాం రా.",
        "te", "en", "Telangana Tenglish",
        "Casual movie and coffee invite",
        "cinema_coffee_invite",
    ),

    # --- 11-13: Coastal Andhra Telugu formal & cultural register ---
    (
        "మీరు ఎప్పుడు వస్తారు? తమరు చెప్పినట్లు చేస్తాం.",
        "te", "hi", "Coastal Andhra Telugu",
        "Coastal Andhra formal register & honorifics",
        "coastal_andhra_formal",
    ),
    (
        "రేపటి కార్యక్రమం వివరాలు ఏమిటి? సభ ఎప్పుడు ప్రారంభం అవుతుంది?",
        "te", "en", "Coastal Andhra Telugu",
        "Coastal Andhra event schedule query",
        "coastal_andhra_event",
    ),
    (
        "మా ఊళ్ళో సంక్రాంతి పండుగ ఉంది, కుటుంబంతో సహా అందరూ రండి.",
        "te", "hi", "Coastal Andhra Telugu",
        "Sankranti festival invitation",
        "coastal_andhra_festival",
    ),

    # --- 14-15: Authentic Hyderabadi Dakhni idioms & culture ---
    (
        "मेरा दोस्त बहुत अच्छा इंसान है, बड़ा दिल वाला है, सबकी मदद करता।",
        "hi", "te", "Hyderabadi Dakhni",
        "Dakhni character description & heart idiom",
        "dakhni_heart_idiom",
    ),
    (
        "यहाँ का खाना बड़ा ज़बरदस्त है, ईरानी चाय और उस्मानिया बिस्कुट खाए क्या?",
        "hi", "en", "Hyderabadi Dakhni",
        "Irani chai and Osmania biscuit cultural reference",
        "dakhni_irani_chai",
    ),

    # --- 16-18: Hinglish code-mixing scenarios ---
    (
        "yaar meeting cancel ho gayi, next week pakka karte hain",
        "hi", "te", "Hinglish",
        "Hinglish office meeting cancellation",
        "hinglish_meeting_cancel",
    ),
    (
        "bhai please project submit kardo, deadline kal subah hai",
        "hi", "en", "Hinglish",
        "Hinglish project submission deadline",
        "hinglish_project_deadline",
    ),
    (
        "arre woh movie ekdum blockbuster hai, must watch film hai!",
        "hi", "te", "Hinglish",
        "Hinglish movie review and praise",
        "hinglish_blockbuster",
    ),

    # --- 19-20: Indian English idioms ---
    (
        "Please do the needful and revert at the earliest.",
        "en", "te", "Indian English",
        "Indian English corporate idiom – do the needful",
        "indian_english_needful",
    ),
    (
        "He is out of station this week.",
        "en", "hi", "Indian English",
        "Indian English idiom – out of station",
        "indian_english_out_of_station",
    ),
]


def _find_real_mic_file(prefix_or_slug: str) -> Optional[Path]:
    """Check if a matching real mic audio file exists in REAL_MIC_DIR."""
    if not REAL_MIC_DIR.exists():
        return None
    valid_exts = {".wav", ".mp3", ".webm", ".m4a", ".ogg"}
    for f in REAL_MIC_DIR.iterdir():
        if f.is_file() and f.suffix.lower() in valid_exts:
            if prefix_or_slug.lower() in f.stem.lower():
                return f
    return None


def run_benchmark() -> None:
    print("\n" + "=" * 70)
    print("🎙️   SINDHI VOICE — FULL VOICE-TO-VOICE BENCHMARK")
    print("    Pipeline: Audio -> Whisper-large-v3 ASR -> Translation -> Edge-TTS")
    print("=" * 70)

    # 1. Verify Groq API Key
    try:
        get_groq_api_key()
    except EnvironmentError as e:
        print(f"\n❌  Configuration Error: {e}")
        sys.exit(1)

    # 2. Ensure directories exist
    INPUTS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)
    REAL_MIC_DIR.mkdir(parents=True, exist_ok=True)

    print(f"\n📂 Directories ready:")
    print(f"   Inputs:    {INPUTS_DIR}")
    print(f"   Outputs:   {OUTPUTS_DIR}")
    print(f"   Real Mic:  {REAL_MIC_DIR}")
    print(f"\nEvaluating {len(BENCHMARK_SCENARIOS)} scenarios...\n")

    results = []

    for i, (text, src, tgt, dialect, description, slug) in enumerate(BENCHMARK_SCENARIOS, 1):
        stem = f"p{i:02d}_{src}_{tgt}_{slug}"
        print(f"[{i:02d}/{len(BENCHMARK_SCENARIOS)}] {description}")
        print(f"  Route: {src} -> {tgt} | Dialect: {dialect}")
        print(f"  Target Text: {text}")

        # --- Step 1: Obtain Input Audio ---
        real_mic_file = _find_real_mic_file(f"p{i:02d}") or _find_real_mic_file(slug)
        if real_mic_file:
            print(f"  🎙️ Using Real Mic Recording: {real_mic_file.name}")
            audio_bytes = real_mic_file.read_bytes()
            audio_filename = real_mic_file.name
            audio_source_type = f"Real Mic ({real_mic_file.name})"
        else:
            input_audio_path = INPUTS_DIR / f"{stem}.mp3"
            if input_audio_path.exists():
                audio_bytes = input_audio_path.read_bytes()
                print(f"  🔊 Loaded Cached Spoken Audio: {input_audio_path.name}")
            else:
                print(f"  🔊 Synthesizing Spoken Input Audio ({src})...")
                synth_input = synthesize_speech(text=text, language=src)
                if synth_input["error"] or not synth_input["audio_bytes"]:
                    print(f"  ❌ Failed to synthesize input audio: {synth_input['error']}")
                    results.append({
                        "id": i,
                        "description": description,
                        "dialect": dialect,
                        "source_lang": src,
                        "target_lang": tgt,
                        "input_source": "TTS failed",
                        "asr_transcript": "",
                        "translated_output": "",
                        "asr_ms": 0,
                        "translation_ms": 0,
                        "tts_ms": 0,
                        "total_ms": 0,
                        "output_audio_file": "",
                        "success": False,
                        "error": f"Input TTS synthesis failed: {synth_input['error']}",
                    })
                    continue
                audio_bytes = synth_input["audio_bytes"]
                input_audio_path.write_bytes(audio_bytes)
                print(f"  💾 Saved Input Audio: {input_audio_path.name}")

            audio_filename = f"{stem}.mp3"
            audio_source_type = "Edge-TTS Synthesized"

        # --- Step 2: Run Full Voice-to-Voice Pipeline ---
        print(f"  ⚡ Running Full Pipeline (ASR -> Translate -> TTS)...")
        pipeline_res = process_conversation(
            audio_bytes=audio_bytes,
            source_lang=src,
            target_lang=tgt,
            dialect_hint=dialect,
            filename=audio_filename,
        )

        success = pipeline_res["success"]
        asr_transcript = pipeline_res["transcript"]
        translated_text = pipeline_res["translated_text"]
        out_audio_bytes = pipeline_res["audio_bytes"]

        asr_ms = pipeline_res["asr_ms"]
        trans_ms = pipeline_res["translation_ms"]
        tts_ms = pipeline_res["tts_ms"]
        total_ms = pipeline_res["total_ms"]

        # --- Step 3: Save Output Translated Audio ---
        out_audio_name = ""
        if success and out_audio_bytes:
            out_file = OUTPUTS_DIR / f"{stem}_translated_{tgt}.mp3"
            out_file.write_bytes(out_audio_bytes)
            out_audio_name = out_file.name
            print(f"  🎧 Saved Translated Audio: {out_file.name} ({len(out_audio_bytes):,} bytes)")

        status_icon = "✅" if success else "❌"
        print(f"  {status_icon} Total: {total_ms} ms (ASR: {asr_ms} ms | Trans: {trans_ms} ms | TTS: {tts_ms} ms)")
        print(f"     ASR:   \"{asr_transcript}\"")
        print(f"     Trans: \"{translated_text}\"")
        if pipeline_res["error"]:
            print(f"     Error: {pipeline_res['error']}")
        print()

        results.append({
            "id": i,
            "description": description,
            "dialect": dialect,
            "source_lang": src,
            "target_lang": tgt,
            "input_source": audio_source_type,
            "asr_transcript": asr_transcript,
            "translated_output": translated_text,
            "asr_ms": asr_ms,
            "translation_ms": trans_ms,
            "tts_ms": tts_ms,
            "total_ms": total_ms,
            "output_audio_file": out_audio_name,
            "success": success,
            "error": pipeline_res["error"],
        })

        # Polite rate-limit delay
        time.sleep(0.4)

    # --- Summary Metrics & Markdown Report ---
    _generate_markdown_report(results)


def _generate_markdown_report(results: list[dict]) -> None:
    output_path = SAMPLE_AUDIO_DIR / "benchmark_results.md"
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    successful = [r for r in results if r["success"]]
    success_rate = (len(successful) / len(results) * 100) if results else 0

    total_lats = [r["total_ms"] for r in successful]
    asr_lats = [r["asr_ms"] for r in successful]
    trans_lats = [r["translation_ms"] for r in successful]
    tts_lats = [r["tts_ms"] for r in successful]

    avg_total = statistics.mean(total_lats) if total_lats else 0
    avg_asr = statistics.mean(asr_lats) if asr_lats else 0
    avg_trans = statistics.mean(trans_lats) if trans_lats else 0
    avg_tts = statistics.mean(tts_lats) if tts_lats else 0

    p95_total = sorted(total_lats)[int(len(total_lats) * 0.95)] if total_lats else 0
    min_total = min(total_lats) if total_lats else 0
    max_total = max(total_lats) if total_lats else 0

    print("\n" + "=" * 70)
    print("📊  BENCHMARK SUMMARY")
    print(f"    Success Rate:     {success_rate:.1f}% ({len(successful)}/{len(results)})")
    print(f"    Avg Total Latency: {avg_total:.0f} ms (ASR: {avg_asr:.0f} ms | Trans: {avg_trans:.0f} ms | TTS: {avg_tts:.0f} ms)")
    print(f"    P95 Total Latency: {p95_total:.0f} ms")
    print(f"    Min / Max:        {min_total} ms / {max_total} ms")
    print(f"    Sub-2s Target:    {'✅ MET' if p95_total < 2000 else '⚠️ EXCEEDED'}")
    print("=" * 70)

    lines = [
        "# Sindhi Voice — Full Voice-to-Voice Benchmark Results",
        "",
        f"> **Evaluation Run:** {timestamp}  ",
        f"> **Pipeline:** `Audio Input -> Whisper-large-v3 ASR -> Translation ({TRANSLATION_MODEL}) -> Edge-TTS Audio Output`  ",
        f"> **Test Scenarios:** {len(results)} Everyday Regional Dialogues",
        "",
        "## Performance & Latency Summary",
        "",
        "| Metric | Result | Target / Standard |",
        "|---|---|---|",
        f"| **Pipeline Success Rate** | **{success_rate:.1f}%** ({len(successful)}/{len(results)}) | 100% |",
        f"| **Avg Total Latency** | **{avg_total:.0f} ms** | < 2,000 ms |",
        f"| **Avg ASR Latency** | {avg_asr:.0f} ms | < 600 ms |",
        f"| **Avg Translation Latency** | {avg_trans:.0f} ms | < 500 ms |",
        f"| **Avg TTS Latency** | {avg_tts:.0f} ms | < 900 ms |",
        f"| **P95 Total Latency** | **{p95_total:.0f} ms** | < 2,000 ms |",
        f"| **Min / Max Latency** | {min_total} ms / {max_total} ms | — |",
        f"| **Sub-2-Second Budget** | {'✅ **MET** (Production-Clean)' if p95_total < 2000 else '⚠️ EXCEEDED'} | < 2,000 ms |",
        "",
        "## Detailed Voice-to-Voice Results",
        "",
        "| # | Scenario Description | Dialect | Lang | ASR Recognized Transcript | Translated Text Output | ASR ms | Trans ms | TTS ms | Total ms | Audio Output | Status |",
        "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ]

    for r in results:
        status_badge = "✅ PASS" if r["success"] else "❌ FAIL"
        asr_clean = (r["asr_transcript"] or "-").replace("|", "\\|").replace("\n", " ")
        out_clean = (r["translated_output"] or "-").replace("|", "\\|").replace("\n", " ")
        if len(asr_clean) > 45:
            asr_clean = asr_clean[:45] + "…"
        if len(out_clean) > 45:
            out_clean = out_clean[:45] + "…"

        audio_link = f"`{r['output_audio_file']}`" if r["output_audio_file"] else "-"

        lines.append(
            f"| {r['id']} | {r['description']} | {r['dialect']} | `{r['source_lang']}→{r['target_lang']}` | "
            f"{asr_clean} | {out_clean} | {r['asr_ms']} | {r['translation_ms']} | {r['tts_ms']} | "
            f"**{r['total_ms']}** | {audio_link} | {status_badge} |"
        )

    # Dialect breakdown
    lines += [
        "",
        "## Dialect & Scenario Coverage Breakdown",
        "",
        "| Dialect / Scenario Category | Phrases | Avg ASR ms | Avg Trans ms | Avg TTS ms | Avg Total ms |",
        "|---|---|---|---|---|---|",
    ]

    dialect_groups: dict[str, list[dict]] = {}
    for r in successful:
        dialect_groups.setdefault(r["dialect"], []).append(r)

    for dialect, items in sorted(dialect_groups.items()):
        cnt = len(items)
        d_asr = statistics.mean([x["asr_ms"] for x in items])
        d_trans = statistics.mean([x["translation_ms"] for x in items])
        d_tts = statistics.mean([x["tts_ms"] for x in items])
        d_tot = statistics.mean([x["total_ms"] for x in items])
        lines.append(
            f"| **{dialect}** | {cnt} | {d_asr:.0f} ms | {d_trans:.0f} ms | {d_tts:.0f} ms | **{d_tot:.0f} ms** |"
        )

    lines += [
        "",
        "## Generated Audio Directory Verification",
        "",
        f"- Spoken Input Audio: `ml/sample_audio/inputs/*.mp3` ({len(list(INPUTS_DIR.glob('*.mp3')))} files generated)",
        f"- Translated Output Audio: `ml/sample_audio/outputs/*.mp3` ({len(list(OUTPUTS_DIR.glob('*.mp3')))} files generated)",
        f"- Real Mic Directory: `ml/sample_audio/real_mic/` (auto-detected when .wav/.mp3/.webm files are present)",
        "",
        "---",
        "*Report auto-generated by `ml/tests/run_benchmark.py`.*",
    ]

    output_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"\n📄  Results report written to: {output_path}")


if __name__ == "__main__":
    run_benchmark()
