import base64
import io
import os
import re
import time
import wave
import numpy as np
import pygame
import sounddevice as sd
from groq import Groq
from dotenv import load_dotenv
from src import process_conversation

load_dotenv()
client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

SAMPLE_RATE = 16000
CHANNELS = 1

def record_until_enter() -> tuple[bytes, str]:
    mode = input("\n🎙️  Press ENTER to speak (or type 't' for Te->Hi / 'h' for Hi->Te, then ENTER): ").strip().lower()
    print("🔴 Recording... Speak in Telugu, Hindi, or mixed. Press ENTER again to stop.")
    frames = []

    def callback(indata, frame_count, time_info, status):
        frames.append(indata.copy())

    with sd.InputStream(samplerate=SAMPLE_RATE, channels=CHANNELS, dtype="int16", callback=callback):
        input()

    print("⏹️  Processing...")
    audio_data = np.concatenate(frames, axis=0) if frames else np.zeros((SAMPLE_RATE, 1), dtype="int16")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(CHANNELS)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(audio_data.tobytes())
    return buf.getvalue(), mode

def detect_telugu_or_hindi(wav_bytes: bytes, forced_mode: str) -> str:
    if forced_mode == "t":
        return "te"
    if forced_mode == "h":
        return "hi"

    resp = client.audio.transcriptions.create(
        file=("mic.wav", wav_bytes),
        model="whisper-large-v3",
        prompt="అరే భయ్యా, ఏమైంది? జల్దీ రా. अरे मियां, क्या हुआ? जल्दी आओ.",
        response_format="verbose_json",
    )
    text = getattr(resp, "text", "")
    te_chars = len(re.findall(r"[\u0C00-\u0C7F]", text))
    hi_chars = len(re.findall(r"[\u0900-\u097F]", text))

    if te_chars > hi_chars:
        return "te"
    if hi_chars > te_chars:
        return "hi"
    detected = getattr(resp, "language", "").lower()
    return "te" if "telugu" in detected else "hi"

def play_mp3_bytes(mp3_bytes: bytes):
    pygame.mixer.init()
    pygame.mixer.music.load(io.BytesIO(mp3_bytes))
    pygame.mixer.music.play()
    while pygame.mixer.music.get_busy():
        time.sleep(0.1)
    pygame.mixer.quit()

def main():
    print("====================================================")
    print("🔊 SINDHI VOICE — LIVE MIC TO SPEAKER (TELUGU <-> HINDI)")
    print("   Handles code-mix & regional slang | Ctrl+C to exit")
    print("====================================================")

    while True:
        try:
            wav_bytes, forced_mode = record_until_enter()
            src_lang = detect_telugu_or_hindi(wav_bytes, forced_mode)
            tgt_lang = "hi" if src_lang == "te" else "te"
            print(f"🌐 Route: {'Telugu (te) -> Hindi (hi)' if src_lang == 'te' else 'Hindi (hi) -> Telugu (te)'}")

            result = process_conversation(wav_bytes, src_lang, tgt_lang, "mic.wav")

            if result.get("error"):
                print("❌ Error:", result["error"])
                continue

            print(f"🗣️  You said:   {result.get('transcript')}")
            print(f"💬 Translated: {result.get('translated_text')}")

            if result.get("audio_base64"):
                mp3_bytes = base64.b64decode(result["audio_base64"])
                with open("last_reply.mp3", "wb") as f:
                    f.write(mp3_bytes)
                print("🔊 Speaking translated audio...")
                play_mp3_bytes(mp3_bytes)

                while True:
                    choice = input("🔁 Type 'r' + ENTER to listen again (or press ENTER for next turn): ").strip().lower()
                    if choice == "r":
                        print("🔊 Replaying translated audio...")
                        play_mp3_bytes(mp3_bytes)
                    else:
                        break
        except KeyboardInterrupt:
            print("\nExiting.")
            break

if __name__ == "__main__":
    main()
