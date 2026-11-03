"""Transport Gmail/SMTP TLS : expéditeur authentifié, aucun faux statut d'envoi."""
from email.message import EmailMessage
from email.utils import formataddr
from html import escape
from contextlib import contextmanager
from urllib.parse import urlparse
import ipaddress
import smtplib
import ssl
from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException
from app.core.config import settings
from app.models import UserMailAccount


def credential_cipher():
    try:
        return Fernet(settings.MAIL_CREDENTIALS_KEY.encode())
    except (ValueError, TypeError):
        raise HTTPException(503, "Configurer MAIL_CREDENTIALS_KEY côté serveur pour autoriser les comptes Gmail.") from None


def platform_credentials():
    if not settings.SMTP_USERNAME.strip() or not settings.SMTP_PASSWORD.strip():
        raise HTTPException(503, "Le Gmail VINA n'est pas configuré : renseigner SMTP_USERNAME et SMTP_PASSWORD côté serveur.")
    return settings.SMTP_USERNAME.strip().casefold(), settings.SMTP_PASSWORD.replace(" ", "")


def sender_credentials(db, user):
    account = db.get(UserMailAccount, user.id_utilisateur)
    if account and account.email == user.email.casefold():
        try:
            return account.email, credential_cipher().decrypt(account.encrypted_password.encode()).decode()
        except InvalidToken:
            raise HTTPException(503, "L'autorisation Gmail doit être renouvelée dans la gestion d'équipe.") from None
    if settings.SMTP_USERNAME.strip().casefold() == user.email.casefold() and settings.SMTP_PASSWORD.strip():
        return platform_credentials()
    raise HTTPException(409, "Autorisez votre Gmail dans la gestion d'équipe pour envoyer depuis votre adresse.")


def sender_status(db, user):
    account = db.get(UserMailAccount, user.id_utilisateur)
    saved = bool(account and account.email == user.email.casefold())
    shared = bool(settings.SMTP_PASSWORD.strip() and settings.SMTP_USERNAME.strip().casefold() == user.email.casefold())
    return {"email": user.email, "configured": saved or shared,
            "source": "personal" if saved else "server" if shared else None}


@contextmanager
def connection(email, password):
    if not settings.SMTP_HOST or settings.SMTP_SECURITY not in {"starttls", "ssl"}:
        raise HTTPException(503, "Configuration SMTP TLS manquante ou invalide.")
    try:
        context = ssl.create_default_context()
        if settings.SMTP_SECURITY == "ssl":
            client = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT,
                                      timeout=settings.MAIL_TIMEOUT_SECONDS, context=context)
        else:
            client = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=settings.MAIL_TIMEOUT_SECONDS)
        with client:
            if settings.SMTP_SECURITY == "starttls":
                client.ehlo()
                client.starttls(context=context)
                client.ehlo()
            client.login(email, password)
            yield client
    except smtplib.SMTPAuthenticationError:
        raise HTTPException(502, "Gmail refuse l'autorisation. Vérifiez le mot de passe d'application du compte expéditeur.") from None
    except (smtplib.SMTPException, OSError, ValueError):
        raise HTTPException(502, "Le serveur de messagerie n'a pas accepté l'envoi. Aucune confirmation d'envoi n'a été enregistrée.") from None


def verify_credentials(email, password):
    with connection(email, password):
        pass


def action_link(kind, token):
    base = settings.FRONTEND_URL.rstrip("/")
    parsed = urlparse(base)
    local = parsed.hostname == "localhost"
    try:
        local = local or ipaddress.ip_address(parsed.hostname or "").is_private
    except ValueError:
        pass
    if (not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment
            or parsed.scheme not in {"http", "https"} or (parsed.scheme == "http" and not local)):
        raise HTTPException(503, "FRONTEND_URL doit être une URL HTTPS publique ou une adresse locale de développement.")
    return f"{base}/#{kind}={token}"


def deliver(email, password, name, recipient, subject, body, link, cta):
    message = EmailMessage()
    safe_name = name.replace("\r", " ").replace("\n", " ")
    message["From"] = formataddr((safe_name, email))
    message["To"] = recipient
    message["Reply-To"] = email
    message["Subject"] = subject.replace("\r", " ").replace("\n", " ")[:250]
    message.set_content(f"{body}\n\n{cta} : {link}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.")
    message.add_alternative(f'<html lang="fr"><body><h2>{escape(subject)}</h2><p>{escape(body).replace(chr(10), "<br>")}</p><p><a href="{escape(link, quote=True)}">{escape(cta)}</a></p><p>Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.</p></body></html>', subtype="html")
    with connection(email, password) as client:
        refused = client.send_message(message, from_addr=email, to_addrs=[recipient])
        if refused:
            raise HTTPException(502, "Le destinataire a été refusé par le serveur de messagerie.")
