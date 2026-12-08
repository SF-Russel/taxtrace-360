import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Feature = {
  properties: { code: string; name: string; area_sqkm?: number };
  geometry: { type: string; coordinates: unknown };
};

const collection = JSON.parse(
  readFileSync(
    new URL("../../../../config/barangays-csfp-0305416.geojson", import.meta.url),
    "utf8",
  ),
) as { type: string; features: Feature[] };

describe("San Fernando boundary file", () => {
  it("has exactly the 35 barangays, each with a unique PSGC code", () => {
    expect(collection.type).toBe("FeatureCollection");
    expect(collection.features).toHaveLength(35);
    const codes = collection.features.map((feature) => feature.properties.code);
    expect(new Set(codes).size).toBe(35);
    for (const code of codes) {
      expect(code).toMatch(/^0305416\d{3}$/);
    }
  });

  it("uses the city's official names", () => {
    const names = collection.features.map((feature) => feature.properties.name).sort();
    expect(names).toEqual(
      [
        "Alasas", "Baliti", "Bulaon", "Calulut", "Del Carmen", "Dela Paz Norte",
        "Dela Paz Sur", "Del Pilar", "Del Rosario", "Dolores", "Juliana", "Lara",
        "Lourdes", "Magliman", "Maimpis", "Malino", "Malpitic", "Pandaras", "Panipuan",
        "Pulung Bulo", "Quebiauan", "Saguin", "San Agustin", "San Felipe", "San Isidro",
        "San Jose", "San Juan", "San Nicolas", "San Pedro Cutud", "Santa Lucia",
        "Santa Teresita", "Santo Niño", "Santo Rosario", "Sindalan", "Telabastagan",
      ].sort(),
    );
  });

  it("places every polygon inside the San Fernando extent", () => {
    const bounds = { minLng: 120.5, maxLng: 120.8, minLat: 14.9, maxLat: 15.2 };
    const walk = (value: unknown, visit: (lng: number, lat: number) => void) => {
      if (Array.isArray(value) && value.length === 2 && value.every((item) => typeof item === "number")) {
        visit(value[0] as number, value[1] as number);
      } else if (Array.isArray(value)) {
        for (const item of value) walk(item, visit);
      }
    };
    for (const feature of collection.features) {
      let points = 0;
      walk(feature.geometry.coordinates, (lng, lat) => {
        points += 1;
        expect(lng).toBeGreaterThanOrEqual(bounds.minLng);
        expect(lng).toBeLessThanOrEqual(bounds.maxLng);
        expect(lat).toBeGreaterThanOrEqual(bounds.minLat);
        expect(lat).toBeLessThanOrEqual(bounds.maxLat);
      });
      expect(points).toBeGreaterThan(3);
    }
  });
});
