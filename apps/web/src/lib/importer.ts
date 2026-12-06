import { createHash } from "node:crypto";
import { parse } from "csv-parse/sync";

export type RegistryRow = {
  permit_no: string;
  name: string;
  owner_name: string | null;
  address: string | null;
  barangay: string;
  category: string;
  tax_category: string;
  declared_floor_area: number;
  gross_sales: number;
  employees: number | null;
  lat: number | null;
  lng: number | null;
  registry_only: boolean;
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
  registryOnly: boolean;
};

export type ImportOptions = {
  /**
   * The published masterlist has no permit number, floor area, or turnover.
   * In this mode those columns are optional: the permit key is derived from the
   * business identity and the tax fields default to zero.
   */
  registryOnly?: boolean;
};

const ALIASES: Record<string, string[]> = {
  permit_no: ["permit no", "permit number", "business permit no", "permit id", "permit"],
  name: ["business name", "trade name", "registered name", "name", "establishment"],
  owner_name: ["owner name", "owner", "proprietor", "registered owner"],
  address: ["business address", "address"],
  barangay: ["barangay", "brgy"],
  category: ["business type", "line of business", "category", "type", "business line"],
  tax_category: ["tax category", "section 51 category", "lbt category"],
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
  service: "services",
  salon: "services",
  "repair shop": "services",
  wholesale: "wholesale",
  manufacturing: "manufacturing",
  factory: "manufacturing",
  contractor: "contractor",
  bank: "bank",
  "financial institution": "bank",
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
  peddler: "peddler",
};

/** Keyword fallbacks for the free-text business lines in the masterlist. */
const CATEGORY_RULES: [RegExp, string][] = [
  [/retail/, "retail"],
  [/wholesale|distributor/, "wholesale"],
  [/manufactur|export/, "manufacturing"],
  [/contractor/, "contractor"],
  [/bank|financial/, "bank"],
  [/food|restaurant|eatery|cafe|bakery|carinderia/, "food_service"],
  [/health|clinic|hospital|pharmac/, "health"],
  [/school|education|tutorial/, "education"],
  [/hotel|inn|accommodation|lodg/, "accommodation"],
  [/transport|logistic|trucking/, "transport"],
  [/real estate|realty|lessor/, "real_estate"],
  [/peddler/, "peddler"],
  [/service|salon|repair/, "services"],
];

const TAX_CATEGORY_BY_CATEGORY: Record<string, string> = {
  retail: "retailer_other",
  wholesale: "wholesaler",
  manufacturing: "manufacturer",
  contractor: "contractor",
  bank: "bank",
  peddler: "peddler",
};

export const CATEGORIES = [
  "retail",
  "food_service",
  "services",
  "wholesale",
  "manufacturing",
  "contractor",
  "bank",
  "health",
  "education",
  "accommodation",
  "transport",
  "real_estate",
  "peddler",
  "other",
] as const;

export const TAX_CATEGORIES = [
  "manufacturer",
  "manufacturer_essential",
  "wholesaler",
  "wholesaler_essential",
  "retailer_essential",
  "retailer_other",
  "contractor",
  "bank",
  "services",
  "peddler",
] as const;

/** Key used for fuzzy matching: lower case, accent-free, punctuation removed. */
function nameKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The masterlist abbreviates a handful of official barangay names. */
const BARANGAY_ALIASES: Record<string, string> = {
  "sta lucia": "santa lucia",
  "sta teresita": "santa teresita",
  "sto nino": "santo nino",
  "sto rosario": "santo rosario",
  "san pedro": "san pedro cutud",
  "pulung bulu": "pulung bulo",
};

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

function canonicalCategory(value: string): string | null {
  const key = headerKey(value);
  const exact = CATEGORY_ALIASES[key];
  if (exact) return exact;
  const haystack = key;
  for (const [pattern, category] of CATEGORY_RULES) {
    if (pattern.test(haystack)) return category;
  }
  return null;
}

