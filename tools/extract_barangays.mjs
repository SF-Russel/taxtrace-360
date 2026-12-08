#!/usr/bin/env node
// Extract the 35 barangays of San Fernando, Pampanga (PSGC 0305416) from the
// Philippine barangay boundary release, and write a small city-only GeoJSON.
//
// Source: https://github.com/bendlikeabamboo/barangay-boundaries-repository
//   release v2026.4.13.0, barangays.geojson (PSA PSGC + NAMRIA 2023-11-06).
// These are indicative boundaries, not the CPDCO certified survey file.
//
// Usage:
//   node tools/extract_barangays.mjs <input-barangays.geojson> <output.geojson>

import { readFileSync, writeFileSync } from "node:fs";

const CITY_PREFIX = "0305416";

// Official names used by the city and by the rest of the app.
const OFFICIAL_NAMES = [
  "Alasas", "Baliti", "Bulaon", "Calulut", "Del Carmen", "Dela Paz Norte",
  "Dela Paz Sur", "Del Pilar", "Del Rosario", "Dolores", "Juliana", "Lara",
  "Lourdes", "Magliman", "Maimpis", "Malino", "Malpitic", "Pandaras", "Panipuan",
  "Pulung Bulo", "Quebiauan", "Saguin", "San Agustin", "San Felipe", "San Isidro",
  "San Jose", "San Juan", "San Nicolas", "San Pedro Cutud", "Santa Lucia",
  "Santa Teresita", "Santo Niño", "Santo Rosario", "Sindalan", "Telabastagan",
];

// PSA/NAMRIA spellings that differ from the city's official names.
const NAME_ALIASES = {
  "san pedro": "San Pedro Cutud",
  "pulung bulu": "Pulung Bulo",
};

function normalizeName(raw) {
  const key = String(raw ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return NAME_ALIASES[key] ?? OFFICIAL_NAMES.find((name) => name.toLowerCase() === key) ?? null;
}

function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error("Usage: node tools/extract_barangays.mjs <input.geojson> <output.geojson>");
    process.exit(1);
  }

  const collection = JSON.parse(readFileSync(input, "utf8"));
  if (collection.type !== "FeatureCollection") {
    throw new Error(`Expected a FeatureCollection, got ${collection.type}`);
  }

  const features = [];
  const seen = new Set();
  for (const feature of collection.features) {
    const props = feature.properties ?? {};
    const code = String(props.psgc_code ?? "");
    if (!code.startsWith(CITY_PREFIX)) continue;
    const name = normalizeName(props.psgc_name ?? props.ADM4_EN);
    if (!name) {
      console.warn(`  unmapped barangay name: ${props.psgc_name ?? props.ADM4_EN} (${code})`);
      continue;
    }
    if (seen.has(name)) {
      console.warn(`  duplicate polygon for ${name} (${code}); keeping the first`);
      continue;
    }
    seen.add(name);
    features.push({
      type: "Feature",
      properties: {
        code,
        name,
        psgc_name: props.psgc_name ?? props.ADM4_EN,
        source: "PSA PSGC / NAMRIA 2023-11-06 via barangay-boundaries-repository v2026.4.13.0",
      },
      geometry: feature.geometry,
    });
  }

  features.sort((a, b) => a.properties.code.localeCompare(b.properties.code));

  const missing = OFFICIAL_NAMES.filter((name) => !seen.has(name));
  if (features.length !== OFFICIAL_NAMES.length || missing.length > 0) {
    throw new Error(
      `Expected ${OFFICIAL_NAMES.length} polygons, found ${features.length}. Missing: ${missing.join(", ") || "none"}`,
    );
  }

  writeFileSync(
    output,
    `${JSON.stringify({ type: "FeatureCollection", features }, null, 0)}\n`,
    "utf8",
  );
  console.log(`Wrote ${features.length} barangays to ${output}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
