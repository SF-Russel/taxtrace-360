export type Assessment = {
  footprint_ratio: string;
  size_class: string;
  declared_tax: string;
  assessed_tax: string;
  estimated_gap: string;
  implied_gross_sales: string;
  flagged: boolean;
  bracket_label: string;
};

export type EvaluateResult = {
  case_id: number | null;
  status: string | null;
  flagged: boolean;
  assessment: Assessment;
  barangay: string | null;
  address: string;
};

export async function evaluateDetection(detectionId: number): Promise<EvaluateResult> {
  const baseUrl = process.env.GEO_SERVICE_URL ?? "http://localhost:8000";
  const response = await fetch(`${baseUrl}/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ detection_id: detectionId }),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Geo service returned ${response.status}: ${detail.slice(0, 300)}`);
  }

  return (await response.json()) as EvaluateResult;
}
