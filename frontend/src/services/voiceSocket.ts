export interface SocketConfig {
  sourceLanguage: string;
  targetLanguage: string;
  dialectHint: string;
  sourceDialect?: string;
  speakingStyle?: "casual" | "neutral" | "formal";
  regionalSlang?: boolean;
}

export interface ConnectionInfo {
  connectionId: string;
  mode: "mock" | "real";
  ready: boolean;
  configurationError: string;
  message: string;
  supportedLanguages: Array<{ code: string; name: string }>;
  supportedPairs: Array<{ source_lang: string; target_lang: string }>;
  maxAudioBytes: number;
}

export interface ChunkAck {
  chunkIndex: number;
  totalBytesReceived: number;
  message: string;
}

export interface TranscriptionResult {
  transcript: string;
  language: string;
  asrMs: number;
}

export interface TranslationResult {
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  translationMs: number;
}

export interface GeneratedAudioResult {
  audioBase64: string;
  voice: string;
  ttsMs: number;
  totalMs: number;
  stages: {
    asr: boolean;
    translation: boolean;
    tts: boolean;
  };
}

export interface SimulatedResponse {
  audioBase64: string;
  transcript: string;
  translatedText: string;
  message: string;
  latency: {
    asr_ms: number;
    translation_ms: number;
    tts_ms: number;
    total_ms: number;
  };
  mode: "mock";
  simulated: boolean;
  sourceLang: string;
  targetLang: string;
  voice: string;
  stages: {
    asr: boolean;
    translation: boolean;
    tts: boolean;
  };
}

export interface VoiceSocketError {
  code: string;
  message: string;
  recoverable: boolean;
}

export interface VoiceSocketCallbacks {
  onOpen?: (info: ConnectionInfo) => void;
  onChunkAck?: (ack: ChunkAck) => void;
  onTranscription?: (result: TranscriptionResult) => void;
  onTranslation?: (result: TranslationResult) => void;
  onAudio?: (result: GeneratedAudioResult) => void;
  onSimulated?: (result: SimulatedResponse) => void;
  onError?: (error: VoiceSocketError) => void;
  onClose?: () => void;
}

type ServerMessage =
  | { type: "connection_established"; connection_id: string; mode: "mock" | "real"; ready: boolean; configuration_error: string; message: string; supported_languages: Array<{ code: string; name: string }>; supported_pairs: Array<{ source_lang: string; target_lang: string }>; max_audio_bytes: number }
  | { type: "audio_chunk_received"; chunk_index: number; total_bytes_received: number; message: string }
  | { type: "transcription_result"; transcript: string; language: string; asr_ms: number }
  | { type: "translation_result"; translated_text: string; source_lang: string; target_lang: string; translation_ms: number }
  | { type: "generated_audio"; audio_base64: string; voice: string; tts_ms: number; total_ms: number; stages: { asr: boolean; translation: boolean; tts: boolean } }
  | { type: "simulated_response"; audio_base64: string; transcript: string; translated_text: string; message: string; latency: { asr_ms: number; translation_ms: number; tts_ms: number; total_ms: number }; mode: "mock"; simulated: boolean; source_lang: string; target_lang: string; voice: string; stages: { asr: boolean; translation: boolean; tts: boolean } }
  | { type: "error"; code: string; message: string; recoverable: boolean }
  | { type: "config_acknowledged"; source_lang: string; target_lang: string; dialect_hint: string }
  | { type: "cancelled"; message: string };

import { createLogger, logWsEvent } from "../utils/logger";

export class VoiceSocket {
  private ws: WebSocket | null = null;
  private callbacks: VoiceSocketCallbacks;
  private baseUrl: string;
  private logger = createLogger("VOICE_SOCKET");
  private connectionId: string = "";
  private chunkCount: number = 0;
  private connecting: boolean = false;

  constructor(callbacks: VoiceSocketCallbacks) {
    this.callbacks = callbacks;
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:8000";
    this.baseUrl = apiBaseUrl.replace(/^http/, "ws") + "/api/v1/voice/stream";
  }

