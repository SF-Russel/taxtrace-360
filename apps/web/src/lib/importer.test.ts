import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { prepareImport } from "./importer";

const OFFICIAL_BARANGAYS = [
  "Alasas", "Baliti", "Bulaon", "Calulut", "Del Carmen", "Dela Paz Norte",
  "Dela Paz Sur", "Del Pilar", "Del Rosario", "Dolores", "Juliana", "Lara",
  "Lourdes", "Magliman", "Maimpis", "Malino", "Malpitic", "Pandaras", "Panipuan",
  "Pulung Bulo", "Quebiawan", "Saguin", "San Agustin", "San Felipe", "San Isidro",
  "San Jose", "San Juan", "San Nicolas", "San Pedro Cutud", "Santa Lucia",
  "Santa Teresita", "Santo Niño", "Santo Rosario", "Sindalan", "Telabastagan",
];

const context = {
  barangayNames: new Set(["Sindalan", "Del Pilar"]),
  existingPermitNos: new Set<string>(),
};

describe("prepareImport", () => {
  it("accepts canonical rows and reports the mapping", () => {
    const csv = [
      "permit_no,business_name,owner_name,address,barangay,category,declared_floor_area,gross_sales,employees,lat,lng",
      "SF-1,Alpha Trading,Ana,Sindalan,Sindalan,retail,120,2160000,6,15.07,120.68",
      "SF-2,Beta Eatery,Jose,Del Pilar,Del Pilar,food service,80,1800000,5,15.02,120.66",
    ].join("\n");

    const result = prepareImport(csv, context);

    expect(result.accepted).toHaveLength(2);
    expect(result.report.filter((row) => row.status === "rejected")).toHaveLength(0);
    expect(result.mapped.permit_no).toBe("permit_no");
    expect(result.accepted[1]!.category).toBe("food_service");
  });

  it("matches common export headers instead of requiring canonical names", () => {
    const csv = [
      "Permit Number,Business Name,Barangay,Business Type,Floor Area,Gross Sales",
      "SF-3,Gamma Hardware,Sindalan,Retail,300,5400000",
    ].join("\n");

    const result = prepareImport(csv, context);

    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0]!.declared_floor_area).toBe(300);
    expect(result.accepted[0]!.category).toBe("retail");
  });

  it("rejects rows with an unknown barangay or an unknown category", () => {
    const csv = [
      "permit_no,business_name,barangay,category,declared_floor_area,gross_sales",
      "SF-4,Delta Shop,Atlantis,retail,50,900000",
      "SF-5,Epsilon Shop,Sindalan,spaceport,50,900000",
    ].join("\n");

    const result = prepareImport(csv, context);

    expect(result.accepted).toHaveLength(0);
    expect(result.report[0]!.reasons.join(" ")).toContain("not configured");
    expect(result.report[1]!.reasons.join(" ")).toContain("Unknown business type");
  });

  it("rejects duplicate permit numbers inside the file and against the registry", () => {
    const csv = [
      "permit_no,business_name,barangay,category,declared_floor_area,gross_sales",
      "SF-6,Zeta Shop,Sindalan,retail,50,900000",
      "SF-6,Zeta Shop Two,Sindalan,retail,60,1000000",
      "SF-7,Eta Shop,Sindalan,retail,70,1100000",
    ].join("\n");

    const result = prepareImport(csv, {
      barangayNames: context.barangayNames,
      existingPermitNos: new Set(["SF-7"]),
    });

    expect(result.accepted).toHaveLength(1);
    expect(result.report[1]!.reasons.join(" ")).toContain("duplicated");
    expect(result.report[2]!.reasons.join(" ")).toContain("already exists");
  });

  it("rejects negative amounts and bad coordinates", () => {
    const csv = [
      "permit_no,business_name,barangay,category,declared_floor_area,gross_sales,lat,lng",
      "SF-8,Theta Shop,Sindalan,retail,-1,900000,91,120",
    ].join("\n");

    const result = prepareImport(csv, context);

    expect(result.accepted).toHaveLength(0);
    expect(result.report[0]!.reasons.join(" ")).toContain("floor area");
    expect(result.report[0]!.reasons.join(" ")).toContain("Latitude");
  });

  it("throws a readable error when a required column is missing", () => {
    const csv = ["business_name,barangay,category,declared_floor_area,gross_sales", "X,Sindalan,retail,1,2"].join("\n");

    expect(() => prepareImport(csv, context)).toThrow(/Missing required columns/);
  });

  it("imports the public masterlist without a permit number or turnover", () => {
    const csv = [
      "business_name,business_phone,business_address,barangay,business_line",
      "UZOH HIS AND HER SALON,406-4776,Macabakle,Dolores,SERVICES",
      "ABC Retail,0917,123 Main,Sta. Lucia,RETAILERS E",
    ].join("\n");

    const result = prepareImport(
      csv,
      { barangayNames: new Set(["Dolores", "Santa Lucia"]), existingPermitNos: new Set() },
      { registryOnly: true },
    );

    expect(result.accepted).toHaveLength(2);
    expect(result.accepted[0]!.permit_no).toMatch(/^REG-[0-9A-F]{10}$/);
    expect(result.accepted[0]!.gross_sales).toBe(0);
    expect(result.accepted[0]!.registry_only).toBe(true);
    expect(result.accepted[0]!.tax_category).toBe("services");
    expect(result.accepted[1]!.barangay).toBe("Santa Lucia");
    expect(result.accepted[1]!.tax_category).toBe("retailer_essential");
  });

  it("accepts every row of the committed masterlist sample", () => {
    const csv = readFileSync(
      new URL("../../scripts/fixtures/csfp-business-masterlist-sample.csv", import.meta.url),
      "utf8",
    );

    const result = prepareImport(
      csv,
      { barangayNames: new Set(OFFICIAL_BARANGAYS), existingPermitNos: new Set() },
      { registryOnly: true },
    );

    const rejected = result.report.filter((row) => row.status === "rejected");
    expect(rejected.map((row) => `row ${row.row}: ${row.reasons.join(" ")}`)).toEqual([]);
    expect(result.accepted).toHaveLength(400);
  });
});

