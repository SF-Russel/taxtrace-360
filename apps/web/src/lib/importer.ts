import { parse } from "csv-parse/sync";

export type RegistryRow = {
  permit_no: string;
  name: string;
  owner_name: string | null;
  address: string | null;
  barangay: string | null;
  category: string;
  declared_floor_area: number;
  gross_sales: number;
  employees: number | null;
  lat: number | null;
  lng: number | null;
};

export type RowReport = {
  row: number;
  permit_no: string;
  name: string;
  status: "accepted" | "rejected";
  reasons: string[];
};

export type PreparedImport = {
  headers: string[];
  mapped: Record<string, string | null>;
  accepted: RegistryRow[];
  report: RowReport[];
};

const ALIASES: Record<string, string[]> = {
  permit_no: ["permit no", "permit number", "business permit no", "permit id", "permit"],
  name: ["business name", "trade name", "registered name", "name", "establishment"],
  owner_name: ["owner name", "owner", "proprietor", "registered owner"],
  address: ["business address", "address"],
  barangay: ["barangay", "brgy"],
  category: ["business type", "line of business", "category", "type"],
  declared_floor_area: ["declared floor area", "floor area", "floor area sqm", "area", "area sqm"],
  gross_sales: ["gross sales", "annual gross sales", "gross receipts", "gross"],
  employees: ["employees", "no of employees", "employee count", "number of employees"],
  lat: ["lat", "latitude"],
  lng: ["lng", "lon", "long", "longitude"],
};

const CATEGORY_ALIASES: Record<string, string> = {
  retail: "retail",
  "retail trade": "retail",
  "sari sari": "retail",
  "sari sari store": "retail",
  "food service": "food_service",
  food: "food_service",
  restaurant: "food_service",
  eatery: "food_service",
  cafe: "food_service",
  bakery: "food_service",
  services: "services",
  "service": "services",
  salon: "services",
  "repair shop": "services",
  wholesale: "wholesale",
  manufacturing: "manufacturing",
  factory: "manufacturing",
  health: "health",
  clinic: "health",
  pharmacy: "health",
  education: "education",
  school: "education",
  accommodation: "accommodation",
  hotel: "accommodation",
  inn: "accommodation",
  transport: "transport",
  logistics: "transport",
  "real estate": "real_estate",
  realty: "real_estate",
};

export const CATEGORIES = [
  "retail",
  "food_service",
  "services",
  "wholesale",
  "manufacturing",
  "health",
  "education",
  "accommodation",
  "transport",
  "real_estate",
  "other",
] as const;

function headerKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function pickColumn(headers: string[], field: string): string | null {
  const normalized = headers.map(headerKey);
  for (const alias of ALIASES[field] ?? []) {
    const index = normalized.indexOf(alias);
    if (index >= 0) {
      const header = headers[index];
      if (header !== undefined) return header;
    }
  }
  return null;
}

function text(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const result = String(value).trim();
  return result.length > 0 ? result : null;
}

function amount(value: unknown): number | null {
  const raw = text(value);
  if (raw === null) return null;
  const cleaned = raw.replace(/[₱,\s]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function canonicalCategory(value: string | null): string | null {
  if (!value) return null;
  const key = headerKey(value);
  return CATEGORY_ALIASES[key] ?? null;
}

export function prepareImport(
  csvText: string,
  context: { barangayNames: Set<string>; existingPermitNos: Set<string> },
): PreparedImport {
  let records: Record<string, unknown>[];
  try {
    records = parse(csvText, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: true,
    }) as Record<string, unknown>[];
  } catch (error) {
    throw new Error(`Could not read the CSV: ${(error as Error).message}`);
  }

  const headers = records[0] ? Object.keys(records[0]) : [];
  const mapped = Object.fromEntries(
    Object.keys(ALIASES).map((field) => [field, pickColumn(headers, field)]),
  ) as Record<string, string | null>;

  const requiredFields = ["permit_no", "name", "barangay", "category", "declared_floor_area", "gross_sales"];
  const missing = requiredFields.filter((field) => mapped[field] === null);
  if (missing.length > 0) {
    throw new Error(`Missing required columns: ${missing.join(", ")}`);
  }

  const accepted: RegistryRow[] = [];
  const report: RowReport[] = [];
  const seenPermit = new Set<string>();
  const seenNameBarangay = new Set<string>();
  const barangayLookup = new Map(
    [...context.barangayNames].map((name) => [headerKey(name), name]),
  );

  records.forEach((record, index) => {
    const rowNumber = index + 2;
    const reasons: string[] = [];
    const read = (field: string): unknown =>
      mapped[field] ? record[mapped[field] as string] : null;

    const permitNo = text(read("permit_no"));
    const name = text(read("name"));
    const rawCategory = text(read("category"));
    const category = canonicalCategory(rawCategory);
    const rawBarangay = text(read("barangay"));
    const barangay = rawBarangay ? barangayLookup.get(headerKey(rawBarangay)) ?? null : null;
    const area = amount(read("declared_floor_area"));
    const gross = amount(read("gross_sales"));
    const employees = amount(read("employees"));
    const lat = amount(read("lat"));
    const lng = amount(read("lng"));

    if (!permitNo) reasons.push("Permit number is empty.");
    if (!name) reasons.push("Business name is empty.");
    if (!rawCategory) reasons.push("Business type is empty.");
    else if (!category) reasons.push(`Unknown business type "${rawCategory}".`);
    if (!rawBarangay) reasons.push("Barangay is empty.");
    else if (!barangay) reasons.push(`Barangay "${rawBarangay}" is not configured.`);
    if (area === null || area < 0) reasons.push("Declared floor area must be zero or more.");
    if (gross === null || gross < 0) reasons.push("Gross sales must be zero or more.");
    if (lat !== null && (lat < -90 || lat > 90)) reasons.push("Latitude is out of range.");
    if (lng !== null && (lng < -180 || lng > 180)) reasons.push("Longitude is out of range.");
    if (permitNo && context.existingPermitNos.has(permitNo)) {
      reasons.push("Permit number already exists in the registry.");
    }
    if (permitNo && seenPermit.has(permitNo)) {
      reasons.push("Permit number is duplicated inside this file.");
    }
    if (name && barangay) {
      const key = `${name.toLowerCase()}|${barangay.toLowerCase()}`;
      if (seenNameBarangay.has(key)) {
        reasons.push("The same business name and barangay already appear in this file.");
      }
    }
    if (permitNo) seenPermit.add(permitNo);

    if (reasons.length > 0 || !permitNo || !name || !category || !barangay || area === null || gross === null) {
      report.push({
        row: rowNumber,
        permit_no: permitNo ?? "",
        name: name ?? "",
        status: "rejected",
        reasons,
      });
      return;
    }

    accepted.push({
      permit_no: permitNo,
      name,
      owner_name: text(read("owner_name")),
      address: text(read("address")),
      barangay,
      category,
      declared_floor_area: area,
      gross_sales: gross,
      employees: employees === null ? null : Math.max(0, Math.round(employees)),
      lat,
      lng,
    });
    if (name && barangay) seenNameBarangay.add(`${name.toLowerCase()}|${barangay.toLowerCase()}`);
    report.push({ row: rowNumber, permit_no: permitNo, name, status: "accepted", reasons: [] });
  });

  return { headers, mapped, accepted, report };
}
