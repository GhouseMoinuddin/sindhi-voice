import axios from "axios";
import api from "./api";
import { createLogger, getGlobalRequestId, logHttpRequest } from "../utils/logger";

export interface VoiceLanguageCapability {
  code: string;
  name: string;
}

export interface VoiceLanguagePair {
  source_lang: string;
  target_lang: string;
}

export interface VoiceCapabilities {
  configuration_error: string;
  max_audio_bytes: number;
  message: string;
  mode: "mock" | "real";
  ready: boolean;
  supported_languages: VoiceLanguageCapability[];
  supported_pairs: VoiceLanguagePair[];
}

export interface VoiceTranslationResult {
  audio_base64: string;
  latency: {
    asr_ms: number;
    translation_ms: number;
    tts_ms: number;
    total_ms: number;
  };
  message: string;
  mode: "mock" | "real";
  simulated: boolean;
  source_lang: string;
  stages: {
    asr: boolean;
    translation: boolean;
    tts: boolean;
  };
  target_lang: string;
  transcript: string;
  translated_text: string;
  voice: string;
}

const logger = createLogger("VOICE_SERVICE");

export async function getVoiceCapabilities(signal?: AbortSignal): Promise<VoiceCapabilities> {
  const startTime = performance.now();
  const requestId = getGlobalRequestId();

  logger.debug("Fetching voice capabilities", { requestId });

  try {
    const response = await api.get<VoiceCapabilities>("/api/v1/voice/capabilities", { signal });
    const durationMs = performance.now() - startTime;
    logHttpRequest(logger, "GET", "/api/v1/voice/capabilities", response.status, durationMs);

    logger.info(
      "Voice capabilities received",
      { mode: response.data.mode, ready: response.data.ready, requestId }
    );

    return response.data;
  } catch (error) {
    const durationMs = performance.now() - startTime;

    if (axios.isAxiosError(error)) {
      if (error.code === "ERR_CANCELED") {
        // Request was aborted (e.g., StrictMode cleanup, component unmount)
        // Log at debug level since this is expected during React lifecycle
        logger.debug("Voice capabilities request cancelled", { durationMs, requestId });
      } else if (!error.response) {
        logger.error("Voice service unreachable", { requestId });
      } else {
        logHttpRequest(logger, "GET", "/api/v1/voice/capabilities", error.response?.status || 0, durationMs);
        logger.error("Failed to fetch voice capabilities", {
          status: error.response?.status,
          error: error.response?.data?.detail || error.message,
          durationMs,
          requestId,
        });
      }
    } else {
      logger.error("Failed to fetch voice capabilities", {
        error: error instanceof Error ? error.message : String(error),
        durationMs,
        requestId,
      });
    }
    throw error;
  }
}

export async function translateVoiceTurn({
  audio,
  dialectHint,
  filename,
  signal,
  sourceLanguage,
  targetLanguage,
  sourceDialect,
  speakingStyle,
  regionalSlang,
}: {
  audio: Blob;
  dialectHint?: string;
  filename: string;
  signal?: AbortSignal;
  sourceLanguage: string;
  targetLanguage: string;
  sourceDialect?: string;
  speakingStyle?: "casual" | "neutral" | "formal";
  regionalSlang?: boolean;
}): Promise<VoiceTranslationResult> {
  const startTime = performance.now();
  const requestId = getGlobalRequestId();
  const audioSize = audio.size;

  logger.info(
    "Voice translate request",
    { source: sourceLanguage, target: targetLanguage, dialect: sourceDialect || dialectHint || "none", speakingStyle: speakingStyle || "neutral", audioSize, requestId }
  );

  const formData = new FormData();
  formData.append("audio", audio, filename);
  formData.append("source_lang", sourceLanguage);
  formData.append("target_lang", targetLanguage);
  formData.append("dialect_hint", dialectHint ?? "");
  formData.append("source_dialect", sourceDialect ?? "");
  formData.append("speaking_style", speakingStyle ?? "neutral");
  formData.append("regional_slang", regionalSlang === false ? "false" : "true");

  try {
    const response = await api.post<VoiceTranslationResult>("/api/v1/voice/translate", formData, { signal });
    const durationMs = performance.now() - startTime;
    logHttpRequest(logger, "POST", "/api/v1/voice/translate", response.status, durationMs);

    logger.info(
      "Voice translate completed",
      { totalMs: durationMs, asrMs: response.data.latency.asr_ms, translationMs: response.data.latency.translation_ms, ttsMs: response.data.latency.tts_ms, simulated: response.data.simulated, requestId }
    );

    if (response.data.simulated) {
      logger.warn("Mock mode response received", { requestId });
    }

    return response.data;
  } catch (error) {
    const durationMs = performance.now() - startTime;

    if (axios.isAxiosError(error)) {
      if (error.code === "ERR_CANCELED") {
        // Request was aborted (e.g., StrictMode cleanup, component unmount)
        // Log at debug level since this is expected during React lifecycle
        logger.debug("Voice capabilities request cancelled", { durationMs, requestId });
      } else if (!error.response) {
        logger.error("Voice service unreachable", { requestId });
      } else {
        logHttpRequest(logger, "POST", "/api/v1/voice/translate", error.response?.status || 0, durationMs);
        logger.error("Voice translate failed", {
          status: error.response?.status,
          error: error.response?.data?.detail || error.message,
          durationMs,
          requestId,
        });
      }
    } else {
      logger.error("Voice translate failed", {
        error: error instanceof Error ? error.message : String(error),
        durationMs,
        requestId,
      });
    }
    throw error;
  }
}

export function getVoiceServiceError(error: unknown): string {
  if (axios.isAxiosError<{ detail?: string }>(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (error.code === "ERR_CANCELED") return "";
    if (!error.response) return "Sindhi Voice could not reach the local voice service. Start the backend and try again.";
  }

  if (error instanceof Error) return error.message;
  return "We could not process this voice turn. Please try again.";
}

export function playTranslationAudio(audioBase64: string): Promise<void> {
  const logger = createLogger("AUDIO_PLAYBACK");
  const requestId = getGlobalRequestId();

  if (!audioBase64) {
    logger.debug("No audio to play", { requestId });
    return Promise.resolve();
  }

  const startTime = performance.now();

  logger.info("Audio playback started", { requestId, audioSize: audioBase64.length });

  const audio = new Audio(`data:audio/mpeg;base64,${audioBase64}`);

  return new Promise((resolve, reject) => {
    audio.onended = () => {
      const durationMs = performance.now() - startTime;
      logger.info("Audio playback completed", { requestId, durationMs });
      resolve();
    };
    audio.onerror = () => {
      const durationMs = performance.now() - startTime;
      logger.error("Audio playback failed", { requestId, durationMs });
      reject(new Error("Audio playback failed"));
    };
    audio.play().catch((error) => {
      const durationMs = performance.now() - startTime;
      logger.error("Audio playback failed to start", { requestId, error: error.message, durationMs });
      reject(error);
    });
  });
}