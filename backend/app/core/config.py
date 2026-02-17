import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    # Appwrite
    APPWRITE_ENDPOINT: str = os.getenv("APPWRITE_ENDPOINT", "https://cloud.appwrite.io/v1")
    APPWRITE_PROJECT_ID: str = os.getenv("APPWRITE_PROJECT_ID", "")
    APPWRITE_API_KEY: str = os.getenv("APPWRITE_API_KEY", "")
    
    # Google / Gemini
    GOOGLE_API_KEY: str = os.getenv("GOOGLE_API_KEY", "")
    
    # Qdrant
    QDRANT_URL: str = os.getenv("QDRANT_URL", "http://localhost:6333")
    QDRANT_API_KEY: str = os.getenv("QDRANT_API_KEY", "")

    # Redis
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    # Embeddings
    EMBEDDING_PROVIDER: str = os.getenv("EMBEDDING_PROVIDER", "mock")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")

    # Worker
    WORKER_CONCURRENCY: int = int(os.getenv("WORKER_CONCURRENCY", "4"))

    # Uploads
    MAX_RESUME_FILE_SIZE_MB: int = int(os.getenv("MAX_RESUME_FILE_SIZE_MB", "10"))
    ALLOWED_RESUME_TYPES: list = os.getenv("ALLOWED_RESUME_TYPES", "pdf,docx,txt").split(",")
    
    # CORS
    CORS_ORIGINS: list = os.getenv(
        "CORS_ORIGINS", 
        "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173"
    ).split(",")
    
    # Collections (Hardcoded or could be envs)
    DATABASE_ID: str = os.getenv("APPWRITE_DATABASE_ID", "default")
    JOBS_COLLECTION_ID: str = os.getenv("APPWRITE_JOBS_COLLECTION_ID", "jobs")
    CANDIDATES_COLLECTION_ID: str = os.getenv("APPWRITE_CANDIDATES_COLLECTION_ID", "candidates")
    APPLICATIONS_COLLECTION_ID: str = os.getenv("APPWRITE_APPLICATIONS_COLLECTION_ID", "applications")
    RESUMES_BUCKET_ID: str = os.getenv("APPWRITE_RESUMES_BUCKET_ID", "resumes")


settings = Settings()
