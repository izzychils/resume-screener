from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .core.logging_config import setup_logging
from .core.config import settings
import logging

from .api import router

app = FastAPI(title="Resume Screening MVP v2")

# CORS Middleware - allows frontend to call backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

@app.on_event("startup")
def on_startup():
    setup_logging()
    logging.info("Application starting up (v2 - Appwrite + Qdrant)...")

@app.get("/health")
def health_check():
    return {"status": "ok", "version": "v2"}
