"""Tabelas usadas pela app (criadas pelas migrações Alembic, nunca à mão)."""

from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Conta(Base):
    __tablename__ = "contas"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    senha_hash: Mapped[str | None] = mapped_column(String(255))
    email_verificado: Mapped[bool] = mapped_column(Boolean, default=False)
    termos_aceites_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Início do teste Pro de 30 dias do modo browser (um por conta).
    teste_inicio: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    criada_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Sessao(Base):
    __tablename__ = "sessoes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    conta_id: Mapped[int] = mapped_column(ForeignKey("contas.id", ondelete="CASCADE"))
    criada_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Recuperacao(Base):
    """Pedido de nova senha: link de uso único, válido por pouco tempo."""

    __tablename__ = "recuperacoes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    conta_id: Mapped[int] = mapped_column(ForeignKey("contas.id", ondelete="CASCADE"))
    criada_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    usada_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Confirmacao(Base):
    """Confirmação do e-mail da conta: link de uso único enviado no registo."""

    __tablename__ = "confirmacoes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    conta_id: Mapped[int] = mapped_column(ForeignKey("contas.id", ondelete="CASCADE"))
    criada_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    usada_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Assinatura(Base):
    """Licença do App Manager ligada a uma conta (versão online, mensal ou anual).

    A "máquina" no App Manager é a conta: fingerprint = sha256(produto, "conta", id).
    O certificado assinado é verificado aqui no servidor, nunca no browser.
    """

    __tablename__ = "assinaturas"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    conta_id: Mapped[int] = mapped_column(ForeignKey("contas.id", ondelete="CASCADE"), unique=True)
    # A chave é precisa para voltar a ativar depois de pagar uma renovação.
    chave: Mapped[str | None] = mapped_column(String(64))
    ativacao_id: Mapped[str] = mapped_column(String(64))
    certificado: Mapped[str] = mapped_column(String(4096))
    renovar_url: Mapped[str | None] = mapped_column(String(1024))
    ultimo_erro: Mapped[str | None] = mapped_column(String(64))
    atualizada_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CheckoutCodigo(Base):
    """Código de uso único para o App Manager confirmar a conta que está a pagar."""

    __tablename__ = "checkout_codigos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    conta_id: Mapped[int] = mapped_column(ForeignKey("contas.id", ondelete="CASCADE"), index=True)
    codigo_hash: Mapped[str] = mapped_column(String(64), unique=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    usado_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
