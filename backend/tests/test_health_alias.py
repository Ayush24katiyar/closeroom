"""Health check is reachable both under /api/v1 and at the root path for probes."""


async def test_root_health_alias_and_versioned_health(api_client):
    root = await api_client.get("http://test/health")
    assert root.status_code == 200
    assert root.json() == {"status": "ok"}
    assert root.request.url.path == "/health"

    versioned = await api_client.get("http://test/api/v1/health")
    assert versioned.status_code == 200
    assert versioned.json() == {"status": "ok"}
    assert versioned.request.url.path == "/api/v1/health"
