export function peso(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "₱0.00";
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(amount);
}

export function compactPeso(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "₱0";
  if (Math.abs(amount) >= 1_000_000) return `₱${(amount / 1_000_000).toFixed(2)}M`;
  if (Math.abs(amount) >= 1_000) return `₱${(amount / 1_000).toFixed(1)}k`;
  return `₱${amount.toFixed(0)}`;
}

export function number(value: string | number | null | undefined, digits = 0): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "0";
  return new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

export function dateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function percent(value: string | number | null | undefined, digits = 0): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "0%";
  return `${(amount * 100).toFixed(digits)}%`;
}

export function sizeClassLabel(value: string): string {
  switch (value) {
    case "micro":
      return "Micro (under 50 sqm)";
    case "micro_small":
      return "Micro to small (50 to 200 sqm)";
    case "small_medium":
      return "Small to medium (200 to 1,000 sqm)";
    case "medium_large":
      return "Medium to large (over 1,000 sqm)";
    default:
      return value;
  }
}
