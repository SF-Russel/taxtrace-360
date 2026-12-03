from fastapi.testclient import TestClient

from app import main

client = TestClient(main.app)


def test_health_reports_ok_when_database_responds(monkeypatch) -> None:
    monkeypatch.setattr(main, "check_database", lambda: True)

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "geo", "database": True}


def test_health_reports_degraded_when_database_is_down(monkeypatch) -> None:
    monkeypatch.setattr(main, "check_database", lambda: False)

    response = client.get("/health")

    assert response.status_code == 503
    assert response.json()["status"] == "degraded"
