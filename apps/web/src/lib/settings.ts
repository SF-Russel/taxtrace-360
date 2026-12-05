import { sql } from "@/lib/db";

export type AppSettings = {
  crossMatchRadiusM: number;
  underDeclarationRatio: number;
  demoMode: boolean;
};

const DEFAULTS: AppSettings = {
  crossMatchRadiusM: 15,
  underDeclarationRatio: 1.5,
  demoMode: true,
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await sql<{ key: string; value: unknown }[]>`SELECT key, value FROM settings`;
  const values = new Map(rows.map((row) => [row.key, row.value]));

  const radius = Number(values.get("cross_match_radius_m") ?? DEFAULTS.crossMatchRadiusM);
  const ratio = Number(values.get("under_declaration_ratio") ?? DEFAULTS.underDeclarationRatio);
  const demo = values.get("demo_mode");

  return {
    crossMatchRadiusM: Number.isFinite(radius) ? radius : DEFAULTS.crossMatchRadiusM,
    underDeclarationRatio: Number.isFinite(ratio) ? ratio : DEFAULTS.underDeclarationRatio,
    demoMode: demo === undefined ? DEFAULTS.demoMode : demo === true,
  };
}