  async connect(config: SocketConfig): Promise<void> {
    const params = new URLSearchParams({
      source_lang: config.sourceLanguage,
      target_lang: config.targetLanguage,
      dialect_hint: config.dialectHint,
      source_dialect: config.sourceDialect ?? config.dialectHint,
      speaking_style: config.speakingStyle ?? "neutral",
      regional_slang: config.regionalSlang === false ? "false" : "true",
    });

    const url = `${this.baseUrl}?${params.toString()}`;

    this.logger.debug("WebSocket connecting", { url, config });
    this.connecting = true;

    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(url);
        this.ws.binaryType = "arraybuffer";

        this.ws.onopen = () => {
          this.connecting = false;
          this.logger.info("WebSocket connected", { url });
          resolve();
        };

        this.ws.onmessage = (event) => {
          if (typeof event.data === "string") {
            try {
              const message = JSON.parse(event.data) as ServerMessage;
              this.handleServerMessage(message);
            } catch {
              // Ignore parse errors
            }
          }
        };

        this.ws.onerror = () => {
          this.connecting = false;
          this.logger.error("WebSocket connection error");
          reject(new Error("WebSocket connection failed"));
        };

        this.ws.onclose = (event) => {
          this.logger.info("WebSocket disconnected", { code: event.code, reason: event.reason });
          if (this.connecting) {
            this.connecting = false;
            reject(new Error("WebSocket closed before connection established"));
          }
          this.callbacks.onClose?.();
        };
      } catch (error) {
        this.connecting = false;
        this.logger.error("WebSocket creation failed", { error: error instanceof Error ? error.message : String(error) });
        reject(error);
      }
    });
  }

  private handleServerMessage(message: ServerMessage): void {
    switch (message.type) {
      case "connection_established":
        this.connectionId = message.connection_id;
        this.logger.info("WS connection established", {
          connectionId: message.connection_id,
          mode: message.mode,
          ready: message.ready,
        });
        logWsEvent(this.logger, "CONNECT", message.connection_id, `mode=${message.mode} ready=${message.ready}`);
        this.callbacks.onOpen?.({
          connectionId: message.connection_id,
          mode: message.mode,
          ready: message.ready,
          configurationError: message.configuration_error,
          message: message.message,
          supportedLanguages: message.supported_languages,
          supportedPairs: message.supported_pairs,
          maxAudioBytes: message.max_audio_bytes,
        });
        break;

      case "audio_chunk_received":
        this.chunkCount = message.chunk_index;
        this.logger.debug("WS audio chunk ack", {
          chunkIndex: message.chunk_index,
          totalBytes: message.total_bytes_received,
        });
        logWsEvent(this.logger, "CHUNK_ACK", this.connectionId, `chunk=${message.chunk_index} bytes=${message.total_bytes_received}`);
        this.callbacks.onChunkAck?.({
          chunkIndex: message.chunk_index,
          totalBytesReceived: message.total_bytes_received,
          message: message.message,
        });
        break;

      case "transcription_result":
        this.logger.info("WS transcription received", {
          transcriptLen: message.transcript.length,
          asrMs: message.asr_ms,
        });
        this.callbacks.onTranscription?.({
          transcript: message.transcript,
          language: message.language,
          asrMs: message.asr_ms,
        });
        break;

      case "translation_result":
        this.logger.info("WS translation received", {
          translatedLen: message.translated_text.length,
          translationMs: message.translation_ms,
        });
        this.callbacks.onTranslation?.({
          translatedText: message.translated_text,
          sourceLang: message.source_lang,
          targetLang: message.target_lang,
          translationMs: message.translation_ms,
        });
        break;

      case "generated_audio":
        this.logger.info("WS audio generated", {
          audioSize: message.audio_base64.length,
          ttsMs: message.tts_ms,
          totalMs: message.total_ms,
        });
        this.callbacks.onAudio?.({
          audioBase64: message.audio_base64,
          voice: message.voice,
          ttsMs: message.tts_ms,
          totalMs: message.total_ms,
          stages: message.stages,
        });
        break;

      case "simulated_response":
        this.logger.warn("WS simulated response", {
          mode: message.mode,
          message: message.message,
        });
        this.callbacks.onSimulated?.({
          audioBase64: message.audio_base64,
          transcript: message.transcript,
          translatedText: message.translated_text,
          message: message.message,
          latency: message.latency,
          mode: message.mode,
          simulated: message.simulated,
          sourceLang: message.source_lang,
          targetLang: message.target_lang,
          voice: message.voice,
          stages: message.stages,
        });
        break;

      case "error":
        this.logger.error("WS error", {
          code: message.code,
          message: message.message,
          recoverable: message.recoverable,
        });
        this.callbacks.onError?.({
          code: message.code,
          message: message.message,
          recoverable: message.recoverable,
        });
        break;

      case "config_acknowledged":
        this.logger.debug("WS config acknowledged", {
          sourceLang: message.source_lang,
          targetLang: message.target_lang,
        });
        break;

      case "cancelled":
        this.logger.info("WS cancelled", { message: message.message });
        break;
    }
  }

  sendAudioChunk(chunk: ArrayBuffer): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(chunk);
      this.logger.debug("WS audio chunk sent", { chunkSize: chunk.byteLength });
    }
  }

  sendConfig(config: { sourceLanguage: string; targetLanguage: string; dialectHint?: string; sourceDialect?: string; speakingStyle?: "casual" | "neutral" | "formal"; regionalSlang?: boolean }): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      const payload = {
        type: "config",
        source_lang: config.sourceLanguage,
        target_lang: config.targetLanguage,
        dialect_hint: config.dialectHint ?? "",
        source_dialect: config.sourceDialect ?? config.dialectHint ?? "",
        speaking_style: config.speakingStyle ?? "neutral",
        regional_slang: config.regionalSlang === false ? false : true,
      };
      this.ws.send(JSON.stringify(payload));
      this.logger.debug("WS config sent", payload);
    }
  }

  sendEndOfAudio(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "end_of_audio" }));
      this.logger.info("WS end_of_audio sent", { chunksSent: this.chunkCount });
      logWsEvent(this.logger, "END_OF_AUDIO", this.connectionId, `chunks=${this.chunkCount}`);
    }
  }

  sendCancel(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "cancel" }));
      this.logger.info("WS cancel sent");
      logWsEvent(this.logger, "CANCEL", this.connectionId);
    }
  }

  cancelTurn(): void {
    this.sendCancel();
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.logger.info("WebSocket disconnected by client");
    }
  }

  get readyState(): number {
    return this.ws?.readyState ?? WebSocket.CLOSED;
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  getConnectionId(): string {
    return this.connectionId;
  }
}