"""Inscriptions différées, invitations consenties et autorisations d'envoi chiffrées."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from app.core.database import Base


def now():
    return datetime.now(timezone.utc)


class ProjectInvitation(Base):
    __tablename__ = "project_invitations"
    id = Column(Integer, primary_key=True)
    id_projet = Column(Integer, ForeignKey("projet.id_projet", ondelete="CASCADE"), nullable=False, index=True)
    email = Column(String(255), nullable=False)
    token_hash = Column(String(64), unique=True, nullable=False)
    status = Column(String(20), nullable=False, default="pending")
    privilege = Column(String(10), nullable=False, default="viewer")
    invited_by = Column(Integer, ForeignKey("utilisateur.id_utilisateur", ondelete="CASCADE"), nullable=False)
    accepted_by = Column(Integer, ForeignKey("utilisateur.id_utilisateur", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=now)
    sent_at = Column(DateTime(timezone=True), nullable=False, default=now)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    accepted_at = Column(DateTime(timezone=True), nullable=True)


class RegistrationRequest(Base):
    __tablename__ = "registration_requests"
    id = Column(Integer, primary_key=True)
    email = Column(String(255), unique=True, nullable=False)
    username = Column(String(150), nullable=False)
    username_key = Column(String(150), nullable=False)
    password_hash = Column(String(255), nullable=True)
    token_hash = Column(String(64), unique=True, nullable=False)
    invitation_id = Column(Integer, ForeignKey("project_invitations.id", ondelete="SET NULL"), nullable=True)
    invitation_hash = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=now)
    sent_at = Column(DateTime(timezone=True), nullable=False, default=now)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    consumed_at = Column(DateTime(timezone=True), nullable=True)


class UserMailAccount(Base):
    __tablename__ = "user_mail_accounts"
    user_id = Column(Integer, ForeignKey("utilisateur.id_utilisateur", ondelete="CASCADE"), primary_key=True)
    email = Column(String(255), nullable=False)
    encrypted_password = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=now)


class MailEvent(Base):
    __tablename__ = "mail_events"
    id = Column(Integer, primary_key=True)
    purpose = Column(String(30), nullable=False)
    recipient_hash = Column(String(64), nullable=False, index=True)
    actor_hash = Column(String(64), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=now)
