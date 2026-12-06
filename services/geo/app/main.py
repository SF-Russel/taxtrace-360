from decimal import Decimal
from typing import Any

import psycopg
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.db import check_database
from app.pipeline import connect, evaluate_detection
from app.tax import Bracket, assess

app = FastAPI(
    title="TaxTrace-360 Geo Service",
    version="0.2.0",
    description="Spatial matching and local business tax assessment for the pilot.",
)


class BracketIn(BaseModel):
    min_gross: Decimal
    max_gross: Decimal | None = None
    base_tax: Decimal
    marginal_rate: Decimal
    label: str


class AssessRequest(BaseModel):
    declared_gross_sales: Decimal = Field(ge=0)
    declared_area: Decimal = Field(ge=0)
    measured_area: Decimal = Field(ge=0)
    threshold: Decimal = Field(default=Decimal("1.5"), gt=0)
    unregistered: bool = False
    estimated_gross_sales: Decimal | None = None
    brackets: list[BracketIn]
    tax_category: str = "services"


class EvaluateRequest(BaseModel):
    detection_id: int = Field(gt=0)


@app.get("/health")
def health() -> JSONResponse:
    database = check_database()
    status = "ok" if database else "degraded"
    return JSONResponse(
        {"status": status, "service": "geo", "database": database},
        status_code=200 if database else 503,
    )


@app.post("/assess")
def assess_tax(payload: AssessRequest) -> dict[str, Any]:
    brackets: list[Bracket] = [
        {
            "min_gross": bracket.min_gross,
            "max_gross": bracket.max_gross,
            "base_tax": bracket.base_tax,
            "marginal_rate": bracket.marginal_rate,
            "label": bracket.label,
        }
        for bracket in payload.brackets
    ]
    try:
        result = assess(
            declared_gross_sales=payload.declared_gross_sales,
            declared_area=payload.declared_area,
            measured_area=payload.measured_area,
            brackets=brackets,
            threshold=payload.threshold,
            unregistered=payload.unregistered,
            estimated_gross_sales=payload.estimated_gross_sales,
            tax_category=payload.tax_category,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    return {
        key: (str(value) if isinstance(value, Decimal) else value) for key, value in result.items()
    }


@app.post("/evaluate")
def evaluate(payload: EvaluateRequest) -> dict[str, Any]:
    try:
        with connect() as conn:
            return evaluate_detection(conn, payload.detection_id)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except psycopg.Error as error:
        raise HTTPException(status_code=503, detail="Database unavailable") from error
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
