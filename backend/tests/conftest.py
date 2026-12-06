import os
import tempfile
from pathlib import Path

_DB = Path(tempfile.mkdtemp()) / "teste.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_DB}"
os.environ["AGUIA_PUBLIC_ORIGIN"] = "https://recorder.kwanga.cc"

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402

_BACKEND = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="session", autouse=True)
def _migrar():
    cfg = Config(str(_BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(_BACKEND / "migrations"))
    command.upgrade(cfg, "head")


@pytest.fixture(autouse=True)
def _limpar_tentativas():
    from app import auth

    auth._tentativas.clear()
