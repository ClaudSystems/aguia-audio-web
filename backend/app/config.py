"""Configuração lida das variáveis de ambiente (ficheiro .env na VPS)."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore")

    aguia_env: str = "development"
    aguia_public_origin: str = "http://localhost:5173"
    database_url: str = "sqlite:///./aguia-dev.db"

    # E-mail (recuperação de conta). Sem SMTP_HOST, nada é enviado.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "Águia Audio Recorder <nao-responder@kwanga.cc>"

    # Entrar com Google: Client ID OAuth (tipo "Aplicação Web") da Google Cloud Console.
    # Vazio = botão escondido e /api/auth/google desligado.
    google_client_id: str = ""

    @property
    def is_production(self) -> bool:
        return self.aguia_env == "production"

    @property
    def sqlalchemy_url(self) -> str:
        """Usa o driver psycopg 3 para URLs postgresql:// simples."""
        url = self.database_url
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://"):]
        if url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url[len("postgresql://"):]
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()
