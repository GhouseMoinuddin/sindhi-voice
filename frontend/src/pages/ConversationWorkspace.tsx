import { useEffect, useRef, useState } from "react";
import { BrandLogo, Icon } from "../components/ui/Icons";
import {
  findScheduledLanguage,
  SCHEDULED_LANGUAGES,
  type ScheduledLanguage,
} from "../data/scheduledLanguages";
import type { ResolvedColorScheme } from "../types/landing";

type SpeakerId = "a" | "b";
type MicrophoneStatus = "idle" | "recording" | "processing" | "completed" | "error";
type ProcessingStage = "recognizing" | "translating";

interface ConversationWorkspaceProps {
  onExitWorkspace: () => void;
  onToggleTheme: () => void;
  resolvedScheme: ResolvedColorScheme;
}

interface SpeakerState {
  elapsedSeconds: number;
  processingStage: ProcessingStage;
  status: MicrophoneStatus;
}

interface TranscriptEntry {
  id: string;
  originalLanguage: ScheduledLanguage;
  originalText: string;
  speaker: SpeakerId;
  timestamp: string;
  translatedLanguage: ScheduledLanguage;
  translatedText: string;
}

const INITIAL_SPEAKER_STATES: Record<SpeakerId, SpeakerState> = {
  a: { elapsedSeconds: 0, processingStage: "recognizing", status: "idle" },
  b: { elapsedSeconds: 0, processingStage: "recognizing", status: "idle" },
};

const WAVEFORM_HEIGHTS = [15, 27, 38, 19, 46, 26, 34, 17, 29, 42, 22, 32, 14, 37, 25, 44, 18, 31, 13, 35, 22];

function formatElapsedTime(seconds: number) {
  return `00:${seconds.toString().padStart(2, "0")}`;
}

function statusCopy(state: SpeakerState) {
  if (state.status === "recording") return `Recording · ${formatElapsedTime(state.elapsedSeconds)}`;
  if (state.status === "processing") return state.processingStage === "recognizing" ? "Recognizing speech…" : "Translating…";
  if (state.status === "completed") return "Voice turn ready for speech service";
  if (state.status === "error") return "We could not capture that turn";
  return "Ready to speak";
}

/**
 * UI-only conversation workspace. Voice capture, location context, speech
 * recognition, translation, and playback are deliberately left for the
 * backend integration layer.
 */
