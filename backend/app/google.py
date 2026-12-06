"""Entrar com Google: verificação do ID token (Google Identity Services).

O browser recebe do Google um ID token (JWT assinado por RS256). Aqui confirma-se:
  - a assinatura, com as chaves públicas do Google (em cache);
  - o emissor (accounts.google.com), o público (o nosso GOOGLE_CLIENT_ID) e a validade;
  - que o Google confirmou o e-mail (email_verified).
Só então se aceita o e-mail como confirmado.
"""

import jwt
from fastapi import HTTPException

CHAVES_GOOGLE = "https://www.googleapis.com/oauth2/v3/certs"
EMISSORES = ("accounts.google.com", "https://accounts.google.com")

_jwks: jwt.PyJWKClient | None = None


def _cliente_chaves() -> jwt.PyJWKClient:
    global _jwks
    if _jwks is None:
        _jwks = jwt.PyJWKClient(CHAVES_GOOGLE, cache_keys=True, lifespan=6 * 3600, timeout=10)
    return _jwks


def email_do_google(credencial: str, client_id: str) -> tuple[str, str]:
    """Devolve (email, sub) de um ID token válido do Google; caso contrário 401."""
    erro = HTTPException(401, "Não foi possível confirmar a conta Google. Tente de novo.")
    if not client_id:
        raise HTTPException(503, "Entrar com Google ainda não está configurado.")
    try:
        chave = _cliente_chaves().get_signing_key_from_jwt(credencial)
        dados = jwt.decode(
            credencial,
            chave.key,
            algorithms=["RS256"],
            audience=client_id,
            options={"require": ["exp", "iat", "iss", "aud", "sub", "email"]},
            leeway=60,
        )
    except (jwt.PyJWTError, ValueError):
        raise erro from None
    if dados.get("iss") not in EMISSORES:
        raise erro
    if dados.get("email_verified") is not True:
        raise HTTPException(403, "O Google ainda não confirmou este e-mail.")
    return str(dados["email"]), str(dados["sub"])
