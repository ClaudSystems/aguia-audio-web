"""Envio de e-mails do site (recuperação de conta) por SMTP.

Funciona com qualquer serviço SMTP (Resend, Brevo, Gmail com senha de app...).
Configuração no .env da VPS: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD,
SMTP_FROM. Sem SMTP_HOST não se envia nada: em desenvolvimento o e-mail é
mostrado no log; em produção só fica um aviso (o link nunca vai para o log).
"""

import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.config import get_settings

log = logging.getLogger("aguia.email")


def email_configurado() -> bool:
    return bool(get_settings().smtp_host)


def enviar_email(para: str, assunto: str, texto: str, html: str | None = None) -> bool:
    cfg = get_settings()
    if not cfg.smtp_host:
        if cfg.is_production:
            log.warning("E-mail não configurado (SMTP_HOST vazio): mensagem '%s' não enviada.", assunto)
        else:
            log.warning("[dev] E-mail para %s: %s\n%s", para, assunto, texto)
        return False

    msg = EmailMessage()
    msg["From"] = cfg.smtp_from
    msg["To"] = para
    msg["Subject"] = assunto
    msg.set_content(texto)
    if html:
        msg.add_alternative(html, subtype="html")

    contexto = ssl.create_default_context()
    try:
        if cfg.smtp_port == 465:
            with smtplib.SMTP_SSL(cfg.smtp_host, cfg.smtp_port, context=contexto, timeout=20) as s:
                if cfg.smtp_user:
                    s.login(cfg.smtp_user, cfg.smtp_password)
                s.send_message(msg)
        else:
            with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=20) as s:
                s.starttls(context=contexto)
                if cfg.smtp_user:
                    s.login(cfg.smtp_user, cfg.smtp_password)
                s.send_message(msg)
    except (OSError, smtplib.SMTPException) as e:
        log.error("Falha ao enviar e-mail '%s': %s", assunto, e)
        return False
    return True
