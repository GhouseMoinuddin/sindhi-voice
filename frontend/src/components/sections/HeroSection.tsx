import { useEffect, useRef, useState, useCallback } from "react";
import {
  HERO_PIPELINE,
  HERO_SOURCE_SPEAKER,
  HERO_TARGET_SPEAKER,
} from "../../data/landingData";
import { Icon } from "../ui/Icons";

const MINI_BAR_HEIGHTS = [12, 20, 28, 16, 24, 12, 28, 20, 8, 24];

const AUDIO_BASE_URL = "/audio";

interface AudioPlayerState {
  status: "idle" | "loading" | "playing" | "paused" | "error";
  progress: number;
  duration: number;
}

export function HeroSection() {
  const [swapped, setSwapped] = useState(false);
  
  // Audio state for both languages
  const [teState, setTeState] = useState<AudioPlayerState>({
    status: "idle",
    progress: 0,
    duration: 0,
  });
  const [hiState, setHiState] = useState<AudioPlayerState>({
    status: "idle",
    progress: 0,
    duration: 0,
  });

  const teAudioRef = useRef<HTMLAudioElement | null>(null);
  const hiAudioRef = useRef<HTMLAudioElement | null>(null);
  const progressIntervalRef = useRef<number | null>(null);

  // Initialize audio elements
  useEffect(() => {
    teAudioRef.current = new Audio(`${AUDIO_BASE_URL}/te-IN-MohanNeural-demo.mp3`);
    hiAudioRef.current = new Audio(`${AUDIO_BASE_URL}/hi-IN-SwaraNeural-demo.mp3`);

    const setupAudio = (audio: HTMLAudioElement, setState: React.Dispatch<React.SetStateAction<AudioPlayerState>>) => {
      audio.preload = "metadata";
      
      audio.addEventListener("loadedmetadata", () => {
        setState((prev) => ({ ...prev, duration: audio.duration }));
      });

      audio.addEventListener("timeupdate", () => {
        setState((prev) => ({ ...prev, progress: audio.currentTime }));
      });

      audio.addEventListener("ended", () => {
        setState((prev) => ({ ...prev, status: "idle", progress: 0 }));
        if (progressIntervalRef.current !== null) {
          window.clearInterval(progressIntervalRef.current);
          progressIntervalRef.current = null;
        }
      });

      audio.addEventListener("error", () => {
        setState((prev) => ({ ...prev, status: "error" }));
        if (progressIntervalRef.current !== null) {
          window.clearInterval(progressIntervalRef.current);
          progressIntervalRef.current = null;
        }
      });

      audio.addEventListener("waiting", () => {
        setState((prev) => ({ ...prev, status: "loading" }));
      });

      audio.addEventListener("playing", () => {
        setState((prev) => ({ ...prev, status: "playing" }));
      });

      audio.addEventListener("pause", () => {
        setState((prev) => ({ ...prev, status: "paused" }));
      });

      audio.addEventListener("canplay", () => {
        if (audio.paused) {
          setState((prev) => ({ ...prev, status: "idle" }));
        }
      });
    };

    if (teAudioRef.current) setupAudio(teAudioRef.current, setTeState);
    if (hiAudioRef.current) setupAudio(hiAudioRef.current, setHiState);

    return () => {
      [teAudioRef.current, hiAudioRef.current].forEach((audio) => {
        if (audio) {
          audio.pause();
          audio.src = "";
          audio.load();
        }
      });
      if (progressIntervalRef.current !== null) {
        window.clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

  const stopAllAudio = useCallback(() => {
    [teAudioRef.current, hiAudioRef.current].forEach((audio) => {
      if (audio && !audio.paused) {
        audio.pause();
        audio.currentTime = 0;
      }
    });
    setTeState((prev) => ({ ...prev, status: "idle", progress: 0 }));
    setHiState((prev) => ({ ...prev, status: "idle", progress: 0 }));
    if (progressIntervalRef.current !== null) {
      window.clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  }, []);

  const togglePlayback = useCallback(
    (lang: "te" | "hi") => {
      const audio = lang === "te" ? teAudioRef.current : hiAudioRef.current;
      const setState = lang === "te" ? setTeState : setHiState;
      const otherSetState = lang === "te" ? setHiState : setTeState;
      const otherAudio = lang === "te" ? hiAudioRef.current : teAudioRef.current;

      if (!audio) return;

      // Stop the other audio if playing
      if (otherAudio && !otherAudio.paused) {
        otherAudio.pause();
        otherAudio.currentTime = 0;
        otherSetState((prev) => ({ ...prev, status: "idle", progress: 0 }));
      }

      if (audio.paused || audio.ended) {
        // Start loading/playing
        setState((prev) => ({ ...prev, status: "loading" }));
        
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // Autoplay was prevented or other error
            setState((prev) => ({ ...prev, status: "error" }));
          });
        }
      } else {
        // Pause
        audio.pause();
        setState((prev) => ({ ...prev, status: "paused" }));
      }
    },
    []
  );

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const leftSpeaker = swapped ? HERO_TARGET_SPEAKER : HERO_SOURCE_SPEAKER;
  const rightSpeaker = swapped ? HERO_SOURCE_SPEAKER : HERO_TARGET_SPEAKER;

  // Determine which audio corresponds to which card
  const sourceLang = leftSpeaker.langTag; // "te" or "hi"
  const targetLang = rightSpeaker.langTag; // "hi" or "te"

  const sourceState = sourceLang === "te" ? teState : hiState;
  const targetState = targetLang === "te" ? teState : hiState;

  const handleSourcePlay = () => togglePlayback(sourceLang as "te" | "hi");
  const handleTargetPlay = () => togglePlayback(targetLang as "te" | "hi");

  return (
    <section
      className="relative w-full overflow-hidden px-5 sm:px-6 lg:px-12 pt-8 pb-20 lg:pb-32"
      id="platform"
    >
      <div className="max-w-6xl mx-auto flex flex-col items-center text-center">
        <div className="inline-flex flex-wrap items-center justify-center gap-2.5 px-4 py-1.5 rounded-full bg-surface-container-high/85 dark:bg-[#011B1D] border border-card-border backdrop-blur-md shadow-sm mb-8">
          <span aria-hidden="true" className="relative flex size-2">
            <span className="animate-ping sv-ping absolute inline-flex size-full rounded-full bg-primary dark:bg-[#35C99A] opacity-75" />
            <span className="relative inline-flex rounded-full size-2 bg-primary dark:bg-[#35C99A]" />
          </span>
          <span className="text-[10px] font-bold text-primary uppercase tracking-[0.12em]">
            v1.0 Active
          </span>
          <span aria-hidden="true" className="size-1 rounded-full bg-outline-variant" />
          <span className="text-[10px] font-semibold text-on-surface-variant tracking-[0.04em]">
            Real-time Voice Conversation
          </span>
        </div>

        <h1 className="font-serif text-[clamp(2.25rem,1.5rem+2.8vw,3.5rem)] font-semibold text-on-surface tracking-[-0.025em] max-w-4xl leading-[1.16] text-balance m-0">
          Every Language. One <em className="italic text-primary font-semibold">Voice.</em>
        </h1>

        <p className="mt-6 text-[18px] leading-[1.65] text-on-surface-variant max-w-2xl text-center text-pretty mb-0">
          Break language barriers with AI-powered voice conversations. Speak naturally in your
          regional language and let Sindhi Voice synthesize tone, cultural nuance, and
          instantaneous understanding.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <a
            className="inline-flex items-center gap-3 min-h-12 px-8 py-3.5 rounded-full bg-primary dark:bg-[#095D54] text-on-primary dark:text-[#F5F7F6] text-[14px] font-semibold tracking-[0.015em] no-underline shadow-xl shadow-primary/20 dark:shadow-[0_14px_30px_-10px_rgba(53,141,130,0.42)] hover:scale-[1.02] dark:hover:bg-[#358D82] dark:hover:text-[#010009] active:scale-[0.98] transition-all"
            href="#mode-selection"
          >
            <Icon name="mic" size={20} />
            <span>Start a Conversation</span>
          </a>
          <a
            className="inline-flex items-center gap-2 min-h-12 px-7 py-3.5 rounded-full bg-surface-container-lowest dark:bg-[#17181A] border border-card-border text-on-surface text-[14px] font-semibold tracking-[0.015em] no-underline shadow-sm hover:bg-surface-container-low dark:hover:bg-[#011B1D] active:scale-[0.98] transition-all"
            href="#how-it-works"
          >
            <span>Explore How It Works</span>
            <Icon name="arrow_downward" size={18} />
          </a>
        </div>

        {/* Hero Centerpiece: Interactive Bidirectional Preview Card */}
        <div className="mt-16 w-full max-w-4xl bg-surface-container-lowest/90 dark:bg-[#0F0E13]/95 backdrop-blur-xl rounded-2xl border border-card-border shadow-xl shadow-primary/5 dark:shadow-[0_24px_60px_-20px_rgba(1,0,9,0.9)] p-6 lg:p-8">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-5 lg:gap-6">
            {/* Source Speaker Card */}
            <article className="w-full lg:w-[45%] bg-surface-container-low dark:bg-[#17181A] p-6 rounded-xl border border-card-border flex flex-col gap-4 text-left shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-7 rounded-full bg-primary-container dark:bg-[#095D54] text-on-primary-container dark:text-[#F5F7F6] flex items-center justify-center text-[10px] font-bold tracking-[0.04em] shrink-0">
                    {leftSpeaker.code}
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-on-surface">
                      {leftSpeaker.languageLabel}
                    </div>
                    <div className="text-[10px] font-medium text-on-surface-variant">
                      {leftSpeaker.roleLabel}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-container dark:bg-[#02040C] text-[10px] font-bold text-primary shrink-0">
                  Input
                </span>
              </div>

              <div className="p-4 rounded-lg bg-surface-container-lowest dark:bg-[#02040C] border border-card-border shadow-inner">
                <p
                  className="font-serif text-[22px] sm:text-[24px] font-medium text-on-surface leading-[1.38] m-0"
                  lang={leftSpeaker.langTag}
                >
                  {leftSpeaker.utterance}
                </p>
                <p className="text-[13px] text-on-surface-variant mt-1.5 italic leading-[1.45] mb-0">
                  {leftSpeaker.phonetic}
                </p>
              </div>

              <div className="flex items-center gap-2 min-h-10 px-3 py-2 bg-surface-container dark:bg-[#02040C] rounded-lg">
                <button
                  className="inline-flex items-center gap-2 bg-transparent border-0 p-1 text-primary text-[12px] font-semibold cursor-pointer hover:opacity-80 transition-opacity"
                  onClick={handleSourcePlay}
                  type="button"
                  aria-label={sourceState.status === "playing" ? `Pause ${leftSpeaker.languageLabel}` : `Play ${leftSpeaker.languageLabel}`}
                  disabled={sourceState.status === "loading"}
                >
                  {sourceState.status === "loading" ? (
                    <>
                      <span className="animate-spin size-4 border-2 border-primary border-t-transparent rounded-full" aria-hidden="true" />
                      <span className="sr-only">Loading...</span>
                    </>
                  ) : sourceState.status === "playing" ? (
                    <Icon name="pause" size={18} />
                  ) : (
                    <Icon name="play_arrow" size={18} />
                  )}
                  <span className="hidden sm:inline">
                    {sourceState.status === "loading"
                      ? "Loading..."
                      : sourceState.status === "playing"
                      ? "Pause"
                      : "Listen"}
                  </span>
                </button>
                
                {/* Waveform visualization during playback */}
                {sourceState.status === "playing" && (
                  <div className="flex items-center gap-1 ml-2" aria-hidden="true">
                    {MINI_BAR_HEIGHTS.map((height, index) => (
                      <span
                        key={index}
                        className="w-1 bg-primary dark:bg-[#47A094] rounded-full sv-wave-bar shrink-0"
                        style={{
                          height: `${height}px`,
                          animationDelay: `${(index % 4) * 160}ms`,
                        }}
                      />
                    ))}
                  </div>
                )}

                {sourceState.status === "error" && (
                  <span className="text-[10px] text-error ml-2 font-medium" role="alert">
                    Playback failed
                  </span>
                )}

                <div className="text-[10px] text-on-surface-variant font-mono font-medium ml-auto">
                  {sourceState.duration > 0
                    ? `${formatTime(sourceState.progress)} / ${formatTime(sourceState.duration)}`
                    : "0:00 / 0:00"}
                </div>
              </div>
            </article>

            {/* Neural Processing Core Junction */}
            <div className="flex flex-col items-center justify-center py-2 lg:py-0 shrink-0">
              <button
                aria-label="Swap preview speaker direction"
                className="relative size-12 rounded-full bg-primary-container dark:bg-[#095D54] text-on-primary-container dark:text-[#F5F7F6] hover:bg-primary dark:hover:bg-[#358D82] hover:text-on-primary dark:hover:text-[#010009] flex items-center justify-center border-0 dark:border dark:border-[#47A094]/35 cursor-pointer shadow-lg shadow-primary/25 dark:shadow-[0_10px_28px_-6px_rgba(53,141,130,0.45)] hover:scale-105 active:scale-95 transition-all"
                onClick={() => {
                  setSwapped((prev) => !prev);
                  stopAllAudio();
                }}
                type="button"
              >
                <Icon name="sync_alt" size={22} />
                <span
                  aria-hidden="true"
                  className="animate-ping sv-ping absolute -top-0.5 -right-0.5 size-3 bg-secondary-fixed dark:bg-[#35C99A] rounded-full"
                />
              </button>
              <span className="text-[10px] font-semibold text-primary mt-2 font-mono uppercase tracking-[0.08em] text-center">
                Context Engine
              </span>
            </div>

            {/* Target Speaker Card */}
            <article className="w-full lg:w-[45%] bg-surface-container-high/70 dark:bg-[#011B1D] p-6 rounded-xl border border-card-border flex flex-col gap-4 text-left shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-7 rounded-full bg-secondary dark:bg-[#003031] text-on-secondary dark:text-[#47A094] flex items-center justify-center text-[10px] font-bold tracking-[0.04em] shrink-0">
                    {rightSpeaker.code}
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-on-surface">
                      {rightSpeaker.languageLabel}
                    </div>
                    <div className="text-[10px] font-medium text-on-surface-variant">
                      {rightSpeaker.roleLabel}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container dark:bg-[#003031] text-[10px] font-bold text-on-secondary-container dark:text-[#47A094] shrink-0">
                  Synthesized
                </span>
              </div>

              <div className="p-4 rounded-lg bg-surface-container-lowest dark:bg-[#02040C] border border-card-border shadow-inner">
                <p
                  className="font-serif text-[22px] sm:text-[24px] font-medium text-on-surface leading-[1.38] m-0"
                  lang={rightSpeaker.langTag}
                >
                  {rightSpeaker.utterance}
                </p>
                <p className="text-[13px] text-on-surface-variant mt-1.5 italic leading-[1.45] mb-0">
                  {rightSpeaker.phonetic}
                </p>
              </div>

              <div className="flex items-center gap-2 min-h-10 px-3 py-2 bg-surface-container dark:bg-[#003031]/70 rounded-lg">
                <button
                  className="inline-flex items-center gap-2 bg-transparent border-0 p-1 text-primary text-[12px] font-semibold cursor-pointer hover:opacity-80 transition-opacity"
                  onClick={handleTargetPlay}
                  type="button"
                  aria-label={targetState.status === "playing" ? `Pause ${rightSpeaker.languageLabel}` : `Play ${rightSpeaker.languageLabel}`}
                  disabled={targetState.status === "loading"}
                >
                  {targetState.status === "loading" ? (
                    <>
                      <span className="animate-spin size-4 border-2 border-primary border-t-transparent rounded-full" aria-hidden="true" />
                      <span className="sr-only">Loading...</span>
                    </>
                  ) : targetState.status === "playing" ? (
                    <Icon name="pause" size={18} />
                  ) : (
                    <Icon name="play_arrow" size={18} />
                  )}
                  <span className="hidden sm:inline">
                    {targetState.status === "loading"
                      ? "Loading..."
                      : targetState.status === "playing"
                      ? "Pause"
                      : "Listen"}
                  </span>
                </button>

                {/* Waveform visualization during playback */}
                {targetState.status === "playing" && (
                  <div className="flex items-center gap-1 ml-2" aria-hidden="true">
                    {MINI_BAR_HEIGHTS.map((height, index) => (
                      <span
                        key={index}
                        className="w-1 bg-primary dark:bg-[#47A094] rounded-full sv-wave-bar shrink-0"
                        style={{
                          height: `${height}px`,
                          animationDelay: `${(index % 4) * 160}ms`,
                        }}
                      />
                    ))}
                  </div>
                )}

                {targetState.status === "error" && (
                  <span className="text-[10px] text-error ml-2 font-medium" role="alert">
                    Playback failed
                  </span>
                )}

                <div className="text-[10px] text-on-surface-variant font-mono font-medium ml-auto">
                  {targetState.duration > 0
                    ? `${formatTime(targetState.progress)} / ${formatTime(targetState.duration)}`
                    : "0:00 / 0:00"}
                </div>
              </div>
            </article>
          </div>

          {/* 3-Stage Pipeline Indicator */}
          <div className="mt-8 pt-6 border-t border-surface-container flex flex-wrap items-center justify-around gap-4 text-left">
            {HERO_PIPELINE.map((stage, index) => (
              <div className="flex items-center gap-3" key={stage.step}>
                {index > 0 && (
                  <span aria-hidden="true" className="hidden sm:inline text-outline-variant text-[13px] mr-1">
                    →
                  </span>
                )}
                <span className="size-8 rounded-full bg-surface-container flex items-center justify-center text-primary text-[12px] font-bold shrink-0">
                  {stage.step}
                </span>
                <div>
                  <div className="text-[12px] font-semibold text-on-surface">
                    {stage.title}
                  </div>
                  <div className="text-[13px] text-on-surface-variant">
                    {stage.description}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}