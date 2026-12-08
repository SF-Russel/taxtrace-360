#!/usr/bin/env python
"""Extract the 35 barangays of San Fernando, Pampanga from the OCHA/HDX
COD-AB Philippines ADM4 file.

The COD-AB release is large (about 680 MB for adm4), so this streams the
FeatureCollection with ijson instead of loading it into memory.

Source: https://data.humdata.org/dataset/cod-ab-phl
        phl_admin_boundaries.geojson.zip -> phl_admin4.geojson
        (PSA/NAMRIA, CC BY-IGO). Indicative, not the CPDCO certified file.

Usage:
    python tools/extract_hdx_barangays.py <phl_admin4.geojson> <output.geojson>
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import ijson

CITY_PREFIX = "PH0305416"

OFFICIAL_NAMES = [
    "Alasas", "Baliti", "Bulaon", "Calulut", "Del Carmen", "Dela Paz Norte",
    "Dela Paz Sur", "Del Pilar", "Del Rosario", "Dolores", "Juliana", "Lara",
    "Lourdes", "Magliman", "Maimpis", "Malino", "Malpitic", "Pandaras", "Panipuan",
    "Pulung Bulo", "Quebiauan", "Saguin", "San Agustin", "San Felipe", "San Isidro",
    "San Jose", "San Juan", "San Nicolas", "San Pedro Cutud", "Santa Lucia",
    "Santa Teresita", "Santo Niño", "Santo Rosario", "Sindalan", "Telabastagan",
]

NAME_ALIASES = {
    "san pedro": "San Pedro Cutud",
    "pulung bulu": "Pulung Bulo",
    "santo rosario (pob.)": "Santo Rosario",
    "santo rosario": "Santo Rosario",
}


def normalize_name(raw: object) -> str | None:
    text = str(raw or "").strip()
    key = " ".join(text.lower().split())
    if key in NAME_ALIASES:
        return NAME_ALIASES[key]
    for name in OFFICIAL_NAMES:
        if name.lower() == key:
            return name
    return None


def jsonable(value: object) -> object:
    # ijson returns Decimal for every number, including coordinates.
    from decimal import Decimal

    if isinstance(value, Decimal):
        return float(value)
    return str(value)


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 1
    source = Path(sys.argv[1])
    destination = Path(sys.argv[2])

    features: list[dict[str, object]] = []
    seen: set[str] = set()
    with source.open("rb") as handle:
        for feature in ijson.items(handle, "features.item"):
            props = feature.get("properties", {})
            code = str(props.get("adm4_pcode", ""))
            if not code.startswith(CITY_PREFIX):
                continue
            name = normalize_name(props.get("adm4_name"))
            if name is None:
                print(f"  unmapped barangay name: {props.get('adm4_name')} ({code})", file=sys.stderr)
                continue
            if name in seen:
                print(f"  duplicate polygon for {name} ({code}); keeping the first", file=sys.stderr)
                continue
            seen.add(name)
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "code": code.removeprefix("PH"),
                        "name": name,
                        "psgc_name": props.get("adm4_name"),
                        "area_sqkm": jsonable(props.get("area_sqkm")),
                        "source": "PSA/NAMRIA via OCHA HDX COD-AB PHL (adm4)",
                    },
                    "geometry": feature.get("geometry"),
                }
            )

    missing = [name for name in OFFICIAL_NAMES if name not in seen]
    if len(features) != len(OFFICIAL_NAMES) or missing:
        raise SystemExit(
            f"Expected {len(OFFICIAL_NAMES)} polygons, found {len(features)}. "
            f"Missing: {', '.join(missing) or 'none'}"
        )

    features.sort(key=lambda item: item["properties"]["code"])  # type: ignore[index]
    destination.write_text(
        json.dumps(
            {"type": "FeatureCollection", "features": features},
            ensure_ascii=False,
            default=jsonable,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {len(features)} barangays to {destination}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
