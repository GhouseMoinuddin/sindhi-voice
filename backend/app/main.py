from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from app.api.v1.api import api_router
from app.logging_config import (
    setup_logging,
    get_logger,
    log_startup_banner,
    generate_request_id,
    set_request_id,
    clear_request_id,
    RequestIdMiddleware,
    log_http_request,
)
import os
import time


# Setup logging early
logger = setup_logging(
    level=int(os.getenv("LOG_LEVEL", "20")),  # INFO=20
    service_name="BACKEND",
)

# Log startup banner
environment = os.getenv("ENVIRONMENT", "Development")
mode = os.getenv("SINDHI_VOICE_MODE", "auto")
api_url = "http://127.0.0.1:8000"
ws_url = "ws://127.0.0.1:8000/api/v1/voice/stream"
log_startup_banner(logger, "BACKEND", environment, mode, api_url, ws_url)


app = FastAPI(
    title="Sindhi Voice API",
    description="Real-time multilingual voice translation API",
    version="1.0.0",
)

# Add request ID middleware
app.add_middleware(RequestIdMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Request-ID"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log HTTP requests with timing."""
    start_time = time.perf_counter()
    request_id = getattr(request.state, "request_id", None) or generate_request_id()
    set_request_id(request_id)

    try:
        response: Response = await call_next(request)
        duration_ms = (time.perf_counter() - start_time) * 1000
        log_http_request(
            logger,
            request.method,
            str(request.url.path),
            response.status_code,
            duration_ms,
            request_id,
        )
        return response
    except Exception as exc:
        duration_ms = (time.perf_counter() - start_time) * 1000
        logger.exception(
            "HTTP %s %s -> 500 (%.2fms) | req_id=%s | error=%s",
            request.method,
            request.url.path,
            duration_ms,
            request_id,
            exc,
        )
        raise
    finally:
        clear_request_id()


app.include_router(api_router, prefix="/api/v1")


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    """Handle HTTP exceptions with consistent JSON error format."""
    if exc.status_code == status.HTTP_404_NOT_FOUND:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content={
                "success": False,
                "error": {
                    "code": "NOT_FOUND",
                    "message": "The requested API endpoint was not found.",
                },
            },
        )
    if exc.status_code == status.HTTP_405_METHOD_NOT_ALLOWED:
        return JSONResponse(
            status_code=status.HTTP_405_METHOD_NOT_ALLOWED,
            content={
                "success": False,
                "error": {
                    "code": "METHOD_NOT_ALLOWED",
                    "message": f"Method {request.method} not allowed for this endpoint.",
                },
            },
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": {
                "code": "HTTP_ERROR",
                "message": exc.detail,
            },
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle validation errors with consistent JSON format."""
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "success": False,
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Request validation failed.",
                "details": exc.errors(),
            },
        },
    )


@app.get("/")
def root():
    return {"message": "welcome to Sindhi Voice API"}


@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "sindhi voice backend"}