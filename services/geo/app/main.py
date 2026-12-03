from fastapi import FastAPI
from fastapi.responses import JSONResponse

from app.db import check_database

app = FastAPI(
    title="TaxTrace-360 Geo Service",
    version="0.1.0",
    description="Spatial and tax pipeline for the Phase 1 prototype.",
)


@app.get("/health")
def health() -> JSONResponse:
    database = check_database()
    status = "ok" if database else "degraded"
    return JSONResponse(
        {"status": status, "service": "geo", "database": database},
        status_code=200 if database else 503,
    )
