export const CATEGORY_OPTIONS = [
  { value: "retail", label: "Retail" },
  { value: "food_service", label: "Food service" },
  { value: "services", label: "Services" },
  { value: "wholesale", label: "Wholesale" },
  { value: "manufacturing", label: "Manufacturing" },
  { value: "health", label: "Health" },
  { value: "education", label: "Education" },
  { value: "accommodation", label: "Accommodation" },
  { value: "transport", label: "Transport" },
  { value: "real_estate", label: "Real estate" },
  { value: "other", label: "Other" },
] as const;

export const categoryLabels: Record<string, string> = Object.fromEntries(
  CATEGORY_OPTIONS.map((option) => [option.value, option.label]),
);

export function categoryLabel(value: string): string {
  return categoryLabels[value] ?? value;
}
