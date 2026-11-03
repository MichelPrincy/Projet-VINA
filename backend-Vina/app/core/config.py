# app/core/config.py
import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
# L'environnement du processus est prioritaire, puis les secrets locaux ignorés par Git.
load_dotenv(BACKEND_DIR / ".env.local")
load_dotenv(BACKEND_DIR / ".env")

class Settings:
    PROJECT_NAME: str = os.getenv("PROJECT_NAME")
    DATABASE_URL: str = os.getenv("DATABASE_URL")
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "")
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "auto")
    AI_API_KEY: str = os.getenv("AI_API_KEY", "")
    AI_BASE_URL: str = os.getenv("AI_BASE_URL", "")
    AI_MODEL: str = os.getenv("AI_MODEL", "")
    AI_TIMEOUT_SECONDS: int = int(os.getenv("AI_TIMEOUT_SECONDS", "60"))
    AI_MAX_TOKENS: int = int(os.getenv("AI_MAX_TOKENS", "4096"))
    AI_MAX_CONTEXT_CHARS: int = int(os.getenv("AI_MAX_CONTEXT_CHARS", "60000"))
    AI_JSON_MODE: bool = os.getenv("AI_JSON_MODE", "false").lower() == "true"
    AI_ALERT_SCAN_SECONDS: int = max(60, int(os.getenv("AI_ALERT_SCAN_SECONDS", "3600")))
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:3000")
    SMTP_HOST: str = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_SECURITY: str = os.getenv("SMTP_SECURITY", "starttls")
    SMTP_USERNAME: str = os.getenv("SMTP_USERNAME", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    MAIL_FROM_NAME: str = os.getenv("MAIL_FROM_NAME", "VINA")
    MAIL_CREDENTIALS_KEY: str = os.getenv("MAIL_CREDENTIALS_KEY", "")
    MAIL_TIMEOUT_SECONDS: int = max(1, min(30, int(os.getenv("MAIL_TIMEOUT_SECONDS", "15"))))
    REGISTRATION_TTL_HOURS: int = max(1, min(72, int(os.getenv("REGISTRATION_TTL_HOURS", "24"))))
    INVITATION_TTL_HOURS: int = max(1, min(720, int(os.getenv("INVITATION_TTL_HOURS", "168"))))
    MAIL_RESEND_SECONDS: int = max(30, int(os.getenv("MAIL_RESEND_SECONDS", "60")))

settings = Settings()
