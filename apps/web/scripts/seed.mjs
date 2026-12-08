import postgres from "postgres";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
  process.exit(1);
}

const geoUrl = process.env.GEO_SERVICE_URL ?? "http://localhost:8000";
const sql = postgres(connectionString, { max: 4, onnotice: () => {} });

const BARANGAY_NAMES = [
  "Alasas", "Baliti", "Bulaon", "Calulut", "Del Carmen", "Dela Paz Norte",
  "Dela Paz Sur", "Del Pilar", "Del Rosario", "Dolores", "Juliana", "Lara",
  "Lourdes", "Magliman", "Maimpis", "Malino", "Malpitic", "Pandaras", "Panipuan",
  "Pulung Bulo", "Quebiauan", "Saguin", "San Agustin", "San Felipe", "San Isidro",
  "San Jose", "San Juan", "San Nicolas", "San Pedro Cutud", "Santa Lucia",
  "Santa Teresita", "Santo Niño", "Santo Rosario", "Sindalan", "Telabastagan",
];

// The public masterlist abbreviates some names; the registry uses the official form.
const BARANGAY_ALIASES = {
  "sta. lucia": "Santa Lucia",
  "sta. teresita": "Santa Teresita",
  "sto. niño": "Santo Niño",
  "sto. nino": "Santo Niño",
  "sto. rosario": "Santo Rosario",
  "san pedro": "San Pedro Cutud",
  "pulung bulu": "Pulung Bulo",
  // The masterlist spells this barangay "Quebiawan"; PSA/NAMRIA uses "Quebiauan".
  quebiawan: "Quebiauan",
};

const SOUTH = 14.98;
const WEST = 120.6;
const CELL_LAT = 0.024;
const CELL_LNG = 0.02;
const COLUMNS = 7;

const CATEGORIES = [
  { key: "retail", label: "Retail", perSqm: 18000, share: 0.28, area: [40, 600] },
  { key: "food_service", label: "Food service", perSqm: 25000, share: 0.18, area: [30, 320] },
  { key: "services", label: "Services", perSqm: 15000, share: 0.16, area: [30, 260] },
  { key: "wholesale", label: "Wholesale", perSqm: 22000, share: 0.1, area: [80, 900] },
  { key: "manufacturing", label: "Manufacturing", perSqm: 30000, share: 0.08, area: [150, 1500] },
  { key: "health", label: "Health", perSqm: 28000, share: 0.06, area: [60, 500] },
  { key: "education", label: "Education", perSqm: 16000, share: 0.05, area: [80, 700] },
  { key: "accommodation", label: "Accommodation", perSqm: 21000, share: 0.04, area: [120, 900] },
  { key: "transport", label: "Transport", perSqm: 12000, share: 0.03, area: [60, 400] },
  { key: "real_estate", label: "Real estate", perSqm: 20000, share: 0.02, area: [40, 300] },
];

const TAX_CATEGORY_BY_BUSINESS = {
  retail: "retailer_other",
  wholesale: "wholesaler",
  manufacturing: "manufacturer",
  food_service: "services",
  services: "services",
  health: "services",
  education: "services",
  accommodation: "services",
  transport: "services",
  real_estate: "services",
  contractor: "contractor",
  bank: "bank",
  peddler: "peddler",
};

const NAME_START = [
  "JMC", "Golden", "Prime", "Northgate", "San Fernando", "Capitol", "Riverside", "Heritage",
  "Sunrise", "Greenfield", "Metro", "Pampanga", "Bagong", "Silver", "Cornerstone", "Bayanihan",
  "Olongapo", "Mabini", "Rizal", "Del Pilar", "Sampaguita", "Anahaw", "Molave", "Narra",
];
const NAME_END = [
  "Trading", "Enterprises", "Food House", "Hardware", "Pharmacy", "Auto Supply", "Bakery",
  "Cafe", "Mart", "Services", "Motor Parts", "Printing", "Salon", "Clinic", "School Supplies",
  "Logistics", "Realty", "Furniture", "Apparel", "Electronics",
];