export function ConversationWorkspace({
  onExitWorkspace,
  onToggleTheme,
  resolvedScheme,
}: ConversationWorkspaceProps) {
  const [speakerALanguageCode, setSpeakerALanguageCode] = useState("te");
  const [speakerBLanguageCode, setSpeakerBLanguageCode] = useState("hi");
  const [speakerStates, setSpeakerStates] = useState<Record<SpeakerId, SpeakerState>>(INITIAL_SPEAKER_STATES);
  const [activeSpeaker, setActiveSpeaker] = useState<SpeakerId | null>(null);
  const [transcriptEntries, setTranscriptEntries] = useState<TranscriptEntry[]>([]);
  const pendingTimers = useRef<number[]>([]);

  const speakerALanguage = findScheduledLanguage(speakerALanguageCode);
  const speakerBLanguage = findScheduledLanguage(speakerBLanguageCode);
  const processingSpeaker = (Object.entries(speakerStates) as Array<[SpeakerId, SpeakerState]>).find(
    ([, state]) => state.status === "processing"
  )?.[0] ?? null;
  const conversationBusy = activeSpeaker !== null || processingSpeaker !== null;
  const status = getConversationStatus(activeSpeaker, processingSpeaker, speakerStates);

  useEffect(() => {
    if (activeSpeaker === null) return;

    const timer = window.setInterval(() => {
      setSpeakerStates((current) => {
        const activeState = current[activeSpeaker];
        if (activeState.status !== "recording") return current;

        return {
          ...current,
          [activeSpeaker]: { ...activeState, elapsedSeconds: activeState.elapsedSeconds + 1 },
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeSpeaker]);

  useEffect(() => {
    return () => pendingTimers.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const clearPendingTimers = () => {
    pendingTimers.current.forEach((timer) => window.clearTimeout(timer));
    pendingTimers.current = [];
  };

  const resetConversationUi = () => {
    clearPendingTimers();
    setActiveSpeaker(null);
    setSpeakerStates(INITIAL_SPEAKER_STATES);
    setTranscriptEntries([]);
  };

  const updateLanguage = (speaker: SpeakerId, languageCode: string) => {
    if (speaker === "a") setSpeakerALanguageCode(languageCode);
    else setSpeakerBLanguageCode(languageCode);
    resetConversationUi();
  };

  const swapLanguages = () => {
    setSpeakerALanguageCode(speakerBLanguageCode);
    setSpeakerBLanguageCode(speakerALanguageCode);
    resetConversationUi();
  };

  const finishTurn = (speaker: SpeakerId) => {
    setActiveSpeaker(null);
    setSpeakerStates((current) => ({
      ...current,
      [speaker]: { ...current[speaker], processingStage: "recognizing", status: "processing" },
    }));

    const translatingTimer = window.setTimeout(() => {
      setSpeakerStates((current) => ({
        ...current,
        [speaker]: { ...current[speaker], processingStage: "translating", status: "processing" },
      }));
    }, 800);

    const completedTimer = window.setTimeout(() => {
      setSpeakerStates((current) => ({
        ...current,
        [speaker]: { ...current[speaker], status: "completed" },
      }));
    }, 1600);

    pendingTimers.current.push(translatingTimer, completedTimer);
  };

  const handleMicrophone = (speaker: SpeakerId) => {
    if (speakerStates[speaker].status === "recording") {
      finishTurn(speaker);
      return;
    }

    if (conversationBusy) return;

    clearPendingTimers();
    setSpeakerStates((current) => ({
      ...current,
      [speaker]: { elapsedSeconds: 0, processingStage: "recognizing", status: "recording" },
    }));
    setActiveSpeaker(speaker);
  };

  const retrySpeaker = (speaker: SpeakerId) => {
    setSpeakerStates((current) => ({ ...current, [speaker]: INITIAL_SPEAKER_STATES[speaker] }));
  };

  const clearConversation = () => {
    if (window.confirm("Clear this conversation view?")) resetConversationUi();
  };

  const endConversation = () => {
    if (window.confirm("End this conversation and return to Sindhi Voice?")) onExitWorkspace();
  };

  return (
    <div className="min-h-dvh overflow-x-hidden bg-surface text-on-surface">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-on-primary focus:shadow-lg focus:no-underline"
        href="#main-content"
      >
        Skip to conversation workspace
      </a>
      <header className="sticky top-0 z-30 border-b border-card-border bg-surface/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            aria-label="Return to Sindhi Voice landing page"
            className="inline-flex min-w-0 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-inherit transition-opacity hover:opacity-80"
            onClick={onExitWorkspace}
            type="button"
          >
            <BrandLogo size={31} />
            <span className="grid min-w-0 gap-0.5">
              <strong className="truncate text-sm font-extrabold tracking-tight">Sindhi Voice</strong>
              <small className="hidden text-[8px] font-extrabold uppercase tracking-[0.1em] text-primary sm:block">Conversation workspace</small>
            </span>
          </button>

          <div className="hidden items-center gap-2 rounded-full border border-card-border bg-surface-container-lowest px-3 py-2 text-[10px] font-extrabold text-primary shadow-sm sm:inline-flex">
            <span>{speakerALanguage.name}</span>
            <Icon className="text-on-surface-variant" name="swap_horiz" size={17} />
            <span>{speakerBLanguage.name}</span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              aria-label={`Switch to ${resolvedScheme === "light" ? "dark" : "light"} theme`}
              aria-pressed={resolvedScheme === "dark"}
              className="grid size-9 place-items-center rounded-full border-0 bg-surface-container text-on-surface-variant transition-all hover:-translate-y-0.5 hover:bg-surface-container-high hover:text-on-surface"
              onClick={onToggleTheme}
              type="button"
            >
              <Icon name={resolvedScheme === "light" ? "dark_mode" : "light_mode"} size={18} />
            </button>
            <button
              aria-label="End conversation"
              className="min-h-9 rounded-full border-0 bg-error-container px-3 text-[10px] font-extrabold tracking-[0.02em] text-on-error-container transition-all hover:-translate-y-0.5 hover:bg-error hover:text-white max-[359px]:grid max-[359px]:size-9 max-[359px]:min-h-0 max-[359px]:place-items-center max-[359px]:px-0 sm:px-3.5"
              onClick={endConversation}
              type="button"
            >
              <Icon className="hidden max-[359px]:block" name="close" size={16} />
              <span className="max-[359px]:sr-only">End conversation</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-11" id="main-content">
        <section className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-end" aria-labelledby="conversation-title">
          <div className="max-w-2xl">
            <p className="m-0 text-[10px] font-extrabold uppercase tracking-[0.115em] text-primary">Speak your language. Understand everyone.</p>
            <h1 className="m-0 mt-2 font-serif text-[clamp(1.9rem,1.4rem+1.8vw,2.75rem)] font-semibold leading-[1.1] tracking-[-0.04em] text-on-surface" id="conversation-title">
              A natural conversation, in two languages.
            </h1>
            <p className="mb-0 mt-3 max-w-xl text-[13px] font-medium leading-[1.65] text-on-surface-variant sm:text-sm">
              Each person speaks naturally. Sindhi Voice prepares a clear delivery in the other person’s chosen language.
            </p>
          </div>
          <button
            aria-label="Swap Speaker 1 and Speaker 2 languages"
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-card-border bg-surface-container-lowest px-4 text-[10px] font-extrabold text-primary shadow-sm transition-all hover:-translate-y-0.5 hover:bg-surface-container-low"
            onClick={swapLanguages}
            type="button"
          >
            <Icon name="swap_horiz" size={18} />
            <span>Swap languages</span>
          </button>
        </section>

        <section
          aria-live="polite"
          className={`mt-7 flex items-start gap-3 rounded-2xl border border-card-border px-4 py-3 sm:items-center ${
            status.tone === "ready" ? "bg-surface-container-low/70" : "bg-surface-container"
          }`}
        >
          <span
            aria-hidden="true"
            className={`mt-1 size-2.5 shrink-0 rounded-full sm:mt-0 ${
              status.tone === "listening"
                ? "animate-pulse bg-secondary-fixed-dim shadow-[0_0_0_5px_rgba(112,249,219,0.14)]"
                : status.tone === "processing"
                  ? "animate-spin border-2 border-primary/20 border-t-primary bg-transparent"
                  : "bg-primary shadow-[0_0_0_5px_rgba(8,127,112,0.10)]"
            }`}
          />
          <div className="min-w-0">
            <strong className="block text-[11px] font-extrabold text-on-surface">{status.title}</strong>
            <p className="m-0 mt-0.5 text-[10px] font-medium leading-4 text-on-surface-variant">{status.description}</p>
          </div>
          <span className="ml-auto hidden shrink-0 rounded-full bg-surface-container-lowest px-2 py-1 text-[9px] font-bold tracking-[0.03em] text-on-surface-variant sm:inline-flex">Turn-based conversation</span>
        </section>

        <section className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2" aria-label="Speaker microphone controls">
          <SpeakerMicrophonePanel
            isBlocked={conversationBusy && activeSpeaker !== "a"}
            language={speakerALanguage}
            listenerLanguage={speakerBLanguage}
            onLanguageChange={(languageCode) => updateLanguage("a", languageCode)}
            onMicrophone={() => handleMicrophone("a")}
            onRetry={() => retrySpeaker("a")}
            speaker="a"
            state={speakerStates.a}
          />
          <SpeakerMicrophonePanel
            isBlocked={conversationBusy && activeSpeaker !== "b"}
            language={speakerBLanguage}
            listenerLanguage={speakerALanguage}
            onLanguageChange={(languageCode) => updateLanguage("b", languageCode)}
            onMicrophone={() => handleMicrophone("b")}
            onRetry={() => retrySpeaker("b")}
            speaker="b"
            state={speakerStates.b}
          />
        </section>

        <section className="mt-8 rounded-3xl border border-card-border bg-surface-container-lowest p-5 shadow-[0_10px_28px_rgba(0,83,72,0.055)] sm:p-6" aria-labelledby="transcript-title">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="m-0 text-[10px] font-extrabold uppercase tracking-[0.115em] text-primary">Conversation history</p>
              <h2 className="m-0 mt-1 font-serif text-[23px] font-semibold tracking-[-0.04em] text-on-surface" id="transcript-title">Live transcript</h2>
            </div>
            <button
              className="min-h-8 rounded-full border border-card-border bg-transparent px-3 text-[10px] font-extrabold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
              onClick={clearConversation}
              type="button"
            >
              Clear conversation
            </button>
          </div>

          <div className="mt-5 min-h-40 max-h-[430px] overflow-y-auto rounded-2xl border border-dashed border-primary/20 bg-surface-container-low/45">
            {transcriptEntries.length > 0 ? (
              <div className="space-y-3 p-3">
                {transcriptEntries.map((entry) => <TranscriptEntryCard entry={entry} key={entry.id} />)}
              </div>
            ) : (
              <div className="mx-auto flex min-h-40 max-w-lg items-center gap-3 p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-container-high text-primary"><Icon name="record_voice_over" size={22} /></span>
                <div>
                  <strong className="block text-[11px] font-extrabold text-on-surface">Your conversation will appear here.</strong>
                  <p className="m-0 mt-1 text-[11px] font-medium leading-5 text-on-surface-variant">Recognized speech, its translated delivery, and playback controls will populate after the speech services are connected.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        <p className="mx-auto mt-4 max-w-3xl text-center text-[10px] font-semibold leading-4 text-on-surface-variant">
          Frontend prototype only — microphone, location context, speech recognition, translation, and playback are ready for backend integration.
        </p>
      </main>
    </div>
  );
}

function getConversationStatus(
  activeSpeaker: SpeakerId | null,
  processingSpeaker: SpeakerId | null,
  speakerStates: Record<SpeakerId, SpeakerState>
) {
  if (activeSpeaker !== null) {
    const label = activeSpeaker === "a" ? "Speaker 1" : "Speaker 2";
    return { title: `${label} is listening`, description: "The other microphone waits until this voice turn is complete.", tone: "listening" as const };
  }

  if (processingSpeaker !== null) {
    const state = speakerStates[processingSpeaker];
    return {
      title: state.processingStage === "recognizing" ? "Recognizing speech" : "Preparing translation",
      description: "Sindhi Voice is moving this turn to the selected listener language.",
      tone: "processing" as const,
    };
  }

  if (speakerStates.a.status === "completed" || speakerStates.b.status === "completed") {
    return { title: "Ready for the next turn", description: "The UI is ready to receive the next speaker while service results are connected.", tone: "ready" as const };
  }

  return { title: "Ready to start", description: "Tap either microphone. Only one person records at a time.", tone: "ready" as const };
}

function SpeakerMicrophonePanel({
  isBlocked,
  language,
  listenerLanguage,
  onLanguageChange,
  onMicrophone,
  onRetry,
  speaker,
  state,
}: {
  isBlocked: boolean;
  language: ScheduledLanguage;
  listenerLanguage: ScheduledLanguage;
  onLanguageChange: (languageCode: string) => void;
  onMicrophone: () => void;
  onRetry: () => void;
  speaker: SpeakerId;
  state: SpeakerState;
}) {
  const number = speaker === "a" ? 1 : 2;
  const otherNumber = speaker === "a" ? 2 : 1;
  const isRecording = state.status === "recording";
  const isProcessing = state.status === "processing";
  const isCompleted = state.status === "completed";
  const isError = state.status === "error";
  const isA = speaker === "a";
  const isSelectorDisabled = isBlocked || isRecording || isProcessing;
  const micClasses = isRecording
    ? "bg-error text-white shadow-[0_0_0_10px_rgba(186,26,26,0.10),0_18px_32px_rgba(186,26,26,0.22)]"
    : isA
      ? "bg-primary text-on-primary shadow-[0_16px_30px_rgba(0,100,88,0.25)] hover:bg-primary-container"
      : "bg-primary-container text-on-primary-container shadow-[0_16px_30px_rgba(8,127,112,0.23)] hover:bg-primary";

  return (
    <article className={`relative min-w-0 overflow-hidden rounded-3xl border p-5 shadow-[0_10px_28px_rgba(0,83,72,0.055)] transition-all duration-200 sm:p-7 ${
      isRecording
        ? "border-primary/60 bg-surface-container-low shadow-[0_16px_35px_rgba(0,100,88,0.17)]"
        : isA
          ? "border-card-border bg-gradient-to-br from-surface-container-lowest via-surface-container-lowest to-surface-container-low"
          : "border-card-border bg-gradient-to-br from-surface-container-lowest via-surface-container-lowest to-surface-container"
    }`}>
      <div className="flex items-center justify-between gap-3">
        <span className={`rounded-full px-2 py-1 text-[8px] font-extrabold uppercase tracking-[0.075em] ${isA ? "bg-surface-container-high text-primary" : "bg-secondary-container text-on-secondary-container"}`}>Speaker {number}</span>
        <span className={`inline-flex items-center gap-1.5 text-right text-[8px] font-bold ${isRecording ? "text-primary" : "text-on-surface-variant"}`}>
          <i className={`size-1.5 rounded-full ${isRecording ? "animate-pulse bg-secondary-fixed-dim shadow-[0_0_0_3px_rgba(112,249,219,0.14)]" : "bg-surface-container-high"}`} />
          {statusCopy(state)}
        </span>
      </div>

      <div className="mt-5 flex items-start justify-between gap-3 max-[359px]:flex-col">
        <div className="min-w-0">
          <span className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant">My spoken language</span>
          <h2 className="m-0 mt-1 text-[26px] font-extrabold leading-none tracking-[-0.045em] text-on-surface">{language.name}</h2>
          <p className="m-0 mt-1 font-sans text-sm font-bold text-primary">{language.nativeName}</p>
        </div>
        <label className="relative inline-flex h-9 w-[min(178px,48%)] shrink-0 items-center overflow-hidden rounded-lg border border-card-border bg-surface-container-lowest text-on-surface-variant max-[359px]:w-full">
          <span className="sr-only">Select Speaker {number} language</span>
          <select
            className="h-full w-full appearance-none bg-transparent px-2.5 pr-8 text-[10px] font-bold text-on-surface outline-none disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isSelectorDisabled}
            onChange={(event) => onLanguageChange(event.target.value)}
            value={language.code}
          >
            {SCHEDULED_LANGUAGES.map((option) => (
              <option key={option.code} value={option.code}>{option.name} — {option.nativeName}</option>
            ))}
          </select>
          <Icon className="pointer-events-none absolute right-2 text-on-surface-variant" name="arrow_downward" size={16} />
        </label>
      </div>

      <div className="mt-4 inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-surface-container-lowest/70 px-2.5 py-1.5 text-[9px] font-semibold text-on-surface-variant">
        <span aria-hidden="true" className="text-sm leading-none text-primary">⌖</span>
        <span className="truncate"><strong className="font-extrabold text-on-surface">Regional context:</strong> {language.contextLocation}</span>
      </div>

      <div className="relative flex min-h-56 flex-col items-center justify-center overflow-hidden">
        {isRecording ? <PanelWaveform speaker={speaker} /> : null}
        <button
          aria-label={isRecording ? `Stop recording Speaker ${number}` : `Start recording Speaker ${number} in ${language.name}`}
          aria-pressed={isRecording}
          className={`relative z-10 grid size-30 place-items-center rounded-full border-0 transition-all duration-200 hover:-translate-y-1 hover:scale-[1.025] disabled:cursor-not-allowed disabled:opacity-50 sm:size-32 ${micClasses}`}
          disabled={isBlocked || isProcessing}
          onClick={onMicrophone}
          type="button"
        >
          <Icon name="mic" size={42} />
          {isRecording ? <span aria-hidden="true" className="absolute -inset-4 -z-10 animate-ping rounded-full border border-error/40" /> : null}
        </button>
        <p className={`absolute bottom-4 z-10 m-0 text-center text-[10px] font-bold ${isRecording ? "text-error" : "text-on-surface-variant"}`}>
          {isBlocked
            ? `Speaker ${otherNumber} has the floor`
            : isRecording
              ? "Tap to stop recording"
              : isProcessing
                ? state.processingStage === "recognizing" ? "Recognizing speech…" : "Translating…"
                : `Tap to speak ${language.name}`}
        </p>
      </div>

      {isProcessing ? (
        <div className="flex items-center gap-3 rounded-xl bg-surface-container-low p-3" aria-live="polite">
          <span aria-hidden="true" className="size-5 shrink-0 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
          <div>
            <strong className="block text-[10px] font-extrabold text-on-surface">{state.processingStage === "recognizing" ? "Recognizing speech…" : "Translating naturally…"}</strong>
            <p className="m-0 mt-0.5 text-[9px] font-medium leading-4 text-on-surface-variant">{state.processingStage === "recognizing" ? "Keeping the speaker’s language and context intact." : `Preparing delivery for Speaker ${otherNumber} in ${listenerLanguage.name}.`}</p>
          </div>
        </div>
      ) : null}

      {isCompleted ? (
        <div className="grid gap-2 rounded-xl bg-surface-container p-3">
          <ResultPlaceholder label="Recognized speech" text="Transcript will appear after speech recognition is connected." />
          <ResultPlaceholder label={`Delivery for Speaker ${otherNumber} · ${listenerLanguage.name}`} text="Translated text and natural playback will appear after translation is connected." />
          <button className="inline-flex w-fit items-center gap-1.5 rounded-full border-0 bg-surface-container-lowest px-2.5 py-1.5 text-[8px] font-bold text-on-surface-variant" disabled type="button">
            <Icon name="volume_up" size={15} /> Audio playback connects with backend
          </button>
        </div>
      ) : null}

      {isError ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-error-container p-3" role="alert">
          <div>
            <strong className="block text-[10px] font-extrabold text-on-error-container">Let’s try that again.</strong>
            <p className="m-0 mt-0.5 text-[9px] font-medium text-on-error-container">Check the microphone and speak once more.</p>
          </div>
          <button className="rounded-full border-0 bg-error px-2.5 py-1.5 text-[8px] font-extrabold text-white" onClick={onRetry} type="button">Retry</button>
        </div>
      ) : null}

      {!isProcessing && !isCompleted && !isError ? (
        <p className="mb-0 mt-2 text-center text-[9px] font-semibold leading-4 text-on-surface-variant">Speaker {otherNumber} will hear this turn naturally in {listenerLanguage.name}.</p>
      ) : null}
    </article>
  );
}

function PanelWaveform({ speaker }: { speaker: SpeakerId }) {
  const tone = speaker === "a" ? "bg-primary" : "bg-primary-container";

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-4 top-5 flex h-40 items-center justify-center gap-1.5 opacity-45">
      {WAVEFORM_HEIGHTS.map((height, index) => (
        <i className={`block w-1 rounded-full animate-[sv-wave-pulse_760ms_ease-in-out_infinite_alternate] ${tone}`} key={`${height}-${index}`} style={{ height, animationDelay: `${index * 55}ms` }} />
      ))}
    </div>
  );
}

function ResultPlaceholder({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg bg-surface-container-lowest/75 p-2.5">
      <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">{label}</span>
      <p className="m-0 mt-1 text-[9px] font-semibold leading-4 text-on-surface-variant">{text}</p>
    </div>
  );
}

function TranscriptEntryCard({ entry }: { entry: TranscriptEntry }) {
  const speakerNumber = entry.speaker === "a" ? 1 : 2;

  return (
    <article className={`rounded-xl border border-card-border bg-surface-container-lowest p-3 ${entry.speaker === "a" ? "border-l-[3px] border-l-primary" : "border-l-[3px] border-l-primary-container"}`}>
      <div className="flex items-center justify-between gap-3 text-[9px] font-extrabold text-primary">
        <span>Speaker {speakerNumber} · {entry.originalLanguage.name}</span>
        <time className="text-[8px] font-semibold text-on-surface-variant">{entry.timestamp}</time>
      </div>
      <div className="mt-3 grid items-end gap-3 md:grid-cols-[1fr_1fr_auto]">
        <TranscriptText label="Original" text={entry.originalText} />
        <TranscriptText label={`Translated · ${entry.translatedLanguage.name}`} text={entry.translatedText} />
        <button className="inline-flex w-fit items-center gap-1.5 rounded-full border-0 bg-surface-container-high px-2.5 py-2 text-[8px] font-extrabold text-primary" type="button">
          <Icon name="volume_up" size={16} /> Play translation
        </button>
      </div>
    </article>
  );
}

function TranscriptText({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <small className="block text-[8px] font-extrabold uppercase tracking-[0.06em] text-on-surface-variant">{label}</small>
      <p className="m-0 mt-1 font-sans text-sm font-semibold leading-5 text-on-surface">{text}</p>
    </div>
  );
}
