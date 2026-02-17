import logging
from typing import List
import google.generativeai as genai
from ..core.config import settings

logger = logging.getLogger(__name__)

# Google embedding model — 768 dimensions, free tier
GOOGLE_EMBEDDING_MODEL = "models/text-embedding-004"
GOOGLE_EMBEDDING_DIM = 768


class EmbeddingService:
    def __init__(self):
        self._ready = False

        if settings.GOOGLE_API_KEY:
            genai.configure(api_key=settings.GOOGLE_API_KEY)
            self._ready = True
            logger.info("Embedding service ready (Google text-embedding-004).")
        else:
            logger.warning("GOOGLE_API_KEY not set — embeddings will return empty vectors.")

    def generate_embedding(self, text: str) -> List[float]:
        if not text or not text.strip():
            return []

        if not self._ready:
            logger.warning("No embedding provider available — returning empty embedding")
            return []

        try:
            text = text.replace("\n", " ").strip()
            # Truncate to ~8000 chars to stay within model limits
            if len(text) > 8000:
                text = text[:8000]

            result = genai.embed_content(
                model=GOOGLE_EMBEDDING_MODEL,
                content=text,
                task_type="retrieval_document",
            )
            return result['embedding']
        except Exception as e:
            logger.error(f"Error generating embedding: {e}")
            return []

    def get_dimension(self) -> int:
        return GOOGLE_EMBEDDING_DIM


embedding_service = EmbeddingService()