const FIRST_NAMES = ["Maria", "Jose", "Ana", "Ramon", "Liza", "Carlo", "Nena", "Paolo", "Grace", "Eduardo"];
const LAST_NAMES = ["Santos", "Reyes", "Cruz", "Garcia", "Mendoza", "Bautista", "Flores", "Navarro", "Aquino", "Diaz"];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max) {
  return Math.random() * (max - min) + min;
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function money(value) {
  return Math.round(value * 100) / 100;
}

function cellBounds(index) {
  const col = index % COLUMNS;
  const row = Math.floor(index / COLUMNS);
  return {
    south: SOUTH + row * CELL_LAT,
    north: SOUTH + (row + 1) * CELL_LAT,
    west: WEST + col * CELL_LNG,
    east: WEST + (col + 1) * CELL_LNG,
  };
}

function polygonGeoJson(ring) {
  return JSON.stringify({ type: "Polygon", coordinates: [[...ring, ring[0]]] });
}

function squareAround(lat, lng, areaSqm) {
  const side = Math.sqrt(areaSqm);
  const dLat = side / 111320;
  const dLng = side / (111320 * Math.cos((lat * Math.PI) / 180));
  const ring = [
    [lng - dLng / 2, lat - dLat / 2],
    [lng + dLng / 2, lat - dLat / 2],
    [lng + dLng / 2, lat + dLat / 2],
    [lng - dLng / 2, lat + dLat / 2],
  ];
  return polygonGeoJson(ring);
}

// Random point inside a barangay polygon. Used instead of a grid cell so the
// seeded permits and detections fall inside the real (indicative) boundaries.
async function pointInBarangay(name, seed) {
  const [row] = await sql`
    WITH pts AS (
      SELECT (ST_Dump(ST_GeneratePoints(geom, 6, ${seed}))).geom AS p
      FROM barangays
      WHERE name = ${name}
    )
    SELECT ST_X(p) AS lng, ST_Y(p) AS lat FROM pts LIMIT 1
  `;
  if (!row) {
    throw new Error(`Could not generate a point inside ${name}; is the boundary loaded?`);
  }
  return { lat: Number(row.lat), lng: Number(row.lng) };
}

async function main() {
  console.log("Resetting demo data (users are kept)...");
  await sql`TRUNCATE case_events, cases, detections, businesses, imports, barangays, zones, tax_brackets, tax_schedules, geocode_cache RESTART IDENTITY CASCADE`;

  const boundaryPath = new URL(
    "../../../config/barangays-csfp-0305416.geojson",
    import.meta.url,
  );
  let boundarySource = "synthetic-grid";
  if (existsSync(boundaryPath)) {
    console.log("Loading 35 PSA/NAMRIA barangay polygons for San Fernando (0305416)...");
    const collection = JSON.parse(readFileSync(boundaryPath, "utf8"));
    for (const feature of collection.features) {
      const { code, name } = feature.properties;
      await sql`
        INSERT INTO barangays (code, name, geom)
        VALUES (
          ${code}, ${name},
          ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(feature.geometry)}), 4326))
        )
      `;
    }
    boundarySource = "psa-namria-2023-11-06";
  } else {
    console.warn("Boundary file missing; falling back to the synthetic 35-cell grid.");
    for (let i = 0; i < BARANGAY_NAMES.length; i += 1) {
      const b = cellBounds(i);
      const name = BARANGAY_NAMES[i];
      const code = `SF-${String(i + 1).padStart(3, "0")}`;
      const ring = [
        [b.west, b.south],
        [b.east, b.south],
        [b.east, b.north],
        [b.west, b.north],
      ];
      await sql`
        INSERT INTO barangays (code, name, geom)
        VALUES (${code}, ${name}, ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(${polygonGeoJson(ring)}), 4326)))
      `;
    }
  }

  // San Fernando is 6,774 ha (67.74 sq km). A sum far from that means the
  // wrong polygons were loaded, so fail loudly instead of seeding bad geography.
  const [extent] = await sql`
    SELECT
      count(*)::int AS polygons,
      round((ST_Area(ST_Union(geom)::geography) / 1000000)::numeric, 2) AS sq_km,
      count(*) FILTER (WHERE ST_Area(geom::geography) = 0)::int AS empty_polygons
    FROM barangays
  `;
  if (extent.polygons !== 35) {
    throw new Error(`Expected 35 barangays, loaded ${extent.polygons}`);
  }
  if (extent.empty_polygons > 0) {
    throw new Error(`${extent.empty_polygons} barangay polygons have zero area`);
  }
  if (boundarySource !== "synthetic-grid" && (extent.sq_km < 55 || extent.sq_km > 80)) {
    throw new Error(
      `Barangay union is ${extent.sq_km} sq km; San Fernando is about 67.7. Check the boundary file.`,
    );
  }
  console.log(`  ${extent.polygons} polygons, ${extent.sq_km} sq km total (${boundarySource})`);

  console.log("Loading illustrative zoning overlay (not used in any assessment)...");
  const zones = [
    { name: "Poblacion commercial core", kind: "commercial", west: 120.655, south: 15.015, east: 120.685, north: 15.045 },
    { name: "Sindalan business corridor", kind: "business", west: 120.66, south: 15.06, east: 120.7, north: 15.09 },
    { name: "Bulaon industrial belt", kind: "industrial", west: 120.62, south: 15.02, east: 120.65, north: 15.05 },
    { name: "Residential north", kind: "residential", west: 120.68, south: 15.05, east: 120.74, north: 15.10 },
  ];
  for (const zone of zones) {
    const ring = [
      [zone.west, zone.south],
      [zone.east, zone.south],
      [zone.east, zone.north],
      [zone.west, zone.north],
    ];
    await sql`
      INSERT INTO zones (name, kind, geom)
      VALUES (${zone.name}, ${zone.kind}, ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(${polygonGeoJson(ring)}), 4326)))
    `;
  }

  console.log("Loading Ordinance 2017-033 business tax schedule...");
  const scheduleConfig = JSON.parse(
    readFileSync(new URL("../../../config/tax-schedule-2017-033.json", import.meta.url), "utf8"),
  );
  const [schedule] = await sql`
    INSERT INTO tax_schedules (name, ordinance, effective_year, is_active)
    VALUES (${scheduleConfig.name}, ${scheduleConfig.ordinance}, ${scheduleConfig.effective_year}, true)
    RETURNING id
  `;
  for (const [category, definition] of Object.entries(scheduleConfig.categories)) {
    for (let i = 0; i < definition.brackets.length; i += 1) {
      const [min, base, rate, label] = definition.brackets[i];
      await sql`
        INSERT INTO tax_brackets (
          schedule_id, category, sort, min_gross, max_gross, base_tax, marginal_rate, label
        )
        VALUES (${schedule.id}, ${category}, ${i}, ${min}, NULL, ${base}, ${rate}, ${label})
      `;
    }
  }

  const [importRow] = await sql`
    INSERT INTO imports (filename, uploaded_by, status, total_rows, accepted_rows, rejected_rows, report)
    SELECT 'synthetic-permit-registry.csv', id, 'completed', 100, 100, 0, '[]'::jsonb
    FROM users ORDER BY id LIMIT 1
    RETURNING id
  `;

  console.log("Loading 100 synthetic permit records...");
  const businesses = [];
  for (let i = 0; i < 100; i += 1) {
    const barangayIndex = i % BARANGAY_NAMES.length;
    const category = weightedCategory();
    const { lat, lng } = await pointInBarangay(BARANGAY_NAMES[barangayIndex], i + 1);
    const declaredArea = money(randomFloat(category.area[0], category.area[1]));
    const grossSales = money(declaredArea * category.perSqm * randomFloat(0.75, 1.35));
    const permitNo = `SF-2026-${String(i + 1).padStart(4, "0")}`;
    const name = `${pick(NAME_START)} ${pick(NAME_END)}`;
    const owner = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    const barangayName = BARANGAY_NAMES[barangayIndex];

    const [row] = await sql`
      INSERT INTO businesses (
        permit_no, name, owner_name, address, barangay_id, category, tax_category,
        declared_floor_area, gross_sales, employees, lat, lng, geom, import_id
      )
      VALUES (
        ${permitNo}, ${name}, ${owner},
        ${`${randomInt(1, 250)} ${pick(["Mabini", "Rizal", "Bonifacio", "Del Pilar", "Quezon"])} St., ${barangayName}`},
        (SELECT id FROM barangays WHERE name = ${barangayName}),
        ${category.key}, ${TAX_CATEGORY_BY_BUSINESS[category.key] ?? "services"},
        ${declaredArea}, ${grossSales}, ${randomInt(2, 45)},
        ${lat}, ${lng}, ST_SetSRID(ST_Point(${lng}, ${lat}), 4326), ${importRow.id}
      )
      RETURNING id
    `;
    businesses.push({ id: row.id, lat, lng, declaredArea, grossSales, category: category.key, name });
  }

  console.log("Loading published business masterlist sample...");
  const masterlistPath = new URL(
    "./fixtures/csfp-business-masterlist-sample.csv",
    import.meta.url,
  );
  let masterlistCount = 0;
  if (existsSync(masterlistPath)) {
    const records = parse(readFileSync(masterlistPath, "utf8"), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });
    const accepted = [];
    for (const record of records) {
      const barangay = normalizeBarangay(record.barangay);
      const mapped = mapBusinessLine(record.business_line);
      if (!record.business_name || !barangay || !mapped) continue;
      accepted.push({ record, barangay, ...mapped });
    }
    const [masterlistImport] = await sql`
      INSERT INTO imports (filename, uploaded_by, status, total_rows, accepted_rows, rejected_rows, report)
      SELECT 'csfp-business-masterlist-sample.csv', id, 'completed',
             ${records.length}, ${accepted.length}, ${records.length - accepted.length}, '[]'::jsonb
      FROM users ORDER BY id LIMIT 1
      RETURNING id
    `;
    for (let i = 0; i < accepted.length; i += 1) {
      const { record, barangay, category, taxCategory } = accepted[i];
      await sql`
        INSERT INTO businesses (
          permit_no, name, address, barangay_id, category, tax_category,
          declared_floor_area, gross_sales, registry_only, import_id
        )
        VALUES (
          ${`CSFP-ML-${String(i + 1).padStart(4, "0")}`},
          ${record.business_name},
          ${record.business_address || null},
          (SELECT id FROM barangays WHERE name = ${barangay}),
          ${category}, ${taxCategory},
          0, 0, true, ${masterlistImport.id}
        )
      `;
    }
    masterlistCount = accepted.length;
  } else {
    console.warn("  masterlist sample not found; skipping registry-only rows");
  }

  console.log("Loading detections and running the pipeline...");
  const flagged = [];
  for (let i = 0; i < 10; i += 1) {
    const target = businesses[(i * 9) % businesses.length];
    const ratio = randomFloat(1.8, 2.6);
    const measured = money(target.declaredArea * ratio);
    const lat = target.lat + randomFloat(-0.0002, 0.0002);
    const lng = target.lng + randomFloat(-0.0002, 0.0002);
    const [detection] = await sql`
      INSERT INTO detections (geom, footprint_geom, footprint_sqm, source, created_by)
      VALUES (
        ST_SetSRID(ST_Point(${lng}, ${lat}), 4326),
        ST_SetSRID(ST_GeomFromGeoJSON(${squareAround(lat, lng, measured)}), 4326),
        ${measured}, 'manual',
        (SELECT id FROM users WHERE role = 'bplo_staff' ORDER BY id LIMIT 1)
      )
      RETURNING id
    `;
    flagged.push(detection.id);
  }

  for (let i = 0; i < 2; i += 1) {
    let lat = 0;
    let lng = 0;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const name = BARANGAY_NAMES[randomInt(0, BARANGAY_NAMES.length - 1)];
      ({ lat, lng } = await pointInBarangay(name, 1000 + i * 40 + attempt));
      const [{ count }] = await sql`
        SELECT count(*)::int AS count FROM businesses
        WHERE geom IS NOT NULL
          AND ST_DWithin(geom::geography, ST_SetSRID(ST_Point(${lng}, ${lat}), 4326)::geography, 40)
      `;
      if (count === 0) break;
    }
    const measured = randomInt(180, 420);
    const [detection] = await sql`
      INSERT INTO detections (geom, footprint_geom, footprint_sqm, source, created_by)
      VALUES (
        ST_SetSRID(ST_Point(${lng}, ${lat}), 4326),
        ST_SetSRID(ST_GeomFromGeoJSON(${squareAround(lat, lng, measured)}), 4326),
        ${measured}, 'manual',
        (SELECT id FROM users WHERE role = 'bplo_staff' ORDER BY id LIMIT 1)
      )
      RETURNING id
    `;
    flagged.push(detection.id);
  }

  let evaluated = 0;
  for (const detectionId of flagged) {
    try {
      const response = await fetch(`${geoUrl}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ detection_id: detectionId }),
      });
      if (response.ok) {
        evaluated += 1;
      } else {
        console.warn(`  evaluate ${detectionId} failed: ${response.status} ${await response.text()}`);
      }
    } catch (error) {
      console.warn(`  evaluate ${detectionId} unreachable: ${error.message}`);
    }
  }
  if (evaluated === 0) {
    console.warn("No cases were created because the geo service was unreachable.");
    console.warn(`Start it, then POST /evaluate for detections: ${flagged.join(", ")}`);
  }

  console.log("Spreading demo cases across the review lifecycle...");
  const cases = await sql`SELECT id FROM cases ORDER BY id`;
  const [auditor] = await sql`
    SELECT id FROM users WHERE role = 'auditor' ORDER BY id LIMIT 1
  `;
  const paths = [
    { target: "new", notes: [] },
    { target: "new", notes: [] },
    { target: "new", notes: [] },
    {
      target: "under_review",
      notes: ["Opened for review; imagery compared with the registry record."],
    },
    {
      target: "verified",
      notes: [
        "Opened for review; imagery compared with the registry record.",
        "Mismatch confirmed against satellite and street-level imagery.",
      ],
    },
    {
      target: "forwarded",
      notes: [
        "Opened for review; imagery compared with the registry record.",
        "Mismatch confirmed against satellite and street-level imagery.",
        "Verified gap forwarded to the Treasurer's collection unit.",
      ],
    },
    {
      target: "dismissed",
      notes: ["Structure is a permitted extension; registry record corrected."],
    },
  ];
  const chain = {
    new: [],
    under_review: ["under_review"],
    verified: ["under_review", "verified"],
    forwarded: ["under_review", "verified", "forwarded"],
    dismissed: ["dismissed"],
  };
  for (let i = 0; i < Math.min(paths.length, cases.length); i += 1) {
    const { target, notes } = paths[i];
    if (target === "new") continue;
    const steps = chain[target] ?? [target];
    let from = "new";
    for (let step = 0; step < steps.length; step += 1) {
      const to = steps[step];
      const note = notes[step] ?? null;
      await sql`
        UPDATE cases
        SET status = ${to}, assigned_to = ${auditor?.id ?? null},
            decision_note = ${note}, updated_at = now()
        WHERE id = ${cases[i].id}
      `;
      await sql`
        INSERT INTO case_events (case_id, actor_id, from_status, to_status, note)
        VALUES (${cases[i].id}, ${auditor?.id ?? null}, ${from}, ${to}, ${note})
      `;
      from = to;
    }
  }

  console.log("");
  console.log("Seed complete.");
  console.log(`  barangays:   ${BARANGAY_NAMES.length}`);
  console.log(`  businesses:  ${100 + masterlistCount}`);
  console.log(`  registry-only rows from masterlist: ${masterlistCount}`);
  console.log(`  detections:  ${flagged.length}`);
  console.log(`  cases:       ${cases.length}`);
  console.log(`  evaluated:   ${evaluated}/${flagged.length}`);
  console.log("");
  console.log("Tax rates follow Ordinance 2017-033.");
  if (boundarySource === "synthetic-grid") {
    console.log("WARNING: boundaries are the synthetic grid. Restore config/barangays-csfp-0305416.geojson.");
  } else {
    console.log("Boundaries are indicative PSA/NAMRIA 2023 polygons, not the CPDCO certified file.");
  }
}

function normalizeBarangay(raw) {
  if (!raw) return null;
  const key = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (BARANGAY_ALIASES[key]) return BARANGAY_ALIASES[key];
  return BARANGAY_NAMES.find((name) => name.toLowerCase() === key) ?? null;
}

function mapBusinessLine(raw) {
  const line = (raw ?? "").trim().toUpperCase().replace(/\s+/g, " ");
  if (!line) return null;
  const essential = /\bE$/.test(line);
  if (line.startsWith("RETAILERS")) {
    return { category: "retail", taxCategory: essential ? "retailer_essential" : "retailer_other" };
  }
  if (line.startsWith("WHOLESALERS") || line.startsWith("DISTRIBUTORS")) {
    return {
      category: "wholesale",
      taxCategory: essential ? "wholesaler_essential" : "wholesaler",
    };
  }
  if (line.startsWith("MANUFACTURERS") || line.startsWith("EXPORTERS")) {
    return {
      category: "manufacturing",
      taxCategory: essential ? "manufacturer_essential" : "manufacturer",
    };
  }
  if (line.startsWith("CONTRACTORS")) {
    return { category: "contractor", taxCategory: "contractor" };
  }
  if (line.startsWith("BANKS")) {
    return { category: "bank", taxCategory: "bank" };
  }
  if (line.startsWith("SERVICES")) {
    return { category: "services", taxCategory: "services" };
  }
  return { category: "other", taxCategory: "services" };
}

function weightedCategory() {
  const roll = Math.random();
  let cumulative = 0;
  for (const category of CATEGORIES) {
    cumulative += category.share;
    if (roll <= cumulative) return category;
  }
  return CATEGORIES[0];
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sql.end({ timeout: 5 });
  });
