"""Transport SMTP simulé : TLS, identité d'expéditeur et erreurs sans secrets."""
from unittest import TestCase
from unittest.mock import patch, MagicMock
import smtplib
from fastapi import HTTPException
from app.core.config import settings
from app.services import mailer


class MailTransportTests(TestCase):
    def test_tls_sender_and_escaped_mail_content(self):
        client = MagicMock()
        client.__enter__.return_value = client
        client.send_message.return_value = {}
        with patch.multiple(settings, SMTP_HOST="smtp.gmail.com", SMTP_PORT=587, SMTP_SECURITY="starttls"), \
             patch.object(mailer.smtplib, "SMTP", return_value=client) as connect:
            mailer.deliver("creator@example.org", "test-secret", "Créateur\nBcc: nobody@example.org", "invitee@example.org",
                           "Invitation\nau projet", "Projet <script>non exécuté</script>", "https://vina.example/#invitation=test", "Rejoindre")
        connect.assert_called_once()
        client.starttls.assert_called_once()
        client.login.assert_called_once_with("creator@example.org", "test-secret")
        message = client.send_message.call_args.args[0]
        self.assertEqual(message["From"].addresses[0].addr_spec, "creator@example.org")
        self.assertIsNone(message["Bcc"])
        self.assertEqual(client.send_message.call_args.kwargs["to_addrs"], ["invitee@example.org"])
        self.assertIn("&lt;script&gt;", message.get_body(preferencelist=("html",)).get_content())
        self.assertNotIn("test-secret", message.as_string())

    def test_authentication_error_is_sanitized(self):
        with patch.object(mailer.smtplib, "SMTP", side_effect=smtplib.SMTPAuthenticationError(535, b"do-not-expose-secret")):
            with self.assertRaises(HTTPException) as error:
                mailer.verify_credentials("creator@example.org", "secret")
        self.assertEqual(error.exception.status_code, 502)
        self.assertNotIn("do-not-expose", str(error.exception.detail))

    def test_only_local_http_or_public_https_links(self):
        for base in ("http://localhost:3000", "http://127.0.0.1:3000", "https://vina.example"):
            with patch.object(settings, "FRONTEND_URL", base):
                self.assertEqual(mailer.action_link("registration", "test-token"), base + "/#registration=test-token")
        for base in ("http://vina.example", "https://u:p@vina.example", "https://vina.example/#foreign"):
            with patch.object(settings, "FRONTEND_URL", base), self.assertRaises(HTTPException):
                mailer.action_link("registration", "test-token")
