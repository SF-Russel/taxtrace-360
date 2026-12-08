import os
from decimal import Decimal
from typing import Any

import httpx
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from app.tax import (
    DEFAULT_TAX_CATEGORY,
    Bracket,
    assess,
    default_tax_category,
)

NOMINATIM_URL = "https://nominatim.openstreetmap.org/reverse"
FALLBACK_GROSS_PER_SQM = Decimal("12000")


def connect() -> psycopg.Connection[dict[str, Any]]:
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL is not set")
    return psycopg.connect(url, row_factory=dict_row, connect_timeout=5)


def load_settings(conn: psycopg.Connection[dict[str, Any]]) -> dict[str, Decimal]:
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    settings: dict[str, Decimal] = {
        "cross_match_radius_m": Decimal("15"),
        "under_declaration_ratio": Decimal("1.5"),
    }
    for row in rows:
        try:
            settings[row["key"]] = Decimal(str(row["value"]))
        except (ArithmeticError, ValueError):
            continue
    return settings


def load_brackets(conn: psycopg.Connection[dict[str, Any]], category: str) -> list[Bracket]:
    rows = conn.execute(
        """
        SELECT b.min_gross, b.max_gross, b.base_tax, b.marginal_rate, b.label
        FROM tax_brackets b
        JOIN tax_schedules s ON s.id = b.schedule_id
        WHERE s.is_active = true AND b.category = %s
        ORDER BY b.sort
        """,
        (category,),
    ).fetchall()
    if not rows and category != DEFAULT_TAX_CATEGORY:
        return load_brackets(conn, DEFAULT_TAX_CATEGORY)
    return [
        {
            "min_gross": row["min_gross"],
            "max_gross": row["max_gross"],
            "base_tax": row["base_tax"],
            "marginal_rate": row["marginal_rate"],
            "label": row["label"],
        }
        for row in rows
    ]


def reverse_geocode(conn: psycopg.Connection[dict[str, Any]], lat: float, lng: float) -> str | None:
    """Nominatim lookup with a persistent cache. Returns None when unavailable."""
    key = f"{lat:.5f},{lng:.5f}"
    cached = conn.execute("SELECT address FROM geocode_cache WHERE key = %s", (key,)).fetchone()
    if cached is not None:
        return str(cached["address"])

    user_agent = os.getenv("NOMINATIM_USER_AGENT", "TaxTrace360/0.1 (pilot)")
    try:
        response = httpx.get(
            NOMINATIM_URL,
            params={"lat": f"{lat:.6f}", "lon": f"{lng:.6f}", "format": "jsonv2", "zoom": 18},
            headers={"User-Agent": user_agent},
            timeout=4.0,
        )
        response.raise_for_status()
        payload = response.json()
        address = payload.get("display_name")
    except (httpx.HTTPError, ValueError, KeyError):
        return None

    if not isinstance(address, str) or not address:
        return None

    conn.execute(
        """
        INSERT INTO geocode_cache (key, address, payload)
        VALUES (%s, %s, %s)
        ON CONFLICT (key) DO UPDATE SET address = EXCLUDED.address, fetched_at = now()
        """,
        (key, address, Jsonb(payload)),
    )
    return address


def assign_barangay(
    conn: psycopg.Connection[dict[str, Any]], lat: float, lng: float
) -> tuple[int | None, str | None]:
    row = conn.execute(
        """
        SELECT id, name
        FROM barangays
        WHERE ST_Contains(geom, ST_SetSRID(ST_Point(%s, %s), 4326))
        LIMIT 1
        """,
        (lng, lat),
    ).fetchone()
    if row is not None:
        return int(row["id"]), str(row["name"])

    nearest = conn.execute(
        """
        SELECT id, name
        FROM barangays
        ORDER BY geom <-> ST_SetSRID(ST_Point(%s, %s), 4326)
        LIMIT 1
        """,
        (lng, lat),
    ).fetchone()
    if nearest is not None:
        return int(nearest["id"]), str(nearest["name"])
    return None, None


