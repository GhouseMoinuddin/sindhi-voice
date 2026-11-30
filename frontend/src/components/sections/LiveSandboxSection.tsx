import { useEffect, useRef, useState } from "react";
import { DEMO_PHRASES } from "../../data/landingData";
import type { LanguageDirection, PlaybackState } from "../../types/landing";
import { speakUtterancePreview, stopUtterancePreview } from "../../utils/speechPreview";
import { Icon } from "../ui/Icons";

const SANDBOX_WAVE_BARS = [
  { height: 24, tone: "soft" },
  { height: 48, tone: "base" },
  { height: 64, tone: "base" },
  { height: 40, tone: "base" },
  { height: 72, tone: "accent" },
  { height: 56, tone: "base" },
  { height: 80, tone: "base" },
  { height: 48, tone: "base" },
  { height: 32, tone: "mid" },
  { height: 56, tone: "base" },
  { height: 64, tone: "accent" },
  { height: 40, tone: "base" },
  { height: 20, tone: "soft" },
] as const;

const PROSODY_RATES = [1.0, 0.85, 1.15] as const;

export function LiveSandboxSection() {
  const [selectedId, setSelectedId] = useState<string>(DEMO_PHRASES[0].id);
  const [direction, setDirection] = useState<LanguageDirection>("te-to-hi");
  const [playbackState, setPlaybackState] = useState<PlaybackState>("idle");
  const [rateIndex, setRateIndex] = useState(0);
  const timersRef = useRef<number[]>([]);

  const activePhrase =
    DEMO_PHRASES.find((phrase) => phrase.id === selectedId) ?? DEMO_PHRASES[0];
  const prosodyRate = PROSODY_RATES[rateIndex];

  const isTeToHi = direction === "te-to-hi";
  const inputText = isTeToHi ? activePhrase.te : activePhrase.hi;
  const inputPhonetic = isTeToHi ? activePhrase.tePhonetic : activePhrase.hiPhonetic;
  const inputLang = isTeToHi ? "te" : "hi";

  const outputText = isTeToHi ? activePhrase.hi : activePhrase.te;
  const outputPhonetic = isTeToHi ? activePhrase.hiPhonetic : activePhrase.tePhonetic;
  const outputLang = isTeToHi ? "hi" : "te";
  const outputLocale = isTeToHi ? "hi-IN" : "te-IN";

  const clearPlaybackTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearPlaybackTimers();
      stopUtterancePreview();
    };
  }, []);

  const handleToggleDirection = () => {
    clearPlaybackTimers();
    stopUtterancePreview();
    setPlaybackState("idle");
    setDirection((prev) => (prev === "te-to-hi" ? "hi-to-te" : "te-to-hi"));
  };

  const handleSelectPhrase = (id: string) => {
    clearPlaybackTimers();
    stopUtterancePreview();
    setPlaybackState("idle");
    setSelectedId(id);
  };

  const handleReplayAudio = () => {
    clearPlaybackTimers();
    setPlaybackState("synthesizing");

    const synthTimer = window.setTimeout(() => {
      setPlaybackState("playing");
      speakUtterancePreview(outputText, outputLocale, prosodyRate);

      const finishTimer = window.setTimeout(() => {
        setPlaybackState("idle");
      }, 1900);
      timersRef.current.push(finishTimer);
    }, 450);

    timersRef.current.push(synthTimer);
  };

  return (
    <section
      className="w-full px-5 sm:px-6 lg:px-12 py-16 lg:py-24 bg-surface-container-low/50 dark:bg-[#02040C]"
      id="workspace"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-[10px] font-bold text-primary uppercase tracking-[0.12em]">
            Real-Time Acoustic Sandbox
          </span>
          <h2 className="font-serif text-[clamp(1.625rem,1.35rem+0.9vw,2rem)] font-medium text-on-surface mt-2 mb-0 text-balance leading-[1.24]">
            Experience Live Cross-Dialect Dialogue
          </h2>
          <p className="text-[15px] leading-[1.65] text-on-surface-variant mt-3 mb-0 text-pretty">
            Select sample real-world exchanges below to see how Sindhi Voice decodes native
            cadences, interprets contextual idioms, and articulates responses seamlessly.
          </p>
        </div>

        <div className="bg-surface-container-lowest dark:bg-[#0F0E13] rounded-2xl border border-card-border shadow-xl shadow-primary/5 dark:shadow-[0_24px_60px_-20px_rgba(1,0,9,0.85)] p-6 sm:p-8 lg:p-12">
          {/* Studio Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6">
            <div className="flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full bg-secondary-fixed-dim dark:bg-[#35C99A] shrink-0"
              />
              <span className="text-[16px] font-semibold text-on-surface">
                Bilingual Live Channel
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-container dark:bg-[#003031] font-mono text-[11px] font-semibold text-primary">
                {isTeToHi ? "te-IN ⇄ hi-IN" : "hi-IN ⇄ te-IN"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                className="min-h-9 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container dark:bg-[#17181A] hover:bg-surface-container-high dark:hover:bg-[#003031] border border-card-border text-[11px] font-semibold text-on-surface cursor-pointer active:scale-95 transition-all"
                onClick={handleToggleDirection}
                type="button"
              >
                <Icon name="swap_horiz" size={16} />
                <span>{isTeToHi ? "Telugu to Hindi" : "Hindi to Telugu"}</span>
              </button>

              <button
                aria-label={`Adjust prosody playback speed, currently ${prosodyRate.toFixed(
                  prosodyRate === 1 ? 1 : 2
                )}x`}
                className="min-h-9 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container dark:bg-[#17181A] hover:bg-surface-container-high dark:hover:bg-[#003031] border border-card-border text-on-surface-variant text-[11px] font-semibold cursor-pointer active:scale-95 transition-all"
                onClick={() => setRateIndex((prev) => (prev + 1) % PROSODY_RATES.length)}
                type="button"
              >
                <Icon name="speed" size={16} />
                <span>{prosodyRate === 1 ? "1.0x" : `${prosodyRate}x`} Prosody</span>
              </button>
            </div>
          </div>

          {/* Sample Phrase Picker Chips */}
          <div aria-label="Sample dialogue scenarios" className="mt-2 flex flex-wrap gap-2.5" role="group">
            {DEMO_PHRASES.map((phrase) => {
              const isSelected = phrase.id === activePhrase.id;
              return (
                <button
                  aria-pressed={isSelected}
                  className={`min-h-9.5 px-4 py-2 rounded-full text-[12px] font-semibold cursor-pointer active:scale-95 transition-all ${
                    isSelected
                      ? "bg-primary dark:bg-[#095D54] text-on-primary dark:text-[#F5F7F6] border border-transparent dark:border-[#47A094]/35 shadow-sm"
                      : "bg-surface-container dark:bg-[#17181A] text-on-surface-variant border border-card-border hover:bg-surface-container-high dark:hover:bg-[#011B1D] hover:text-on-surface"
                  }`}
                  key={phrase.id}
                  onClick={() => handleSelectPhrase(phrase.id)}
                  type="button"
                >
                  {phrase.label}
                </button>
              );
            })}
          </div>

          {/* Central Waveform Visualizer Screen */}
          <div className="mt-8 bg-surface-container-low dark:bg-[#011B1D] rounded-xl border border-card-border p-6 sm:p-8 flex flex-col items-center justify-center min-h-[220px] relative gap-4">
            <div className="self-start md:self-auto md:absolute md:top-4 md:left-6 text-[10px] font-bold text-primary tracking-[0.06em] uppercase font-mono">
              {activePhrase.context}
            </div>

            <div aria-hidden="true" className="w-full max-w-lg flex items-center justify-center gap-1.5 h-20 my-3">
              {SANDBOX_WAVE_BARS.map((bar, idx) => {
                const barTone =
                  bar.tone === "accent"
                    ? "bg-secondary-fixed-dim dark:bg-[#35C99A]"
                    : bar.tone === "soft"
                      ? "bg-primary/40 dark:bg-[#47A094]/45"
                      : bar.tone === "mid"
                        ? "bg-primary/65 dark:bg-[#47A094]/70"
                        : "bg-primary dark:bg-[#47A094]";
                const speedClass =
                  playbackState === "playing" ? "sv-wave-bar-fast" : "sv-wave-bar";

                return (
                  <span
                    className={`w-1.5 rounded-full ${barTone} ${speedClass}`}
                    key={idx}
                    style={{
                      height: `${bar.height}px`,
                      animationDelay: `${(idx % 5) * 120}ms`,
                    }}
                  />
                );
              })}
            </div>

            <div className="text-center max-w-xl">
              <div className="text-[10px] font-bold text-on-surface-variant uppercase tracking-[0.08em] mb-1">
                Detected Input Utterance
              </div>
              <div
                className="font-serif text-[22px] sm:text-[24px] font-medium text-on-surface leading-[1.38]"
                lang={inputLang}
              >
                “{inputText}”
              </div>
              <div className="text-[13px] text-on-surface-variant italic mt-1">
                {inputPhonetic}
              </div>
            </div>
          </div>

          {/* Synthesized Real-Time Output Bar */}
          <div className="mt-6 p-6 rounded-xl bg-surface-container dark:bg-[#17181A] border border-card-border flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                aria-hidden="true"
                className="size-11 rounded-full bg-primary dark:bg-[#095D54] text-on-primary dark:text-[#F5F7F6] flex items-center justify-center shadow-md shrink-0"
              >
                <Icon name="record_voice_over" size={20} />
              </div>
              <div>
                <div className="text-[10px] font-bold text-primary uppercase font-mono tracking-[0.04em]">
                  Synthesized Target Speech
                </div>
                <div className="text-[20px] font-semibold text-on-surface leading-[1.35] mt-0.5" lang={outputLang}>
                  “{outputText}”
                </div>
                <div className="text-[13px] text-on-surface-variant italic">
                  {outputPhonetic}
                </div>
              </div>
            </div>

            <button
              className="self-end md:self-center shrink-0 min-h-10.5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary-container dark:bg-[#095D54] text-on-primary-container dark:text-[#F5F7F6] border-0 text-[12px] font-semibold cursor-pointer hover:bg-primary dark:hover:bg-[#358D82] hover:text-on-primary dark:hover:text-[#010009] active:scale-95 transition-all shadow-sm"
              onClick={handleReplayAudio}
              type="button"
            >
              {playbackState === "synthesizing" ? (
                <>
                  <Icon name="autorenew" size={18} />
                  <span>Synthesizing...</span>
                </>
              ) : playbackState === "playing" ? (
                <>
                  <Icon name="volume_up" size={18} />
                  <span>Playing Audio</span>
                </>
              ) : (
                <>
                  <Icon name="play_arrow" size={18} />
                  <span>Replay Audio</span>
                </>
              )}
            </button>
          </div>

          <div aria-live="polite" className="sr-only">
            {playbackState === "playing"
              ? `Playing synthesized audio: ${outputPhonetic}`
              : ""}
          </div>
        </div>
      </div>
    </section>
  );
}
