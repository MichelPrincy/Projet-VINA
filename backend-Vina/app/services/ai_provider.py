"""Adaptateur HTTP Chat Completions, indépendant du SDK d'un fournisseur."""
import json
import re
import socket
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, build_opener, HTTPRedirectHandler
from fastapi import HTTPException
from app.core.config import settings

PRESETS = {
    "grok": ("https://api.x.ai/v1", "grok-4"),
    "nvidia": ("https://integrate.api.nvidia.com/v1", "meta/llama-3.1-70b-instruct"),
}


def reject_constant(value):
    raise ValueError("Constante JSON non finie interdite")


def configuration():
    provider = settings.AI_PROVIDER.lower()
    provider = {"xai": "grok", "nvidia_nim": "nvidia"}.get(provider, provider)
    key = settings.AI_API_KEY.strip()
    if provider == "auto":
        provider = "nvidia" if key.startswith("nvapi-") else "grok" if key.startswith("xai-") else "custom"
    base, model = PRESETS.get(provider, ("", ""))
    base = (settings.AI_BASE_URL or base).rstrip("/")
    model = settings.AI_MODEL or model
    parsed = urlparse(base)
    valid_url = parsed.scheme == "https" or (
        parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    )
    if (not key or not model or len(model) > 200 or not valid_url or not parsed.hostname
            or parsed.username or parsed.password or parsed.query or parsed.fragment):
        raise HTTPException(503, "Configurer AI_API_KEY, AI_PROVIDER et si nécessaire AI_BASE_URL/AI_MODEL.")
    return key, base, model


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Ne jamais transférer le Bearer vers une redirection fournisseur.
        return None


def complete(messages, output_schema):
    key, base, model = configuration()
    payload = {
        "model": model, "messages": messages, "stream": False,
        "max_tokens": max(128, min(settings.AI_MAX_TOKENS, 16000)),
    }
    if settings.AI_JSON_MODE:
        payload["response_format"] = {"type": "json_object"}
    req = Request(base + "/chat/completions", data=json.dumps(payload).encode(), headers={
        "Authorization": "Bearer " + key, "Content-Type": "application/json",
    }, method="POST")
    try:
        with build_opener(NoRedirect()).open(req, timeout=max(1, min(settings.AI_TIMEOUT_SECONDS, 180))) as response:
            raw = response.read(2_000_001)
        if len(raw) > 2_000_000:
            raise HTTPException(502, "Réponse IA trop volumineuse.")
        data = json.loads(raw)
        choice = data["choices"][0]
        if choice.get("finish_reason") == "length":
            raise HTTPException(502, "Réponse IA tronquée ; réduire la demande ou augmenter AI_MAX_TOKENS.")
        content = choice["message"]["content"]
        if not isinstance(content, str):
            raise ValueError("text expected")
        content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip())
        output = output_schema.model_validate(json.loads(content, parse_constant=reject_constant)).model_dump(mode="json")
        usage = data.get("usage") or {}
        usage = {k: v for k, v in usage.items() if k in {"prompt_tokens", "completion_tokens", "total_tokens"}
                 and type(v) is int and v >= 0}
        return output, usage, model
    except HTTPError as exc:
        exc.close()
        if exc.code in (401, 403):
            raise HTTPException(502, "Clé IA refusée ou modèle non autorisé chez le fournisseur.") from None
        if exc.code == 429:
            raise HTTPException(429, "Quota ou limite de débit du fournisseur IA atteint.") from None
        raise HTTPException(502, f"Fournisseur IA indisponible ou contrat incompatible (HTTP {exc.code}).") from None
    except (TimeoutError, socket.timeout):
        raise HTTPException(504, "Le fournisseur IA a dépassé le délai de réponse.") from None
    except URLError:
        raise HTTPException(502, "Connexion au fournisseur IA impossible.") from None
    except (ValueError, KeyError, IndexError, TypeError):
        raise HTTPException(502, "Réponse IA invalide pour le schéma attendu ; aucune proposition appliquée.") from None
