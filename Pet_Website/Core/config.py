from pathlib import Path
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # No defaults on purpose: the app refuses to start if these are missing.
    DATABASE_URL: str
    JWT_SECRET: str

    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24
    CORS_ORIGINS: str = "http://localhost:63342,http://127.0.0.1:63342"
    # Where uploaded photos are stored. Relative paths are relative to the project root.
    MEDIA_DIR: str = "media"
    # AI assistant (not switched on yet, see docs/ai-assistant-plan.md). "none" = off.
    AI_PROVIDER: str
    AI_API_KEY: str
    AI_MODEL: str

    # Assistant rate limiting (per authenticated user and per IP address).
    # Set to 0 to disable the respective limiter.
    AI_RATE_USER_MAX: int         # max requests per user per window
    AI_RATE_USER_WINDOW: int     # sliding window in seconds (per user)
    AI_RATE_IP_MAX: int           # max requests per IP per window
    AI_RATE_IP_WINDOW: int        # sliding window in seconds (per IP)

    @property
    def media_path(self) -> Path:
        p = Path(self.MEDIA_DIR)
        return p if p.is_absolute() else Path(__file__).resolve().parent.parent / p

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
