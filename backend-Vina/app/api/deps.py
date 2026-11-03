# app/api/deps.py
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
import jwt

from app.core.database import get_db
from app.core.security import SECRET_KEY, ALGORITHM
from app.models.user import Utilisateur
from app.schemas.user_schema import TokenData

# Indique à FastAPI d'aller chercher le header "Authorization: Bearer <token>"
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/users/login")


def get_user_from_token(token: str, db: Session) -> Utilisateur:
    """Vérifie un token JWT et retourne l'utilisateur correspondant (HTTP 401 sinon).

    Utilisable aussi hors requêtes HTTP classiques (ex. WebSocket, où le navigateur
    ne peut pas envoyer d'en-tête Authorization : le token passe en paramètre d'URL).
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Impossible de valider les identifiants de connexion.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: int = payload.get("sub")
        if user_id is None:
            raise credentials_exception
        token_data = TokenData(user_id=int(user_id))
    except (jwt.PyJWTError, ValueError):
        raise credentials_exception

    user = db.query(Utilisateur).filter(Utilisateur.id_utilisateur == token_data.user_id).first()
    if user is None:
        raise credentials_exception

    return user


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> Utilisateur:
    """Vérifie le token JWT et retourne l'utilisateur actuellement connecté."""
    return get_user_from_token(token, db)
