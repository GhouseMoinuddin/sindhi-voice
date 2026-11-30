/**
 * Centralized logging utility for Sindhi Voice Frontend.
 *
 * Provides structured logging with consistent format:
 * [TIMESTAMP] [SERVICE] [LEVEL] [MODULE] [REQUEST_ID] MESSAGE
 */

type LogLevel = "DEBUG" | "INFO" | "WARN" | "ERROR";

interface LogEntry {
  timestamp: string;
  service: string;
  level: LogLevel;
  module: string;
  requestId: string;
  message: string;
  details?: Record<string, unknown>;
}

class FrontendLogger {
  private service: string;
  private module: string;
  private requestId: string;
  private minLevel: LogLevel;

  private static levelOrder: Record<LogLevel, number> = {
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
  };

  constructor(module: string, options?: { requestId?: string; minLevel?: LogLevel }) {
    this.service = "FRONTEND";
    this.module = module;
    this.requestId = options?.requestId || this.generateRequestId();
    this.minLevel = options?.minLevel || (import.meta.env.DEV ? "DEBUG" : "INFO");
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substring(2, 14);
  }

  private shouldLog(level: LogLevel): boolean {
    return FrontendLogger.levelOrder[level] >= FrontendLogger.levelOrder[this.minLevel];
  }

  private formatTimestamp(): string {
    const now = new Date();
    const iso = now.toISOString();
    return iso.replace("T", " ").substring(0, 23); // YYYY-MM-DD HH:MM:SS.mmm
  }

  private log(level: LogLevel, message: string, details?: Record<string, unknown>): void {
    if (!this.shouldLog(level)) return;

    const entry: LogEntry = {
      timestamp: this.formatTimestamp(),
      service: this.service,
      level,
      module: this.module,
      requestId: this.requestId,
      message,
      details,
    };

    const formatted = `[${entry.timestamp}] [${entry.service}] [${entry.level}] [${entry.module}] [${entry.requestId}] ${entry.message}`;

    switch (level) {
      case "DEBUG":
        console.debug(formatted, entry.details || "");
        break;
      case "INFO":
        console.info(formatted, entry.details || "");
        break;
      case "WARN":
        console.warn(formatted, entry.details || "");
        break;
      case "ERROR":
        console.error(formatted, entry.details || "");
        break;
    }
  }

  debug(message: string, details?: Record<string, unknown>): void {
    this.log("DEBUG", message, details);
  }

  info(message: string, details?: Record<string, unknown>): void {
    this.log("INFO", message, details);
  }

  warn(message: string, details?: Record<string, unknown>): void {
    this.log("WARN", message, details);
  }

  error(message: string, details?: Record<string, unknown>): void {
    this.log("ERROR", message, details);
  }

  setRequestId(requestId: string): void {
    this.requestId = requestId;
  }

  getRequestId(): string {
    return this.requestId;
  }

  child(module: string): FrontendLogger {
    const child = new FrontendLogger(module, { requestId: this.requestId, minLevel: this.minLevel });
    return child;
  }
}

// Pre-configured loggers for common modules
export const createLogger = (module: string, requestId?: string): FrontendLogger => {
  return new FrontendLogger(module, { requestId });
};

// Global request ID for end-to-end tracking
let globalRequestId: string | null = null;

export const setGlobalRequestId = (requestId: string): void => {
  globalRequestId = requestId;
};

export const getGlobalRequestId = (): string => {
  if (!globalRequestId) {
    globalRequestId = Math.random().toString(36).substring(2, 14);
  }
  return globalRequestId;
};

export const clearGlobalRequestId = (): void => {
  globalRequestId = null;
};

// Startup banner logging
export const logStartupBanner = (logger: FrontendLogger): void => {
  const border = "=".repeat(54);
  logger.info(border);
  logger.info("           SINDHI VOICE — FRONTEND");
  logger.info(border);
  logger.info("[INFO] Environment  : Development");
  logger.info("[INFO] Mode         : " + (import.meta.env.VITE_API_BASE_URL ? "Real" : "Mock"));
  logger.info("[INFO] API           : " + (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"));
  logger.info("[INFO] WebSocket     : " + (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/^http/, "ws") + "/api/v1/voice/stream");
  logger.info(border);
};

// HTTP request logging
export const logHttpRequest = (
  logger: FrontendLogger,
  method: string,
  path: string,
  status: number,
  durationMs: number,
): void => {
  logger.info(
    `HTTP ${method} ${path} -> ${status} (${durationMs.toFixed(2)}ms)`,
    { method, path, status, durationMs, requestId: logger.getRequestId() }
  );
};

// WebSocket event logging
export const logWsEvent = (
  logger: FrontendLogger,
  event: string,
  connectionId: string,
  details?: string,
): void => {
  logger.info(`WS ${event} | conn_id=${connectionId} ${details || ""}`, {
    event,
    connectionId,
    details,
    requestId: logger.getRequestId(),
  });
};

// Pipeline stage logging (for frontend tracking)
export const logPipelineStage = (
  logger: FrontendLogger,
  stage: string,
  status: string,
  durationMs: number,
  details?: string,
): void => {
  logger.info(
    `PIPELINE ${stage.toUpperCase()} ${status.toUpperCase()} | duration=${durationMs}ms ${details || ""}`,
    { stage, status, durationMs, details, requestId: logger.getRequestId() }
  );
};

// Microphone/recording logging
export const logMicrophone = (
  logger: FrontendLogger,
  action: "PERMISSION_REQUEST" | "PERMISSION_GRANTED" | "PERMISSION_DENIED" | "RECORDING_START" | "RECORDING_STOP" | "RECORDING_ERROR" | "RECORDING_ACTIVE" | "AUDIO_CHUNK_RECEIVED" | "TRACKS_STOPPED" | "BLOB_CREATED" | "USER_STOP_REQUEST",
  details?: Record<string, unknown>,
): void => {
  logger.info(`MICROPHONE ${action}`, { action, ...details, requestId: logger.getRequestId() });
};

// Audio upload/playback logging
export const logAudio = (
  logger: FrontendLogger,
  action: "UPLOAD_START" | "UPLOAD_COMPLETE" | "PLAYBACK_START" | "PLAYBACK_COMPLETE" | "PLAYBACK_ERROR",
  details?: Record<string, unknown>,
): void => {
  logger.info(`AUDIO ${action}`, { action, ...details, requestId: logger.getRequestId() });
};