def find_candidates(
    conn: psycopg.Connection[dict[str, Any]], detection_id: int, radius_m: Decimal
) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT
          b.id,
          b.name,
          b.permit_no,
          b.category,
          b.tax_category,
          b.declared_floor_area,
          b.gross_sales,
          ST_Distance(b.geom::geography, d.geom::geography) AS distance_m
        FROM detections d
        JOIN businesses b
          ON b.geom IS NOT NULL
         AND b.status = 'active'
         -- Registry-only rows come from the public masterlist: no turnover, no
         -- floor area. Matching them would produce a declared-₱0 false gap.
         AND b.registry_only = false
         AND b.gross_sales > 0
         AND ST_DWithin(b.geom::geography, d.geom::geography, %s)
        WHERE d.id = %s
        ORDER BY distance_m ASC, b.name ASC
        LIMIT 5
        """,
        (radius_m, detection_id),
    ).fetchall()
    return [dict(row) for row in rows]


def median_gross_per_sqm(conn: psycopg.Connection[dict[str, Any]]) -> Decimal:
    row = conn.execute(
        """
        SELECT percentile_cont(0.5) WITHIN GROUP (
          ORDER BY gross_sales / NULLIF(declared_floor_area, 0)
        ) AS median
        FROM businesses
        WHERE gross_sales > 0 AND declared_floor_area > 0
        """
    ).fetchone()
    median = row["median"] if row is not None else None
    if median is None:
        return FALLBACK_GROSS_PER_SQM
    value = Decimal(median)
    return value if value > 0 else FALLBACK_GROSS_PER_SQM


def imagery_links(lat: float, lng: float) -> dict[str, str]:
    return {
        "street_view": f"https://www.google.com/maps/@?api=1&map_action=pano&viewpoint={lat},{lng}",
        "map": f"https://www.google.com/maps/search/?api=1&query={lat},{lng}",
    }


def evaluate_detection(
    conn: psycopg.Connection[dict[str, Any]], detection_id: int
) -> dict[str, Any]:
    detection = conn.execute(
        """
        SELECT
          d.id, d.created_by, d.address, d.barangay_id, d.footprint_sqm,
          ST_X(d.geom) AS lng, ST_Y(d.geom) AS lat,
          ST_Area(d.footprint_geom::geography) AS drawn_area
        FROM detections d
        WHERE d.id = %s
        """,
        (detection_id,),
    ).fetchone()
    if detection is None:
        raise LookupError("Detection not found")

    lat = float(detection["lat"])
    lng = float(detection["lng"])
    measured = detection["footprint_sqm"] or detection["drawn_area"] or Decimal("0")
    measured = Decimal(measured)

    settings = load_settings(conn)
    radius = settings["cross_match_radius_m"]
    threshold = settings["under_declaration_ratio"]

    barangay_id, barangay_name = assign_barangay(conn, lat, lng)
    if detection["barangay_id"] is None:
        conn.execute(
            "UPDATE detections SET barangay_id = %s WHERE id = %s",
            (barangay_id, detection_id),
        )

    address = detection["address"] or reverse_geocode(conn, lat, lng)
    if address is None:
        address = f"{barangay_name or 'Unassigned'}, San Fernando, Pampanga"

    candidates = find_candidates(conn, detection_id, radius)
    best = candidates[0] if candidates else None
    unregistered = best is None
    tax_category = (
        best["tax_category"] if best and best["tax_category"] else None
    ) or default_tax_category(best["category"] if best else None)
    brackets = load_brackets(conn, str(tax_category))
    if not brackets:
        raise RuntimeError("No active tax schedule is configured")

    estimated_gross = None
    if unregistered:
        estimated_gross = (median_gross_per_sqm(conn) * measured).quantize(Decimal("0.01"))

    assessment = assess(
        declared_gross_sales=Decimal(best["gross_sales"]) if best else Decimal("0"),
        declared_area=Decimal(best["declared_floor_area"]) if best else Decimal("0"),
        measured_area=measured,
        brackets=brackets,
        threshold=threshold,
        unregistered=unregistered,
        estimated_gross_sales=estimated_gross,
        tax_category=str(tax_category),
    )

    existing = conn.execute(
        "SELECT id, status FROM cases WHERE detection_id = %s", (detection_id,)
    ).fetchone()

    if existing is None and assessment["flagged"]:
        rationale = {
            "address": address,
            "barangay": barangay_name,
            "candidates": [
                {
                    "id": row["id"],
                    "name": row["name"],
                    "permit_no": row["permit_no"],
                    "category": row["category"],
                    "distance_m": round(float(row["distance_m"]), 1),
                }
                for row in candidates
            ],
            "unregistered": unregistered,
            "method": "area_median" if unregistered else "area_ratio",
            "pil_applied": False,
            "assumption": (
                "Turnover is assumed to scale with floor area, so the assessed tax "
                "uses declared sales multiplied by the measured-to-declared area ratio. "
                "The Section 52 presumptive income schedule has not been supplied by the "
                "City Treasurer's Office, so this is a heuristic, not a legal presumption."
                if not unregistered
                else "No registered business within the cross-match radius. Estimated "
                "turnover is the citywide median sales per square metre times measured area. "
                "The Section 52 presumptive income schedule has not been supplied, so this "
                "is a heuristic, not a legal presumption."
            ),
            "bracket": assessment["bracket_label"],
            "tax_category": tax_category,
            "imagery": imagery_links(lat, lng),
            "measured_area": str(measured),
            "declared_area": str(best["declared_floor_area"]) if best else "0",
        }

        row = conn.execute(
            """
            INSERT INTO cases (
              detection_id, business_id, status, declared_floor_area, measured_floor_area,
              footprint_ratio, declared_gross_sales, implied_gross_sales, declared_tax,
              assessed_tax, estimated_gap, size_class, tax_category, rationale
            )
            VALUES (%s, %s, 'new', %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
            """,
            (
                detection_id,
                best["id"] if best else None,
                Decimal(best["declared_floor_area"]) if best else Decimal("0"),
                measured,
                assessment["footprint_ratio"],
                Decimal(best["gross_sales"]) if best else Decimal("0"),
                assessment["implied_gross_sales"],
                assessment["declared_tax"],
                assessment["assessed_tax"],
                assessment["estimated_gap"],
                assessment["size_class"],
                str(tax_category),
                Jsonb(rationale),
            ),
        ).fetchone()
        assert row is not None
        case_id = int(row["id"])

        conn.execute(
            """
            INSERT INTO case_events (case_id, actor_id, from_status, to_status, note)
            VALUES (%s, %s, NULL, 'new', %s)
            """,
            (case_id, detection["created_by"], "Created from detection " + str(detection_id)),
        )
        conn.execute(
            "UPDATE detections SET business_id = %s, evaluated_at = now() WHERE id = %s",
            (best["id"] if best else None, detection_id),
        )
        conn.commit()

        return {
            "case_id": case_id,
            "status": "new",
            "flagged": True,
            "assessment": {
                key: (str(value) if not isinstance(value, bool) else value)
                for key, value in assessment.items()
            },
            "barangay": barangay_name,
            "address": address,
        }

    conn.execute(
        "UPDATE detections SET business_id = %s, evaluated_at = now() WHERE id = %s",
        (best["id"] if best else None, detection_id),
    )
    conn.commit()

    return {
        "case_id": int(existing["id"]) if existing is not None else None,
        "status": str(existing["status"]) if existing is not None else None,
        "flagged": assessment["flagged"],
        "assessment": {
            key: (str(value) if not isinstance(value, bool) else value)
            for key, value in assessment.items()
        },
        "barangay": barangay_name,
        "address": address,
    }
