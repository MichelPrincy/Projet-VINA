# app/main.py
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.router import api_router
from app.services.scheduler import lifespan
from urllib.parse import urlparse

app = FastAPI(
    lifespan=lifespan,
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="API Backend de gestion de portefeuille de projets (E PREST / ALTIORA CONNECT)"
)


@app.exception_handler(RequestValidationError)
async def validation_error_without_inputs(request, exc):
    # Les erreurs ne doivent jamais recopier mots de passe, liens d'accès ou autorisations Gmail.
    return JSONResponse(status_code=422, content={"detail": [
        {"loc": error["loc"], "msg": error["msg"], "type": error["type"]} for error in exc.errors()
    ]})

# Configuration CORS pour le Frontend React/Vite/Next
origins = [
    "http://localhost:3000",
    "http://localhost:5173",  # Port par défaut de Vite.js
    "http://127.0.0.1:5173",
    "http://192.168.1.67:3000",
]
frontend_origin = urlparse(settings.FRONTEND_URL)
if frontend_origin.scheme in {"http", "https"} and frontend_origin.netloc:
    origins.append(f"{frontend_origin.scheme}://{frontend_origin.netloc}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Inclusion des routes d'API
app.include_router(api_router)

@app.get("/")
def root():
    return {"status": "ok", "message": f"Bienvenue sur l'API {settings.PROJECT_NAME}"}