function taxCategoryFor(category: string, raw: string): string {
  // The masterlist marks essential commodities with a trailing " E".
  const essential = /\bE$/i.test(raw.trim());
  if (essential) {
    if (category === "retail") return "retailer_essential";
    if (category === "wholesale") return "wholesaler_essential";
    if (category === "manufacturing") return "manufacturer_essential";
  }
  return TAX_CATEGORY_BY_CATEGORY[category] ?? "services";
}

function derivedPermit(name: string, address: string | null, barangay: string): string {
  const digest = createHash("sha1")
    .update(`${name}|${address ?? ""}|${barangay}`)
    .digest("hex")
    .slice(0, 10)
    .toUpperCase();
  return `REG-${digest}`;
}

export function prepareImport(
  csvText: string,
  context: { barangayNames: Set<string>; existingPermitNos: Set<string> },
  options: ImportOptions = {},
): PreparedImport {
  const registryOnly = options.registryOnly === true;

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

  const requiredFields = registryOnly
    ? ["name", "barangay", "category"]
    : ["permit_no", "name", "barangay", "category", "declared_floor_area", "gross_sales"];
  const missing = requiredFields.filter((field) => mapped[field] === null);
  if (missing.length > 0) {
    throw new Error(`Missing required columns: ${missing.join(", ")}`);
  }

  const accepted: RegistryRow[] = [];
  const report: RowReport[] = [];
  const seenPermit = new Set<string>();
  const seenNameBarangay = new Set<string>();
  const barangayLookup = new Map<string, string>();
  for (const name of context.barangayNames) {
    barangayLookup.set(nameKey(name), name);
  }

  records.forEach((record, index) => {
    const rowNumber = index + 2;
    const reasons: string[] = [];
    const read = (field: string): unknown =>
      mapped[field] ? record[mapped[field] as string] : null;

    const name = text(read("name"));
    const address = text(read("address"));
    const rawCategory = text(read("category"));
    const category = rawCategory ? canonicalCategory(rawCategory) : null;

    const rawBarangay = text(read("barangay"));
    const barangayKey = rawBarangay ? nameKey(rawBarangay) : null;
    const barangay = barangayKey
      ? barangayLookup.get(BARANGAY_ALIASES[barangayKey] ?? barangayKey) ?? null
      : null;

    const explicitTaxCategory = text(read("tax_category"));
    const taxCategory =
      explicitTaxCategory && (TAX_CATEGORIES as readonly string[]).includes(explicitTaxCategory)
        ? explicitTaxCategory
        : category && rawCategory
          ? taxCategoryFor(category, rawCategory)
          : null;

    const area = mapped.declared_floor_area ? amount(read("declared_floor_area")) : registryOnly ? 0 : null;
    const gross = mapped.gross_sales ? amount(read("gross_sales")) : registryOnly ? 0 : null;
    const employees = amount(read("employees"));
    const lat = amount(read("lat"));
    const lng = amount(read("lng"));

    let permitNo = text(read("permit_no"));
    if (!permitNo && registryOnly && name && barangay) {
      permitNo = derivedPermit(name, address, barangay);
    }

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
    if (!registryOnly && name && barangay) {
      const key = `${nameKey(name)}|${nameKey(barangay)}`;
      if (seenNameBarangay.has(key)) {
        reasons.push("The same business name and barangay already appear in this file.");
      }
    }
    if (permitNo) seenPermit.add(permitNo);

    if (
      reasons.length > 0 ||
      !permitNo ||
      !name ||
      !category ||
      !taxCategory ||
      !barangay ||
      area === null ||
      gross === null
    ) {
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
      address,
      barangay,
      category,
      tax_category: taxCategory,
      declared_floor_area: area,
      gross_sales: gross,
      employees: employees === null ? null : Math.max(0, Math.round(employees)),
      lat,
      lng,
      registry_only: registryOnly && mapped.gross_sales === null,
    });
    if (name && barangay) {
      seenNameBarangay.add(`${nameKey(name)}|${nameKey(barangay)}`);
    }
    report.push({ row: rowNumber, permit_no: permitNo, name, status: "accepted", reasons: [] });
  });

  return { headers, mapped, accepted, report, registryOnly };
}
