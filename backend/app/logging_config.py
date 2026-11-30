"""
Centralized logging configuration for Sindhi Voice Backend.

Provides structured logging with consistent format:
[TIMESTAMP] [SERVICE] [LEVEL] [MODULE] [REQUEST_ID] MESSAGE
"""

import logging
import sys
import uuid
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

    def __init__(self, service_name: str = "BACKEND"):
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
    service_name: str = "BACKEND",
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
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("uvicorn.error").setLevel(logging.INFO)
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    logging.getLogger("groq").setLevel(logging.WARNING)

    return root_logger


def get_logger(name: str) -> logging.Logger:
    """
    Get a logger for a specific module.

    Args:
        name: Module name (e.g., "API", "VOICE", "ASR", "TRANSLATION", "TTS")

    Returns:
        Logger instance
    """
    return logging.getLogger(name)


def generate_request_id() -> str:
    """Generate a unique request ID."""
    return uuid.uuid4().hex[:12]


def set_request_id(request_id: str) -> None:
    """Set the request ID for the current context."""
    request_id_var.set(request_id)


def clear_request_id() -> None:
    """Clear the request ID from the current context."""
    request_id_var.set(None)


def get_current_request_id() -> Optional[str]:
    """Get the current request ID."""
    return request_id_var.get()


class RequestIdMiddleware:
    """FastAPI middleware to generate and propagate request IDs."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        # Generate or extract request ID
        request_id = None
        headers = dict(scope.get("headers", []))
        if b"x-request-id" in headers:
            request_id = headers[b"x-request-id"].decode()
        else:
            request_id = generate_request_id()

        # Set request ID in context
        token = request_id_var.set(request_id)

        async def send_wrapper(message):
            # Add request ID to response headers
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"x-request-id", request_id.encode()))
                message["headers"] = headers
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            request_id_var.reset(token)


def log_startup_banner(
    logger: logging.Logger,
    service_name: str,
    environment: str,
    mode: str,
    api_url: str,
    ws_url: str,
) -> None:
    """Log a formatted startup banner."""
    border = "=" * 54
    logger.info(border)
    logger.info(f"           SINDHI VOICE — {service_name}")
    logger.info(border)
    logger.info(f"[INFO] Server       : Running")
    logger.info(f"[INFO] Environment  : {environment}")
    logger.info(f"[INFO] Mode         : {mode}")
    logger.info(f"[INFO] API           : {api_url}")
    logger.info(f"[INFO] WebSocket     : {ws_url}")
    logger.info(border)


def log_http_request(
    logger: logging.Logger,
    method: str,
    path: str,
    status_code: int,
    duration_ms: float,
    request_id: Optional[str] = None,
) -> None:
    """Log an HTTP request with consistent format."""
    rid = request_id or get_current_request_id() or "-"
    logger.info(
        "HTTP %s %s -> %d (%.2fms) | req_id=%s",
        method,
        path,
        status_code,
        duration_ms,
        rid,
    )


def log_ws_event(
    logger: logging.Logger,
    event: str,
    connection_id: str,
    details: str = "",
) -> None:
    """Log a WebSocket event."""
    logger.info("WS %s | conn_id=%s %s", event, connection_id, details)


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