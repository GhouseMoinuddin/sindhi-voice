import { useEffect, useRef, useState, useCallback } from "react";
import { BrandLogo, Icon } from "../components/ui/Icons";
import {
  findScheduledLanguage,
  SCHEDULED_LANGUAGES,
  type ScheduledLanguage,
} from "../data/scheduledLanguages";
import {
  getVoiceCapabilities,
  getVoiceServiceError,
  translateVoiceTurn,
  type VoiceCapabilities,
} from "../services/voiceService";
import { VoiceSocket, type SocketConfig } from "../services/voiceSocket";
import { createLogger, logMicrophone } from "../utils/logger";
import type { ResolvedColorScheme } from "../types/landing";
import {
  loadProfiles,
  saveProfiles,
  type ProfileMap,
  type RegionalProfile,
  type SpeakingStyle,
  selectProfileDialect,
  changeProfileLanguage,
  buildDialectContext,
} from "../data/regionalProfiles";
import { dialectOptionsFor } from "../data/regionalProfiles";

type MicrophoneStatus = "idle" | "requesting" | "recording" | "processing" | "playing" | "error";
type AudioPlaybackState = "idle" | "playing" | "paused";

interface ConversationWorkspaceProps {
  onExitWorkspace: () => void;
  onToggleTheme: () => void;
  resolvedScheme: ResolvedColorScheme;
}

interface ConversationTurn {
  id: string;
  timestamp: string;
  latencyMs: number;
  isSimulated: boolean;
  modeMessage: string;
  detectedLanguage: "te" | "hi";
  sourceLanguage: ScheduledLanguage;
  sourceText: string;
  targetLanguage: ScheduledLanguage;
  translatedText: string;
  audioBase64: string;
  audioPlaybackState: AudioPlaybackState;
  audioDuration: number;
  audioProgress: number;
  status: "pending" | "completed" | "error";
  errorMessage?: string;
  sourceDialect: string;
  speakingStyle: SpeakingStyle;
  regionalSlang: boolean;
}

const INITIAL_MICROPHONE_STATE: MicrophoneStatus = "idle";

function formatTurnTime() {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date());
}

function formatAudioTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function getRecordingMimeType() {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((mimeType) =>
    MediaRecorder.isTypeSupported(mimeType)
  );
}

async function checkMicrophonePermission(): Promise<
  { allowed: true } | { allowed: false; error: string }
> {
  const logger = createLogger("MICROPHONE");
  if (typeof navigator === "undefined" || !navigator.permissions) {
    logMicrophone(logger, "PERMISSION_GRANTED", { reason: "no_permissions_api" });
    return { allowed: true };
  }

  try {
    logMicrophone(logger, "PERMISSION_REQUEST", {});
    const permission = await navigator.permissions.query({ name: "microphone" });
    if (permission.state === "denied") {
      logMicrophone(logger, "PERMISSION_DENIED", { state: permission.state });
      return {
        allowed: false,
        error:
          "Microphone access was denied. Please allow microphone access in your browser settings and try again.",
      };
    }
    logMicrophone(logger, "PERMISSION_GRANTED", { state: permission.state });
    return { allowed: true };
  } catch {
    logMicrophone(logger, "PERMISSION_GRANTED", { reason: "query_failed_assume_granted" });
    return { allowed: true };
  }
}

