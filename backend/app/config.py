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

    # Assinatura da versão online (App Manager, appmanager.kwanga.cc).
    # Chaves públicas Ed25519 do produto, "kid=chave,kid2=chave" (públicas, não são segredo).
    # Vazio = assinaturas desligadas (o site mostra só o teste de 30 dias).
    am_api: str = "https://appmanager.kwanga.cc/api/v1"
    am_produto: str = "aguia-recorder"
    am_chaves_publicas: str = ""
    # Página da loja do App Manager onde o cliente escolhe mensal ou anual e paga.
    am_loja_url: str = "https://appmanager.kwanga.cc/comprar/aguia-recorder"
    # Segredo partilhado com o App Manager (32+ caracteres): comprar com a conta e activar sem chave.
    # Vazio = desligado.
    am_account_shared_secret: str = ""

    @property
    def chaves_publicas(self) -> dict[str, str]:
        out: dict[str, str] = {}
        for par in self.am_chaves_publicas.split(","):
            kid, _, chave = par.strip().partition("=")
            if kid and chave:
                out[kid.strip()] = chave.strip()
        return out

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
