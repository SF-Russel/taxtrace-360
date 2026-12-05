import postgres from "postgres";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
  process.exit(1);
}

const geoUrl = process.env.GEO_SERVICE_URL ?? "http://localhost:8000";
const sql = postgres(connectionString, { max: 4, onnotice: () => {} });

const BARANGAY_NAMES = [
  "Alasas", "Baliti", "Bulaon", "Calulut", "Del Carmen", "Del Pilar", "Del Rosario",
  "Dolores", "Juliana", "Lara", "Lourdes", "Maimpis", "Malino", "Malpitic", "Pandaras",
  "Panipuan", "Pulung Bulu", "Quebiawan", "Sagrada Familia", "San Agustin", "San Felipe",
  "San Isidro", "San Jose", "San Juan", "San Nicolas", "San Pedro", "Santa Lucia",
  "Santa Teresita", "Santo Niño", "Santo Rosario", "Sapa Libutad", "Sindalan",
  "Telabastagan", "San Bartolome", "San Vicente",
];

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

async function main() {
  console.log("Resetting demo data (users are kept)...");
  await sql`TRUNCATE case_events, cases, detections, businesses, imports, barangays, zones, tax_brackets, tax_schedules, geocode_cache RESTART IDENTITY CASCADE`;

  console.log("Loading 35 synthetic barangay polygons...");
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

  console.log("Loading synthetic zoning overlay...");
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

  console.log("Loading provisional LBT schedule (replace with Ordinance 2017-033)...");
  const [schedule] = await sql`
    INSERT INTO tax_schedules (name, ordinance, effective_year, is_active)
    VALUES ('Pilot LBT schedule', 'PROVISIONAL — replace with Ordinance 2017-033', 2026, true)
    RETURNING id
  `;
  const brackets = [
    ["Up to 400,000", 0, 400000, 200, 0.005],
    ["400,001 to 800,000", 400000, 800000, 2200, 0.0055],
    ["800,001 to 1,600,000", 800000, 1600000, 4400, 0.006],
    ["1,600,001 to 3,200,000", 1600000, 3200000, 9200, 0.0065],
    ["3,200,001 to 6,400,000", 3200000, 6400000, 19600, 0.007],
    ["6,400,001 to 12,800,000", 6400000, 12800000, 42000, 0.0075],
    ["Above 12,800,000", 12800000, null, 90000, 0.0075],
  ];
  for (let i = 0; i < brackets.length; i += 1) {
    const [label, min, max, base, rate] = brackets[i];
    await sql`
      INSERT INTO tax_brackets (schedule_id, sort, min_gross, max_gross, base_tax, marginal_rate, label)
      VALUES (${schedule.id}, ${i}, ${min}, ${max}, ${base}, ${rate}, ${label})
    `;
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
    const b = cellBounds(barangayIndex);
    const category = weightedCategory();
    const lat = randomFloat(b.south + 0.003, b.north - 0.003);
    const lng = randomFloat(b.west + 0.003, b.east - 0.003);
    const declaredArea = money(randomFloat(category.area[0], category.area[1]));
    const grossSales = money(declaredArea * category.perSqm * randomFloat(0.75, 1.35));
    const permitNo = `SF-2026-${String(i + 1).padStart(4, "0")}`;
    const name = `${pick(NAME_START)} ${pick(NAME_END)}`;
    const owner = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    const barangayName = BARANGAY_NAMES[barangayIndex];

    const [row] = await sql`
      INSERT INTO businesses (
        permit_no, name, owner_name, address, barangay_id, category,
        declared_floor_area, gross_sales, employees, lat, lng, geom, import_id
      )
      VALUES (
        ${permitNo}, ${name}, ${owner},
        ${`${randomInt(1, 250)} ${pick(["Mabini", "Rizal", "Bonifacio", "Del Pilar", "Quezon"])} St., ${barangayName}`},
        (SELECT id FROM barangays WHERE name = ${barangayName}),
        ${category.key}, ${declaredArea}, ${grossSales}, ${randomInt(2, 45)},
        ${lat}, ${lng}, ST_SetSRID(ST_Point(${lng}, ${lat}), 4326), ${importRow.id}
      )
      RETURNING id
    `;
    businesses.push({ id: row.id, lat, lng, declaredArea, grossSales, category: category.key, name });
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
      const b = cellBounds(randomInt(0, 34));
      lat = randomFloat(b.south + 0.004, b.north - 0.004);
      lng = randomFloat(b.west + 0.004, b.east - 0.004);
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
  console.log(`  businesses:  100`);
  console.log(`  detections:  ${flagged.length}`);
  console.log(`  cases:       ${cases.length}`);
  console.log(`  evaluated:   ${evaluated}/${flagged.length}`);
  console.log("");
  console.log("Boundaries and rates are synthetic pilot fixtures. Replace them with the");
  console.log("city's boundary file and Ordinance 2017-033 before any real assessment.");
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