function getUserMediaWithTimeout(
  constraints: MediaStreamConstraints,
  timeoutMs: number,
): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Microphone access timed out. Please try again."));
    }, timeoutMs);

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((stream) => {
        clearTimeout(timer);
        resolve(stream);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

function statusCopy(state: MicrophoneStatus, elapsedSeconds: number) {
  if (state === "recording") return `Recording · ${formatElapsedTime(elapsedSeconds)}`;
  if (state === "requesting") return "Allow microphone access";
  if (state === "processing") return "Processing voice turn…";
  if (state === "playing") return "Playing translation…";
  if (state === "error") return "Voice turn needs attention";
  return "Tap to speak";
}

function formatElapsedTime(seconds: number) {
  return `00:${seconds.toString().padStart(2, "0")}`;
}

/** Single-microphone conversation workspace with automatic language detection. */
export function ConversationWorkspace({
  onExitWorkspace,
  onToggleTheme,
  resolvedScheme,
}: ConversationWorkspaceProps) {
  const [profiles, setProfiles] = useState<ProfileMap>(() => loadProfiles());
  const [microphoneState, setMicrophoneState] = useState<MicrophoneStatus>(INITIAL_MICROPHONE_STATE);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [conversationTurns, setConversationTurns] = useState<ConversationTurn[]>([]);
  const [voiceCapabilities, setVoiceCapabilities] = useState<VoiceCapabilities | null>(null);
  const [capabilityError, setCapabilityError] = useState("");
  const [playbackError, setPlaybackError] = useState("");
  const [showLanguageSettings, setShowLanguageSettings] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [detectedLanguage, setDetectedLanguage] = useState<"te" | "hi" | null>(null);
  const [manualLanguageOverride, setManualLanguageOverride] = useState<"te" | "hi" | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const requestControllerRef = useRef<AbortController | null>(null);
  const discardRecordingRef = useRef(false);
  const disposedRef = useRef(false);
  const recordingSessionIdRef = useRef<number>(0);
  const voiceSocketRef = useRef<VoiceSocket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [shouldConnect, setShouldConnect] = useState(false);
  const [pendingTurn, setPendingTurn] = useState<{
    sourceLanguage: ScheduledLanguage;
    targetLanguage: ScheduledLanguage;
    transcript: string;
    translation: string;
    audioBase64: string;
    isSimulated: boolean;
    modeMessage: string;
    latencyMs: number;
    turnId: string;
    sourceDialect: string;
    speakingStyle: SpeakingStyle;
    regionalSlang: boolean;
  } | null>(null);
  const wsUnmountingRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentlyPlayingTurnId = useRef<string | null>(null);
  const audioProgressIntervalRef = useRef<number | null>(null);
  const recordingTimerRef = useRef<number | null>(null);

  const speakerALanguage = findScheduledLanguage(profiles.a.languageCode);
  const speakerBLanguage = findScheduledLanguage(profiles.b.languageCode);
  const isCurrentPairSupported = Boolean(
    voiceCapabilities?.ready && voiceCapabilities.supported_pairs.some((pair) => (
      (pair.source_lang === speakerALanguage.code && pair.target_lang === speakerBLanguage.code) ||
      (pair.source_lang === speakerBLanguage.code && pair.target_lang === speakerALanguage.code)
    ))
  );
  const isProcessing = microphoneState === "processing" || microphoneState === "playing";
  const isRecording = microphoneState === "recording";
  const canRecord = !isProcessing && microphoneState !== "requesting";

  const sourceLanguage = detectedLanguage === "te" ? speakerALanguage : 
    detectedLanguage === "hi" ? speakerBLanguage : speakerALanguage;
  const targetLanguage = detectedLanguage === "te" ? speakerBLanguage : 
    detectedLanguage === "hi" ? speakerALanguage : speakerBLanguage;
  const sourceProfile = detectedLanguage === "te" ? profiles.a : 
    detectedLanguage === "hi" ? profiles.b : profiles.a;

  useEffect(() => {
    const controller = new AbortController();
    void getVoiceCapabilities(controller.signal)
      .then((capabilities) => {
        if (!controller.signal.aborted) {
          setVoiceCapabilities(capabilities);
          setCapabilityError(capabilities.ready ? "" : capabilities.configuration_error || "The local voice service is not configured yet.");
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setCapabilityError(getVoiceServiceError(error));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    if (!shouldConnect) {
      return;
    }

    const socket = new VoiceSocket({
      onOpen: () => {
        setSocketConnected(true);
      },
      onChunkAck: () => {},
      onTranscription: (result) => {
        setPendingTurn((current) =>
          current ? { ...current, transcript: result.transcript } : current
        );
        const detected = result.language as "te" | "hi" | string;
        if ((detected === "te" || detected === "hi") && !manualLanguageOverride) {
          setDetectedLanguage(detected);
        }
      },
      onTranslation: (result) => {
        setPendingTurn((current) =>
          current ? { ...current, translation: result.translatedText } : current
        );
      },
      onAudio: (result) => {
        if (!pendingTurn) return;
        const turnId = pendingTurn.turnId;
        
        setConversationTurns((current) => {
          const existingIndex = current.findIndex((t) => t.id === turnId);
          if (existingIndex >= 0) {
            const updated = [...current];
            updated[existingIndex] = {
              ...updated[existingIndex],
              audioBase64: result.audioBase64,
              audioPlaybackState: "idle",
              audioDuration: 0,
              audioProgress: 0,
              status: "completed",
              translatedText: pendingTurn.translation,
              isSimulated: false,
              modeMessage: "Real pipeline response.",
            };
            return updated;
          }
          return current;
        });
        
        setMicrophoneState("playing");
        setPendingTurn(null);
        
        if (result.audioBase64) {
          void playAndTrackAudio(result.audioBase64, turnId).catch(() => {
            setPlaybackError(
              "Translation is ready. Use the play button if automatic audio is blocked by your browser."
            );
          });
        }
      },
      onSimulated: (result) => {
        if (!pendingTurn) return;
        const turnId = pendingTurn.turnId;
        
        setConversationTurns((current) => {
          const existingIndex = current.findIndex((t) => t.id === turnId);
          if (existingIndex >= 0) {
            const updated = [...current];
            updated[existingIndex] = {
              ...updated[existingIndex],
              audioBase64: result.audioBase64,
              audioPlaybackState: "idle",
              audioDuration: 0,
              audioProgress: 0,
              status: "completed",
              translatedText: result.translatedText,
              isSimulated: true,
              modeMessage: result.message,
            };
            return updated;
          }
          return current;
        });
        
        setMicrophoneState("playing");
        setPendingTurn(null);
      },
      onError: (error) => {
        if (pendingTurn) {
          setConversationTurns((current) => {
            const existingIndex = current.findIndex((t) => t.id === pendingTurn.turnId);
            if (existingIndex >= 0) {
              const updated = [...current];
              updated[existingIndex] = {
                ...updated[existingIndex],
                status: "error",
                errorMessage: error.message,
              };
              return updated;
            }
            return current;
          });
        }
        setMicrophoneState("error");
        setPendingTurn(null);
        setPlaybackError(error.message);
      },
      onClose: () => {
        setSocketConnected(false);
      },
    });

    voiceSocketRef.current = socket;

    const config: SocketConfig = {
      sourceLanguage: sourceLanguage.code,
      targetLanguage: targetLanguage.code,
      dialectHint: sourceProfile.selectedDialect,
      sourceDialect: sourceProfile.selectedDialect,
      speakingStyle: sourceProfile.speakingStyle,
      regionalSlang: sourceProfile.regionalSlang,
    };

    void socket.connect(config).catch((error) => {
      setSocketConnected(false);
      setPlaybackError(
        error instanceof Error
          ? error.message
          : "Could not connect to the voice WebSocket service."
      );
    });

    return () => {
      wsUnmountingRef.current = true;
      socket.disconnect();
      voiceSocketRef.current = null;
      setSocketConnected(false);
      setTimeout(() => {
        wsUnmountingRef.current = false;
      }, 0);
    };
  }, [shouldConnect, sourceLanguage.code, targetLanguage.code, sourceProfile.selectedDialect, sourceProfile.speakingStyle, sourceProfile.regionalSlang, detectedLanguage, manualLanguageOverride]);

  useEffect(() => {
    if (!isRecording) {
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      return;
    }
    recordingTimerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => {
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    };
  }, [isRecording]);

  useEffect(() => {
    const currentSessionId = recordingSessionIdRef.current;
    return () => {
      disposedRef.current = true;
      requestControllerRef.current?.abort();
      stopAllAudio();
      const recorder = mediaRecorderRef.current;
      if (recorder?.state === "recording" && recordingSessionIdRef.current === currentSessionId) {
        discardRecordingRef.current = true;
        recorder.stop();
      } else if (recorder?.stream) {
        recorder.stream.getTracks().forEach((track: MediaStreamTrack) => track.stop());
      }
    };
  }, []);

  const stopAllAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (audioProgressIntervalRef.current) {
      window.clearInterval(audioProgressIntervalRef.current);
      audioProgressIntervalRef.current = null;
    }
    currentlyPlayingTurnId.current = null;
    setConversationTurns((current) =>
      current.map((turn) => ({
        ...turn,
        audioPlaybackState: "idle",
        audioProgress: 0,
      }))
    );
  }, []);

  const playAndTrackAudio = useCallback(async (audioBase64: string, turnId: string) => {
    stopAllAudio();
    
    const audio = new Audio(`data:audio/mpeg;base64,${audioBase64}`);
    audioRef.current = audio;
    currentlyPlayingTurnId.current = turnId;
    
    setConversationTurns((current) =>
      current.map((turn) =>
        turn.id === turnId
          ? { ...turn, audioPlaybackState: "playing", audioProgress: 0 }
          : turn
      )
    );

    return new Promise<void>((resolve, reject) => {
      const updateProgress = () => {
        if (audioRef.current && currentlyPlayingTurnId.current === turnId) {
          setConversationTurns((current) =>
            current.map((turn) =>
              turn.id === turnId
                ? { ...turn, audioProgress: audioRef.current!.currentTime, audioDuration: audioRef.current!.duration || 0 }
                : turn
            )
          );
        }
      };

      audioRef.current!.addEventListener("timeupdate", updateProgress);
      
      audioRef.current!.onended = () => {
        audioRef.current!.removeEventListener("timeupdate", updateProgress);
        if (audioProgressIntervalRef.current) {
          window.clearInterval(audioProgressIntervalRef.current);
          audioProgressIntervalRef.current = null;
        }
        if (currentlyPlayingTurnId.current === turnId) {
          currentlyPlayingTurnId.current = null;
        }
        setConversationTurns((current) =>
          current.map((turn) =>
            turn.id === turnId
              ? { ...turn, audioPlaybackState: "idle", audioProgress: 0 }
              : turn
          )
        );
        setMicrophoneState("idle");
        setElapsedSeconds(0);
        resolve();
      };
      
      audioRef.current!.onerror = () => {
        audioRef.current!.removeEventListener("timeupdate", updateProgress);
        if (audioProgressIntervalRef.current) {
          window.clearInterval(audioProgressIntervalRef.current);
          audioProgressIntervalRef.current = null;
        }
        if (currentlyPlayingTurnId.current === turnId) {
          currentlyPlayingTurnId.current = null;
        }
        setConversationTurns((current) =>
          current.map((turn) =>
            turn.id === turnId
              ? { ...turn, audioPlaybackState: "idle", audioProgress: 0 }
              : turn
          )
        );
        setMicrophoneState("idle");
        setElapsedSeconds(0);
        reject(new Error("Audio playback failed"));
      };
      
      audioRef.current!.play().catch((error) => {
        audioRef.current!.removeEventListener("timeupdate", updateProgress);
        if (currentlyPlayingTurnId.current === turnId) {
          currentlyPlayingTurnId.current = null;
        }
        setConversationTurns((current) =>
          current.map((turn) =>
            turn.id === turnId
              ? { ...turn, audioPlaybackState: "idle", audioProgress: 0 }
              : turn
          )
        );
        setMicrophoneState("idle");
        setElapsedSeconds(0);
        reject(error);
      });
    });
  }, [stopAllAudio]);

  const handlePlayPause = useCallback((turnId: string) => {
    const turn = conversationTurns.find((t) => t.id === turnId);
    if (!turn || !turn.audioBase64) return;

    if (turn.audioPlaybackState === "playing") {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (audioProgressIntervalRef.current) {
        window.clearInterval(audioProgressIntervalRef.current);
        audioProgressIntervalRef.current = null;
      }
      setConversationTurns((current) =>
        current.map((t) =>
          t.id === turnId ? { ...t, audioPlaybackState: "paused" } : t
        )
      );
    } else {
      if (currentlyPlayingTurnId.current && currentlyPlayingTurnId.current !== turnId) {
        stopAllAudio();
      }
      setMicrophoneState("playing");
      void playAndTrackAudio(turn.audioBase64, turnId).catch(() => {
        setPlaybackError("Audio playback was blocked. Tap the play button again or check your device volume.");
      });
    }
  }, [conversationTurns, stopAllAudio, playAndTrackAudio]);

  const cancelActiveWork = useCallback(() => {
    const logger = createLogger("MICROPHONE");
    const sessionId = recordingSessionIdRef.current;
    requestControllerRef.current?.abort();
    requestControllerRef.current = null;
    voiceSocketRef.current?.cancelTurn();

    const recorder = mediaRecorderRef.current;
    if (recorder?.state === "recording") {
      discardRecordingRef.current = true;
      logMicrophone(logger, "RECORDING_STOP", { reason: "user_cancel", sessionId });
      recorder.stop();
      return;
    }

    recorder?.stream.getTracks().forEach((track: MediaStreamTrack) => track.stop());
    logMicrophone(logger, "RECORDING_STOP", { reason: "user_cancel_tracks_stopped", sessionId });
    mediaRecorderRef.current = null;
    setMicrophoneState("idle");
    setElapsedSeconds(0);
  }, []);

  const resetConversationUi = useCallback(() => {
    cancelActiveWork();
    stopAllAudio();
    setConversationTurns([]);
    setPlaybackError("");
    setDetectedLanguage(null);
    setManualLanguageOverride(null);
  }, [cancelActiveWork, stopAllAudio]);

  const updateLanguage = useCallback((speaker: "a" | "b", languageCode: string) => {
    setProfiles((current) => ({
      ...current,
      [speaker]: changeProfileLanguage(current[speaker], languageCode),
    }));
    resetConversationUi();
  }, [resetConversationUi]);

  const swapLanguages = useCallback(() => {
    setProfiles((current) => ({
      a: { ...current.b, speakerId: "a" as const },
      b: { ...current.a, speakerId: "b" as const },
    }));
    resetConversationUi();
  }, [resetConversationUi]);

  const updateProfile = useCallback((speaker: "a" | "b", updater: (profile: RegionalProfile) => RegionalProfile) => {
    setProfiles((current) => ({
      ...current,
      [speaker]: updater(current[speaker]),
    }));
  }, []);

  const handleDialectChange = useCallback((speaker: "a" | "b", dialect: string) => {
    updateProfile(speaker, (profile) => selectProfileDialect(profile, dialect));
  }, [updateProfile]);

  const handleStyleChange = useCallback((speaker: "a" | "b", style: SpeakingStyle) => {
    updateProfile(speaker, (profile) => ({ ...profile, speakingStyle: style }));
  }, [updateProfile]);

  const handleToggleSlang = useCallback((speaker: "a" | "b") => {
    updateProfile(speaker, (profile) => ({ ...profile, regionalSlang: !profile.regionalSlang }));
  }, [updateProfile]);

  const canTranslate = useCallback((sourceLang: string, targetLang: string) => (
    Boolean(voiceCapabilities?.ready && voiceCapabilities.supported_pairs.some((pair) => (
      (pair.source_lang === sourceLang && pair.target_lang === targetLang) ||
      (pair.source_lang === targetLang && pair.target_lang === sourceLang)
    )))
  ), [voiceCapabilities]);

  const submitRecordedTurn = useCallback(async (audio: Blob) => {
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const turnId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const currentSourceLang = detectedLanguage === "te" ? speakerALanguage : 
      detectedLanguage === "hi" ? speakerBLanguage : speakerALanguage;
    const currentTargetLang = detectedLanguage === "te" ? speakerBLanguage : 
      detectedLanguage === "hi" ? speakerALanguage : speakerBLanguage;
    const currentProfile = detectedLanguage === "te" ? profiles.a : 
      detectedLanguage === "hi" ? profiles.b : profiles.a;
    const regional = buildDialectContext(currentProfile);

    const optimisticTurn: ConversationTurn = {
      id: turnId,
      timestamp: formatTurnTime(),
      latencyMs: 0,
      isSimulated: false,
      modeMessage: "",
      detectedLanguage: detectedLanguage || "te",
      sourceLanguage: currentSourceLang,
      sourceText: "",
      targetLanguage: currentTargetLang,
      translatedText: "",
      audioBase64: "",
      audioPlaybackState: "idle",
      audioDuration: 0,
      audioProgress: 0,
      status: "pending",
      sourceDialect: regional.sourceDialect,
      speakingStyle: regional.speakingStyle,
      regionalSlang: regional.regionalSlang,
    };

    setConversationTurns((current) => [...current, optimisticTurn]);
    setPendingTurn({
      sourceLanguage: currentSourceLang,
      targetLanguage: currentTargetLang,
      transcript: "",
      translation: "",
      audioBase64: "",
      isSimulated: false,
      modeMessage: "",
      latencyMs: 0,
      turnId,
      sourceDialect: regional.sourceDialect,
      speakingStyle: regional.speakingStyle,
      regionalSlang: regional.regionalSlang,
    });

    try {
      const result = await translateVoiceTurn({
        audio,
        dialectHint: regional.sourceDialect || currentSourceLang.regionalProfile,
        filename: `sindhi-voice-${turnId}.webm`,
        signal: controller.signal,
        sourceLanguage: currentSourceLang.code,
        targetLanguage: currentTargetLang.code,
        sourceDialect: regional.sourceDialect,
        speakingStyle: regional.speakingStyle,
        regionalSlang: regional.regionalSlang,
      });

      if (controller.signal.aborted || disposedRef.current) return;

      const finalDetectedLang = result.source_lang as "te" | "hi";
      const finalSourceLang = finalDetectedLang === "te" ? speakerALanguage : speakerBLanguage;
      const finalTargetLang = finalDetectedLang === "te" ? speakerBLanguage : speakerALanguage;

      setConversationTurns((current) => {
        const existingIndex = current.findIndex((t) => t.id === turnId);
        if (existingIndex >= 0) {
          const updated = [...current];
          updated[existingIndex] = {
            ...updated[existingIndex],
            detectedLanguage: finalDetectedLang,
            sourceLanguage: finalSourceLang,
            sourceText: result.transcript,
            targetLanguage: finalTargetLang,
            translatedText: result.translated_text,
            audioBase64: result.audio_base64,
            audioPlaybackState: "idle",
            audioDuration: 0,
            audioProgress: 0,
            status: "completed",
            latencyMs: result.latency.total_ms,
            isSimulated: result.simulated,
            modeMessage: result.message,
          };
          return updated;
        }
        return current;
      });

      if (!result.simulated && result.audio_base64) {
        void playAndTrackAudio(result.audio_base64, turnId).catch(() => {
          if (!disposedRef.current) setPlaybackError("Translation is ready. Use the play button if automatic audio is blocked by your browser.");
        });
      }
    } catch (error) {
      if (controller.signal.aborted || disposedRef.current) return;

      setConversationTurns((current) => {
        const existingIndex = current.findIndex((t) => t.id === turnId);
        if (existingIndex >= 0) {
          const updated = [...current];
          updated[existingIndex] = {
            ...updated[existingIndex],
            status: "error",
            errorMessage: getVoiceServiceError(error) || "We could not process this voice turn. Please try again.",
          };
          return updated;
        }
        return current;
      });

      setMicrophoneState("error");
      setPlaybackError(getVoiceServiceError(error) || "We could not process this voice turn. Please try again.");
    } finally {
      if (requestControllerRef.current === controller) requestControllerRef.current = null;
      setPendingTurn(null);
    }
  }, [detectedLanguage, speakerALanguage, speakerBLanguage, profiles, playAndTrackAudio]);

  const startRecording = useCallback(async () => {
    const logger = createLogger("MICROPHONE");
    const sessionId = ++recordingSessionIdRef.current;
    disposedRef.current = false;
    discardRecordingRef.current = false;
    
    // Enable WebSocket connection on first recording attempt
    setShouldConnect(true);
    
    logMicrophone(logger, "RECORDING_START", { 
      action: "permission_check_start", 
      sessionId 
    });
    
    if (isProcessing) {
      logMicrophone(logger, "RECORDING_ERROR", { reason: "conversation_busy", sessionId });
      return;
    }

    if (!voiceCapabilities) {
      setMicrophoneState("error");
      setPlaybackError(capabilityError || "Checking whether the local voice service is ready.");
      return;
    }

    if (!voiceCapabilities.ready) {
      setMicrophoneState("error");
      setPlaybackError(capabilityError || "The local voice service is not configured yet.");
      return;
    }

    if (!canTranslate(speakerALanguage.code, speakerBLanguage.code)) {
      setMicrophoneState("error");
      setPlaybackError("Live voice currently supports the Telugu ↔ Hindi pair. The other listed languages remain available to select for upcoming support.");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicrophoneState("error");
      setPlaybackError("This browser does not provide microphone recording. Use a current browser over HTTPS or localhost.");
      logMicrophone(logger, "RECORDING_ERROR", { reason: "no_media_devices_or_mediarecorder", sessionId });
      return;
    }

    const permission = await checkMicrophonePermission();
    if (!permission.allowed) {
      setMicrophoneState("error");
      setPlaybackError(permission.error);
      logMicrophone(logger, "PERMISSION_DENIED", { sessionId });
      return;
    }

    logMicrophone(logger, "PERMISSION_GRANTED", { sessionId });

    discardRecordingRef.current = false;
    setPlaybackError("");
    setMicrophoneState("requesting");
    setElapsedSeconds(0);
    setDetectedLanguage(null);
    setManualLanguageOverride(null);

    try {
      const stream = await getUserMediaWithTimeout(
        { audio: { autoGainControl: true, echoCancellation: true, noiseSuppression: true } },
        10000,
      );

      if (disposedRef.current || discardRecordingRef.current) {
        stream.getTracks().forEach((track: MediaStreamTrack) => track.stop());
        logMicrophone(logger, "RECORDING_STOP", { reason: "disposed_or_discarded", sessionId });
        return;
      }

      logMicrophone(logger, "RECORDING_START", { 
        action: "stream_acquired",
        sessionId,
        trackCount: stream.getTracks().length,
        trackSettings: stream.getTracks().map((t: MediaStreamTrack) => t.getSettings())
      });

      const preferredMimeType = getRecordingMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = preferredMimeType
          ? new MediaRecorder(stream, { mimeType: preferredMimeType })
          : new MediaRecorder(stream);
        logMicrophone(logger, "RECORDING_START", { 
          action: "mediarecorder_initialized",
          sessionId,
          mimeType: recorder.mimeType,
          state: recorder.state 
        });
      } catch {
        stream.getTracks().forEach((track) => track.stop());
        logMicrophone(logger, "RECORDING_ERROR", { reason: "mediarecorder_init_failed", sessionId });
        throw new Error("Unable to initialize the microphone recorder. Please try again.");
      }
      const audioChunks: BlobPart[] = [];
      let chunkCount = 0;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data);
          chunkCount++;
          if (chunkCount % 50 === 0) {
            logMicrophone(logger, "AUDIO_CHUNK_RECEIVED", { 
              sessionId,
              chunksReceived: chunkCount,
              currentSize: event.data.size 
            });
          }
        }
      };

      recorder.onerror = (event) => {
        if (disposedRef.current) return;
        setMicrophoneState("error");
        setPlaybackError("The microphone recorder stopped unexpectedly. Please try again.");
        logMicrophone(logger, "RECORDING_ERROR", { reason: "recorder_error", sessionId, error: event.error });
      };

      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((track: MediaStreamTrack) => track.stop());
        logMicrophone(logger, "TRACKS_STOPPED", { sessionId, trackCount: recorder.stream.getTracks().length });
        
        if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;

        if (discardRecordingRef.current || disposedRef.current) {
          discardRecordingRef.current = false;
          logMicrophone(logger, "RECORDING_STOP", { reason: "discarded_or_disposed", sessionId });
          setMicrophoneState("idle");
          setElapsedSeconds(0);
          return;
        }

        const recording = new Blob(audioChunks, { type: recorder.mimeType || preferredMimeType || "audio/webm" });
        logMicrophone(logger, "BLOB_CREATED", { 
          sessionId,
          blobSize: recording.size,
          mimeType: recording.type,
          chunkCount: audioChunks.length
        });
        
        if (!recording.size) {
          setMicrophoneState("error");
          setPlaybackError("No audio was captured. Please try again and speak after recording starts.");
          logMicrophone(logger, "RECORDING_ERROR", { reason: "empty_recording", sessionId });
          return;
        }

        setMicrophoneState("processing");
        void submitRecordedTurn(recording);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(100);
      logMicrophone(logger, "RECORDING_ACTIVE", { sessionId, interval: 100 });
      setMicrophoneState("recording");
      setElapsedSeconds(0);
    } catch (error) {
      if (disposedRef.current) return;
      setMicrophoneState("idle");
      setElapsedSeconds(0);

      let errorMessage = "We could not process this voice turn. Please try again.";
      if (error instanceof Error) {
        const name = error.name;
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          errorMessage =
            "Microphone access was denied. Please allow microphone access in your browser settings and try again.";
        } else if (name === "NotFoundError") {
          errorMessage =
            "No microphone was found. Please connect a microphone and try again.";
        } else if (name === "NotReadableError") {
          errorMessage =
            "The microphone could not be accessed. It may be in use by another application.";
        } else if (name === "OverconstrainedError") {
          errorMessage =
            "The microphone does not meet the required audio constraints. Please try again.";
        } else if (error.message.includes("timed out")) {
          errorMessage = error.message;
        } else {
          errorMessage = error.message;
        }
      }

      setMicrophoneState("error");
      setPlaybackError(errorMessage);
      logMicrophone(logger, "RECORDING_ERROR", { reason: "exception", sessionId, error: errorMessage });
    }
  }, [isProcessing, voiceCapabilities, capabilityError, canTranslate, speakerALanguage, speakerBLanguage, submitRecordedTurn]);

  const stopRecording = useCallback(() => {
    const logger = createLogger("MICROPHONE");
    const sessionId = recordingSessionIdRef.current;
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== "recording") {
      logMicrophone(logger, "RECORDING_ERROR", { reason: "no_recorder_or_not_recording", sessionId, state: recorder?.state });
      return;
    }

    setMicrophoneState("processing");
    logMicrophone(logger, "USER_STOP_REQUEST", { sessionId });
    logMicrophone(logger, "RECORDING_STOP", { reason: "user_stop", sessionId });
    recorder.stop();
  }, []);

  const handleMicrophone = useCallback(() => {
    if (microphoneState === "recording") {
      stopRecording();
      return;
    }

    if (microphoneState === "requesting" || isProcessing) return;
    void startRecording();
  }, [microphoneState, isProcessing, startRecording, stopRecording]);

  const retryMicrophone = useCallback(() => {
    setMicrophoneState("idle");
    setElapsedSeconds(0);
    setPlaybackError("");
  }, []);

  const confirmClearConversation = useCallback(() => {
    setShowClearConfirm(false);
    resetConversationUi();
  }, [resetConversationUi]);

  const cancelClearConversation = useCallback(() => {
    setShowClearConfirm(false);
  }, []);

  const endConversation = useCallback(() => {
    if (window.confirm("End this conversation and return to Sindhi Voice?")) {
      cancelActiveWork();
      onExitWorkspace();
    }
  }, [cancelActiveWork, onExitWorkspace]);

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
              aria-label="Language settings"
              className="grid size-9 place-items-center rounded-full border-0 bg-surface-container text-on-surface-variant transition-all hover:-translate-y-0.5 hover:bg-surface-container-high hover:text-on-surface"
              onClick={() => setShowLanguageSettings(true)}
              type="button"
            >
              <Icon name="tune" size={18} />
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
              One microphone. Two languages. Natural conversation.
            </h1>
            <p className="mb-0 mt-3 max-w-xl text-[13px] font-medium leading-[1.65] text-on-surface-variant sm:text-sm">
              Tap the microphone and speak. Sindhi Voice detects the language, translates, and plays the response.
            </p>
          </div>
          <button
            aria-label="Swap languages"
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-card-border bg-surface-container-lowest px-4 text-[10px] font-extrabold text-primary shadow-sm transition-all hover:-translate-y-0.5 hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
            disabled={isProcessing}
            onClick={swapLanguages}
            type="button"
          >
            <Icon name="swap_horiz" size={18} />
            <span>Swap</span>
          </button>
        </section>

        <section
          aria-live="polite"
          className={`mt-7 flex items-start gap-3 rounded-2xl border border-card-border px-4 py-3 sm:items-center ${
            microphoneState === "idle" ? "bg-surface-container-low/70" : 
            microphoneState === "recording" ? "bg-error/5 border-error/20" :
            microphoneState === "processing" ? "bg-primary/5 border-primary/20" :
            microphoneState === "playing" ? "bg-secondary/5 border-secondary/20" :
            "bg-surface-container"
          }`}
        >
          <span
            aria-hidden="true"
            className={`mt-1 size-2.5 shrink-0 rounded-full sm:mt-0 ${
              microphoneState === "recording"
                ? "animate-pulse bg-error shadow-[0_0_0_5px_rgba(186,26,26,0.14)]"
                : microphoneState === "processing"
                  ? "animate-spin border-2 border-primary/20 border-t-primary bg-transparent"
                  : microphoneState === "playing"
                    ? "animate-pulse bg-secondary shadow-[0_0_0_5px_rgba(112,249,219,0.14)]"
                    : microphoneState === "error"
                      ? "bg-error shadow-[0_0_0_5px_rgba(186,26,26,0.12)]"
                      : "bg-primary shadow-[0_0_0_5px_rgba(8,127,112,0.10)]"
            }`}
          />
          <div className="min-w-0">
            <strong className="block text-[11px] font-extrabold text-on-surface">
              {microphoneState === "recording" ? `Recording · ${formatElapsedTime(elapsedSeconds)}` :
               microphoneState === "processing" ? "Processing voice turn…" :
               microphoneState === "playing" ? "Playing translation…" :
               microphoneState === "error" ? "Voice turn needs attention" :
               "Ready to speak"}
            </strong>
            <p className="m-0 mt-0.5 text-[10px] font-medium leading-4 text-on-surface-variant">
              {microphoneState === "idle" ? `Tap microphone to speak in ${speakerALanguage.name} or ${speakerBLanguage.name}` :
               microphoneState === "recording" ? "Tap again to stop recording" :
               microphoneState === "processing" ? "Recognizing, translating, and preparing audio" :
               microphoneState === "playing" ? "Translated audio is playing" :
               microphoneState === "error" ? playbackError || "Tap retry to try again" :
               "Waiting for voice service"}
            </p>
          </div>
          <span className="ml-auto hidden shrink-0 rounded-full bg-surface-container-lowest px-2 py-1 text-[9px] font-bold tracking-[0.03em] text-on-surface-variant sm:inline-flex">
            {voiceCapabilities?.mode === "mock" ? "Mock mode · no Groq calls" : isCurrentPairSupported ? (socketConnected ? "Live Telugu ↔ Hindi · WS connected" : "Live Telugu ↔ Hindi · WS connecting") : voiceCapabilities ? "Pair not enabled yet" : "Connecting voice service"}
          </span>
        </section>

        <section className="mt-6 flex flex-col items-center gap-4" aria-label="Microphone control">
          <div className="relative flex flex-col items-center gap-4">
            <div className="relative flex flex-col items-center gap-3">
              {detectedLanguage && (
                <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-extrabold ${detectedLanguage === "te" ? "bg-primary/10 text-primary" : "bg-primary-container/10 text-on-primary-container"}`}>
                  <Icon name="check_circle" size={14} />
                  <span>Detected: {detectedLanguage === "te" ? speakerALanguage.name : speakerBLanguage.name}</span>
                  {manualLanguageOverride && (
                    <span className="ml-1.5 text-[9px] opacity-70">(manual)</span>
                  )}
                </div>
              )}
              <button
                aria-label={microphoneState === "recording" ? "Stop recording" : microphoneState === "processing" ? "Processing…" : "Start recording"}
                aria-pressed={microphoneState === "recording"}
                className={`relative z-10 grid size-36 place-items-center rounded-full border-0 transition-all duration-200 hover:-translate-y-1 hover:scale-[1.025] disabled:cursor-not-allowed disabled:opacity-50 ${
                  microphoneState === "recording"
                    ? "bg-error text-white shadow-[0_0_0_12px_rgba(186,26,26,0.15),0_20px_40px_rgba(186,26,26,0.25)]"
                    : microphoneState === "processing"
                      ? "bg-primary text-on-primary animate-pulse shadow-[0_0_0_12px_rgba(8,127,112,0.15)]"
                      : microphoneState === "playing"
                        ? "bg-secondary text-on-secondary shadow-[0_0_0_12px_rgba(112,249,219,0.15)]"
                        : microphoneState === "error"
                          ? "bg-error text-white shadow-[0_0_0_12px_rgba(186,26,26,0.15)]"
                          : "bg-primary text-on-primary shadow-[0_16px_30px_rgba(0,100,88,0.25)] hover:bg-primary-container"
                }`}
                disabled={!canRecord}
                onClick={handleMicrophone}
                type="button"
              >
                <Icon name={microphoneState === "recording" ? "mic" : "mic"} size={48} />
                {microphoneState === "recording" && (
                  <span aria-hidden="true" className="absolute -inset-5 -z-10 animate-ping rounded-full border border-error/40" />
                )}
                {microphoneState === "processing" && (
                  <span aria-hidden="true" className="absolute -inset-5 -z-10 animate-ping rounded-full border border-primary/40" />
                )}
              </button>
              <p className={`m-0 text-center text-[11px] font-bold ${microphoneState === "recording" ? "text-error" : microphoneState === "error" ? "text-error" : "text-on-surface-variant"}`}>
                {statusCopy(microphoneState, elapsedSeconds)}
              </p>
            </div>

            {microphoneState === "error" && (
              <button
                className="inline-flex items-center gap-2 rounded-full border-0 bg-error px-4 py-2 text-sm font-extrabold text-white transition-all hover:-translate-y-0.5 hover:bg-error-container"
                onClick={retryMicrophone}
                type="button"
              >
                <Icon name="autorenew" size={18} />
                <span>Retry</span>
              </button>
            )}

            {playbackError && microphoneState !== "error" && (
              <p className="mx-auto max-w-md text-center text-[10px] font-semibold leading-4 text-error" role="alert">
                {playbackError}
              </p>
            )}
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-card-border bg-surface-container-lowest p-5 shadow-[0_10px_28px_rgba(0,83,72,0.055)] sm:p-6" aria-labelledby="transcript-title">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="m-0 text-[10px] font-extrabold uppercase tracking-[0.115em] text-primary">Conversation history</p>
              <h2 className="m-0 mt-1 font-serif text-[23px] font-semibold tracking-[-0.04em] text-on-surface" id="transcript-title">Live transcript</h2>
            </div>
            <button
              className="min-h-8 rounded-full border border-card-border bg-transparent px-3 text-[10px] font-extrabold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
              onClick={() => setShowClearConfirm(true)}
              type="button"
            >
              Clear conversation
            </button>
          </div>

          <div className="mt-5 min-h-40 max-h-[430px] overflow-y-auto rounded-2xl border border-dashed border-primary/20 bg-surface-container-low/45">
            {conversationTurns.length > 0 ? (
              <div className="space-y-3 p-3">
                {conversationTurns.map((turn) => <ConversationMessage turn={turn} onPlayPause={handlePlayPause} key={turn.id} />)}
              </div>
            ) : (
              <div className="mx-auto flex min-h-40 max-w-lg items-center gap-3 p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-container-high text-primary"><Icon name="record_voice_over" size={22} /></span>
                <div>
                  <strong className="block text-[11px] font-extrabold text-on-surface">Your conversation will appear here.</strong>
                  <p className="m-0 mt-1 text-[11px] font-medium leading-5 text-on-surface-variant">Tap the microphone and speak in either language. The translation will appear here.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        <p className="mx-auto mt-4 max-w-3xl text-center text-[10px] font-semibold leading-4 text-on-surface-variant">
          {voiceCapabilities?.mode === "mock"
            ? "Mock mode validates microphone uploads without generating a real transcript, translation, or playback audio."
            : "Live voice uses the connected local speech pipeline when it is running. Telugu ↔ Hindi is enabled today; the remaining scheduled languages are selector-ready for future service support."}
        </p>
      </main>

      {showLanguageSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="language-settings-title"
        >
          <div className="w-full max-w-md">
            <article className="relative rounded-3xl border border-card-border bg-surface-container-lowest p-6 shadow-[0_25px_50px_rgba(0,0,0,0.3)] animate-scale-in">
              <div className="flex items-center justify-between gap-4 mb-6">
                <h3 id="language-settings-title" className="m-0 text-lg font-extrabold text-on-surface">Conversation languages</h3>
                <button
                  aria-label="Close language settings"
                  className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container-low transition-colors"
                  onClick={() => setShowLanguageSettings(false)}
                  type="button"
                >
                  <Icon name="close" size={20} />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">Speaker A language</label>
                  <select
                    className="w-full appearance-none bg-surface-container-lowest border border-card-border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                    value={profiles.a.languageCode}
                    onChange={(e) => updateLanguage("a", e.target.value)}
                  >
                    {SCHEDULED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>{lang.name} — {lang.nativeName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-extrabold uppercase tracking-[0.085em] text-on-surface-variant mb-2">Speaker B language</label>
                  <select
                    className="w-full appearance-none bg-surface-container-lowest border border-card-border rounded-lg px-3 py-2.5 text-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                    value={profiles.b.languageCode}
                    onChange={(e) => updateLanguage("b", e.target.value)}
                  >
                    {SCHEDULED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>{lang.name} — {lang.nativeName}</option>
                    ))}
                  </select>
                </div>
                <div className="pt-2 border-t border-card-border">
                  <button
                    className="w-full min-h-10 items-center justify-center gap-2 rounded-full border border-card-border bg-transparent px-4 text-sm font-extrabold text-primary transition-colors hover:bg-surface-container-low hover:text-on-surface"
                    onClick={swapLanguages}
                    type="button"
                  >
                    <Icon name="swap_horiz" size={18} />
                    <span>Swap languages</span>
                  </button>
                </div>
              </div>
              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowLanguageSettings(false)}
                  className="min-h-10 flex-1 items-center justify-center gap-2 rounded-full border-0 bg-primary px-4 text-sm font-extrabold text-on-primary transition-all hover:-translate-y-0.5 hover:bg-primary-container"
                >
                  <span>Done</span>
                </button>
              </div>
            </article>
          </div>
        </div>
      )}

      {showClearConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="clear-confirm-title"
          aria-describedby="clear-confirm-desc"
        >
          <div className="w-full max-w-sm">
            <article className="relative rounded-3xl border border-card-border bg-surface-container-lowest p-6 shadow-[0_25px_50px_rgba(0,0,0,0.3)] animate-scale-in">
              <div className="mb-4 grid place-items-center">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon name="cancel" size={24} />
                </span>
              </div>
              <div className="text-center">
                <h3 id="clear-confirm-title" className="m-0 text-lg font-extrabold text-on-surface">
                  Clear conversation?
                </h3>
                <p id="clear-confirm-desc" className="m-0 mt-2 text-sm text-on-surface-variant">
                  This will remove all recorded turns, translations, and audio from the conversation history. This action cannot be undone.
                </p>
              </div>
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={cancelClearConversation}
                  className="min-h-10 flex-1 items-center justify-center gap-2 rounded-full border border-card-border bg-transparent px-4 text-sm font-extrabold text-on-surface-variant transition-all hover:bg-surface-container hover:text-on-surface"
                >
                  <Icon name="close" size={18} />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  onClick={confirmClearConversation}
                  className="min-h-10 flex-1 items-center justify-center gap-2 rounded-full border-0 bg-error px-4 text-sm font-extrabold text-on-error transition-all hover:-translate-y-0.5 hover:bg-error-container"
                >
                  <Icon name="cancel" size={18} />
                  <span>Clear all</span>
                </button>
              </div>
            </article>
          </div>
        </div>
      )}

      <RegionalProfileCards
        profiles={profiles}
        onDialectChange={handleDialectChange}
        onStyleChange={handleStyleChange}
        onToggleSlang={handleToggleSlang}
        conversationBusy={isProcessing}
      />
    </div>
  );
}

function ConversationMessage({
  turn,
  onPlayPause,
}: {
  turn: ConversationTurn;
  onPlayPause: (turnId: string) => void;
}) {
  const isTelugu = turn.detectedLanguage === "te";
  const isPlaying = turn.audioPlaybackState === "playing";
  const progressPercent = turn.audioDuration > 0 ? (turn.audioProgress / turn.audioDuration) * 100 : 0;

  return (
    <article className={`rounded-xl border border-card-border bg-surface-container-lowest p-3 ${isTelugu ? "border-l-[3px] border-l-primary" : "border-l-[3px] border-l-primary-container"}`}>
      <div className="flex items-center justify-between gap-3 text-[9px] font-extrabold text-primary">
        <span className="inline-flex items-center gap-1.5">
          <span className={`inline-flex items-center justify-center size-5 rounded-full ${isTelugu ? "bg-primary/10 text-primary" : "bg-primary-container/10 text-on-primary-container"}`}>
            <Icon name="record_voice_over" size={12} />
          </span>
          <span>{isTelugu ? "Telugu → Hindi" : "Hindi → Telugu"}</span>
        </span>
        <time className="text-[8px] font-semibold text-on-surface-variant">{turn.timestamp} · {turn.latencyMs} ms</time>
      </div>
      {turn.isSimulated ? <p className="m-0 mt-2 rounded-lg bg-secondary-container/25 px-2.5 py-1.5 text-[9px] font-extrabold text-on-secondary-container">Simulated response · {turn.modeMessage}</p> : null}
      {turn.status === "error" && (
        <p className="m-0 mt-2 rounded-lg bg-error-container/25 px-2.5 py-1.5 text-[9px] font-extrabold text-on-error-container">Error · {turn.errorMessage}</p>
      )}
      {turn.status === "pending" && (
        <p className="m-0 mt-2 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[9px] font-extrabold text-primary">Processing…</p>
      )}
      <div className="mt-3 space-y-3">
        <div className="rounded-lg bg-surface-container-lowest/75 p-2.5">
          <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Original · {turn.sourceLanguage.name}</span>
          <p className="m-0 mt-1 font-sans text-sm font-semibold leading-5 text-on-surface">{turn.sourceText || "—"}</p>
        </div>
        <div className="rounded-lg bg-surface-container-lowest/75 p-2.5">
          <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Translated · {turn.targetLanguage.name}</span>
          <p className="m-0 mt-1 font-sans text-sm font-semibold leading-5 text-on-surface">{turn.translatedText || "—"}</p>
        </div>
        {turn.audioBase64 && (
          <div className="flex items-center gap-3">
            <button
              className="inline-flex items-center gap-1.5 rounded-full border-0 bg-surface-container-high px-2.5 py-2 text-[8px] font-extrabold text-primary transition-colors hover:bg-secondary-container disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => onPlayPause(turn.id)}
              type="button"
            >
              <Icon name={isPlaying ? "pause" : "volume_up"} size={16} />
              {isPlaying ? "Playing…" : "Play translation"}
            </button>
            <div className="flex-1 min-w-0">
              <div className="h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-75"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[7px] font-semibold text-on-surface-variant mt-0.5">
                <span>{formatAudioTime(turn.audioProgress)}</span>
                <span>{formatAudioTime(turn.audioDuration)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

interface RegionalProfileCardsProps {
  profiles: ProfileMap;
  onDialectChange: (speaker: "a" | "b", dialect: string) => void;
  onStyleChange: (speaker: "a" | "b", style: SpeakingStyle) => void;
  onToggleSlang: (speaker: "a" | "b") => void;
  conversationBusy: boolean;
}

function RegionalProfileCards({ profiles, onDialectChange, onStyleChange, onToggleSlang, conversationBusy }: RegionalProfileCardsProps) {
  const speakerALanguage = findScheduledLanguage(profiles.a.languageCode);
  const speakerBLanguage = findScheduledLanguage(profiles.b.languageCode);
  const dialectOptionsA = dialectOptionsFor(profiles.a.languageCode);
  const dialectOptionsB = dialectOptionsFor(profiles.b.languageCode);

  return (
    <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Regional identity profiles">
      <RegionalProfileCard
        isBlocked={conversationBusy}
        language={speakerALanguage}
        profile={profiles.a}
        dialectOptions={dialectOptionsA}
        onDialectChange={(dialect) => onDialectChange("a", dialect)}
        onStyleChange={(style) => onStyleChange("a", style)}
        onToggleSlang={() => onToggleSlang("a")}
        title="Speaker A Profile"
      />
      <RegionalProfileCard
        isBlocked={conversationBusy}
        language={speakerBLanguage}
        profile={profiles.b}
        dialectOptions={dialectOptionsB}
        onDialectChange={(dialect) => onDialectChange("b", dialect)}
        onStyleChange={(style) => onStyleChange("b", style)}
        onToggleSlang={() => onToggleSlang("b")}
        title="Speaker B Profile"
      />
    </section>
  );
}

interface RegionalProfileCardProps {
  isBlocked: boolean;
  language: ScheduledLanguage;
  profile: RegionalProfile;
  dialectOptions: string[];
  onDialectChange: (dialect: string) => void;
  onStyleChange: (style: SpeakingStyle) => void;
  onToggleSlang: () => void;
  title: string;
}

function RegionalProfileCard({ isBlocked, language, profile, dialectOptions, onDialectChange, onStyleChange, onToggleSlang, title }: RegionalProfileCardProps) {
  return (
    <article className={`relative min-w-0 overflow-hidden rounded-3xl border p-5 shadow-[0_10px_28px_rgba(0,83,72,0.055)] transition-all duration-200 sm:p-7 ${isBlocked ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full px-2 py-1 text-[8px] font-extrabold uppercase tracking-[0.075em] bg-surface-container-high text-primary">{title}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-1 text-[8px] font-extrabold text-primary">
          <Icon name="language" size={12} />
          {language.name}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        <div className="rounded-xl bg-surface-container-lowest/75 p-3">
          <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Selected dialect</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {dialectOptions.map((dialect) => (
              <button
                key={dialect}
                type="button"
                onClick={() => onDialectChange(dialect)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[9px] font-extrabold transition-all ${profile.selectedDialect === dialect ? "bg-primary text-on-primary shadow-[0_0_0_2px_rgba(8,127,112,0.3)]" : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container"}`}
                disabled={isBlocked}
              >
                {profile.selectedDialect === dialect && <Icon name="check" size={12} />}
                {dialect}
              </button>
            ))}
          </div>
          {profile.dialectManuallySet && (
            <p className="m-0 mt-2 text-[9px] font-medium leading-4 text-primary">Manually selected · overrides location suggestions</p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-surface-container-lowest/75 p-3">
            <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Speaking style</span>
            <div className="mt-2 flex gap-2 flex-wrap">
              {["casual", "neutral", "formal"].map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onStyleChange(style as SpeakingStyle)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[9px] font-extrabold transition-all ${profile.speakingStyle === style ? "bg-primary text-on-primary shadow-[0_0_0_2px_rgba(8,127,112,0.3)]" : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container"}`}
                  disabled={isBlocked}
                >
                  {profile.speakingStyle === style && <Icon name="check" size={12} />}
                  {style.charAt(0).toUpperCase() + style.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-lowest/75 p-3">
            <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Regional expressions</span>
            <div className="mt-2 flex items-center gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name={`regional-expr-${title}`}
                  checked={profile.regionalSlang}
                  onChange={onToggleSlang}
                  className="sr-only peer"
                  disabled={isBlocked}
                />
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[9px] font-extrabold transition-all ${profile.regionalSlang ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container"}`}>
                  <Icon name={profile.regionalSlang ? "check" : "cancel"} size={12} />
                  Enabled
                </span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name={`regional-expr-${title}`}
                  checked={!profile.regionalSlang}
                  onChange={onToggleSlang}
                  className="sr-only peer"
                  disabled={isBlocked}
                />
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[9px] font-extrabold transition-all ${!profile.regionalSlang ? "bg-error text-on-error" : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container"}`}>
                  <Icon name={!profile.regionalSlang ? "check" : "cancel"} size={12} />
                  Disabled
                </span>
              </label>
            </div>
          </div>
        </div>

        {profile.currentRegion && (
          <div className="rounded-xl bg-surface-container-highest/50 p-3 border border-primary/10">
            <span className="block text-[8px] font-extrabold uppercase tracking-[0.055em] text-primary">Location context</span>
            <p className="m-0 mt-1 font-sans text-sm font-semibold leading-5 text-on-surface">{profile.currentRegion}</p>
            <p className="m-0 mt-0.5 text-[9px] font-medium leading-4 text-on-surface-variant">Suggested: {profile.suggestedDialect}</p>
          </div>
        )}
      </div>
    </article>
  );
}