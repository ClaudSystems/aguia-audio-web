from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_ok():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.json()["database"] == "ok"


def test_agent_ws_hello_and_ping():
    with client.websocket_connect("/agent/ws") as ws:
        hello = ws.receive_json()
        assert hello["type"] == "hello"
        ws.send_text('{"type": "ping"}')
        assert ws.receive_json() == {"type": "pong"}
