# app/core/security.py
from datetime import datetime, timedelta, timezone
from typing import Optional, Union
import jwt
from passlib.context import CryptContext
from app.core.config import settings

# Configuration Sécurité & JWT
SECRET_KEY = settings.JWT_SECRET_KEY
if len(SECRET_KEY.encode("utf-8")) < 32 or SECRET_KEY.startswith("VOTRE_"):
    raise RuntimeError(
        "JWT_SECRET_KEY doit être définie avec un secret aléatoire d'au moins 32 octets."
    )
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # Expire après 24 heures

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Génère un JWT contenant les informations passées dans 'data'."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt
