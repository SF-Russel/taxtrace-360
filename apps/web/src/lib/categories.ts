export const CATEGORY_OPTIONS = [
  { value: "retail", label: "Retail" },
  { value: "food_service", label: "Food service" },
  { value: "services", label: "Services" },
  { value: "wholesale", label: "Wholesale" },
  { value: "manufacturing", label: "Manufacturing" },
  { value: "contractor", label: "Contractor" },
  { value: "bank", label: "Bank / financial" },
  { value: "health", label: "Health" },
  { value: "education", label: "Education" },
  { value: "accommodation", label: "Accommodation" },
  { value: "transport", label: "Transport" },
  { value: "real_estate", label: "Real estate" },
  { value: "peddler", label: "Peddler" },
  { value: "other", label: "Other" },
] as const;

export const categoryLabels: Record<string, string> = Object.fromEntries(
  CATEGORY_OPTIONS.map((option) => [option.value, option.label]),
);

export function categoryLabel(value: string): string {
  return categoryLabels[value] ?? value;
}

export const TAX_CATEGORY_OPTIONS = [
  { value: "manufacturer", label: "Manufacturers (Sec. 51a)" },
  { value: "manufacturer_essential", label: "Manufacturers, essential (Sec. 51c)" },
  { value: "wholesaler", label: "Wholesalers and dealers (Sec. 51b)" },
  { value: "wholesaler_essential", label: "Wholesalers, essential (Sec. 51d)" },
  { value: "retailer_essential", label: "Retailers, essential (Sec. 51e)" },
  { value: "retailer_other", label: "Retailers, other (Sec. 51f)" },
  { value: "contractor", label: "Contractors (Sec. 51g)" },
  { value: "bank", label: "Banks and financial (Sec. 51h)" },
  { value: "services", label: "Services and restaurants (Sec. 51i)" },
  { value: "peddler", label: "Peddlers (Sec. 51j)" },
] as const;

export const taxCategoryLabels: Record<string, string> = Object.fromEntries(
  TAX_CATEGORY_OPTIONS.map((option) => [option.value, option.label]),
);

export function taxCategoryLabel(value: string): string {
  return taxCategoryLabels[value] ?? value;
}
