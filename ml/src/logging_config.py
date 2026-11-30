"""
Centralized logging configuration for Sindhi Voice ML Pipeline.

Provides structured logging with consistent format:
[TIMESTAMP] [SERVICE] [LEVEL] [MODULE] [REQUEST_ID] MESSAGE
"""

import logging
import sys
from contextvars import ContextVar
from typing import Optional

# Context variable to store request ID across async boundaries
request_id_var: ContextVar[Optional[str]] = ContextVar("request_id", default=None)


class RequestIdFilter(logging.Filter):
    """Filter that adds request_id to log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get() or "-"
        return True


class ServiceNameFilter(logging.Filter):
    """Filter that adds service name to log records."""

    def __init__(self, service_name: str = "ML"):
        super().__init__()
        self.service_name = service_name

    def filter(self, record: logging.LogRecord) -> bool:
        record.service = self.service_name
        return True


def create_formatter() -> logging.Formatter:
    """Create the standardized log formatter."""
    return logging.Formatter(
        fmt="[%(asctime)s.%(msecs)03d] [%(service)s] [%(levelname)s] [%(name)s] [%(request_id)s] %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )


def setup_logging(
    level: int = logging.INFO,
    service_name: str = "ML",
    stream: Optional[object] = None,
) -> logging.Logger:
    """
    Configure and return the root logger for the service.

    Args:
        level: Logging level (default: INFO)
        service_name: Service identifier (BACKEND, ML, FRONTEND)
        stream: Output stream (default: sys.stdout)

    Returns:
        Configured root logger
    """
    if stream is None:
        stream = sys.stdout

    root_logger = logging.getLogger()
    root_logger.setLevel(level)

    # Clear existing handlers
    for handler in root_logger.handlers[:]:
        root_logger.removeHandler(handler)

    # Create console handler with formatter
    handler = logging.StreamHandler(stream)
    handler.setLevel(level)
    handler.setFormatter(create_formatter())
    handler.addFilter(RequestIdFilter())
    handler.addFilter(ServiceNameFilter(service_name))

    root_logger.addHandler(handler)

    # Reduce noise from third-party libraries
    logging.getLogger("groq").setLevel(logging.WARNING)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    logging.getLogger("edge_tts").setLevel(logging.WARNING)

    return root_logger


def get_logger(name: str) -> logging.Logger:
    """
    Get a logger for a specific module.

    Args:
        name: Module name (e.g., "ASR", "TRANSLATION", "TTS", "PIPELINE")

    Returns:
        Logger instance
    """
    return logging.getLogger(name)


def set_request_id(request_id: str) -> None:
    """Set the request ID for the current context."""
    request_id_var.set(request_id)


def clear_request_id() -> None:
    """Clear the request ID from the current context."""
    request_id_var.set(None)


def get_current_request_id() -> Optional[str]:
    """Get the current request ID."""
    return request_id_var.get()


def log_pipeline_stage(
    logger: logging.Logger,
    stage: str,
    status: str,
    duration_ms: int,
    request_id: Optional[str] = None,
    details: str = "",
) -> None:
    """Log a pipeline stage completion."""
    rid = request_id or get_current_request_id() or "-"
    logger.info(
        "PIPELINE %s %s | duration=%dms | req_id=%s %s",
        stage.upper(),
        status.upper(),
        duration_ms,
        rid,
        details,
    )


def log_model_call(
    logger: logging.Logger,
    model: str,
    operation: str,
    duration_ms: int,
    request_id: Optional[str] = None,
    success: bool = True,
    error: str = "",
) -> None:
    """Log an external model API call."""
    rid = request_id or get_current_request_id() or "-"
    if success:
        logger.info(
            "MODEL %s %s | duration=%dms | req_id=%s",
            model,
            operation.upper(),
            duration_ms,
            rid,
        )
    else:
        logger.error(
            "MODEL %s %s FAILED | duration=%dms | req_id=%s | error=%s",
            model,
            operation.upper(),
            duration_ms,
            rid,
            error,
        )


def log_audio_validation(
    logger: logging.Logger,
    audio_size: int,
    max_size: int,
    passed: bool,
    request_id: Optional[str] = None,
) -> None:
    """Log audio validation result."""
    rid = request_id or get_current_request_id() or "-"
    if passed:
        logger.debug(
            "AUDIO validation passed | size=%d limit=%d req_id=%s",
            audio_size,
            max_size,
            rid,
        )
    else:
        logger.warning(
            "AUDIO validation failed | size=%d limit=%d req_id=%s",
            audio_size,
            max_size,
            rid,
        )