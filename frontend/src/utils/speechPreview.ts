/**
 * Triggers non-blocking SpeechSynthesis playback when available in the user's browser.
 */
export function speakUtterancePreview(text: string, locale: string, rate = 1): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[“”]/g, ""));
    utterance.lang = locale;
    utterance.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = locale.split("-")[0]?.toLowerCase();
    const matchedVoice =
      voices.find((voice) => voice.lang.toLowerCase() === locale.toLowerCase()) ??
      voices.find((voice) => langPrefix && voice.lang.toLowerCase().startsWith(langPrefix));

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    /* Graceful fallback: visual synthesis animation remains active if SpeechSynthesis is unavailable. */
  }
}

export function stopUtterancePreview(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
  } catch {
    /* Ignore cancellation errors. */
  }
}
