from decimal import ROUND_HALF_UP, Decimal
from typing import TypedDict

MONEY = Decimal("0.01")

# Section 51 categories of Ordinance 2017-033. Each one has its own bracket
# table, so the same turnover can owe very different amounts.
TAX_CATEGORIES = (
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
)
DEFAULT_TAX_CATEGORY = "services"

BUSINESS_TO_TAX_CATEGORY: dict[str, str] = {
    "retail": "retailer_other",
    "wholesale": "wholesaler",
    "manufacturing": "manufacturer",
    "contractor": "contractor",
    "bank": "bank",
    "peddler": "peddler",
}


def default_tax_category(business_category: str | None) -> str:
    """Map a free-text registry category to its Section 51 schedule."""
    if not business_category:
        return DEFAULT_TAX_CATEGORY
    key = business_category.strip().lower()
    return BUSINESS_TO_TAX_CATEGORY.get(key, DEFAULT_TAX_CATEGORY)


class Bracket(TypedDict):
    min_gross: Decimal
    max_gross: Decimal | None
    base_tax: Decimal
    marginal_rate: Decimal
    label: str


class Assessment(TypedDict):
    footprint_ratio: Decimal
    size_class: str
    declared_tax: Decimal
    assessed_tax: Decimal
    estimated_gap: Decimal
    implied_gross_sales: Decimal
    flagged: bool
    bracket_label: str
    tax_category: str


def money(value: Decimal) -> Decimal:
    return value.quantize(MONEY, rounding=ROUND_HALF_UP)


def size_class(measured_area: Decimal) -> str:
    if measured_area < 50:
        return "micro"
    if measured_area < 200:
        return "micro_small"
    if measured_area < 1000:
        return "small_medium"
    return "medium_large"


def find_bracket(gross_sales: Decimal, brackets: list[Bracket]) -> Bracket:
    if not brackets:
        raise ValueError("At least one tax bracket is required")
    ordered = sorted(brackets, key=lambda bracket: bracket["min_gross"])
    selected = ordered[0]
    for bracket in ordered:
        if gross_sales >= bracket["min_gross"]:
            selected = bracket
    return selected


def compute_tax(gross_sales: Decimal, brackets: list[Bracket]) -> Decimal:
    """Local business tax for one year, using base + marginal rate on the excess."""
    if gross_sales <= 0:
        return Decimal("0.00")
    bracket = find_bracket(gross_sales, brackets)
    excess = gross_sales - bracket["min_gross"]
    return money(bracket["base_tax"] + (excess * bracket["marginal_rate"]))


def assess(
    *,
    declared_gross_sales: Decimal,
    declared_area: Decimal,
    measured_area: Decimal,
    brackets: list[Bracket],
    threshold: Decimal,
    unregistered: bool,
    estimated_gross_sales: Decimal | None = None,
    tax_category: str = DEFAULT_TAX_CATEGORY,
) -> Assessment:
    """Compare declared area with the measured footprint and estimate the gap.

    The pilot assumes turnover scales with floor area, so an under-declared
    structure is assessed at declared sales multiplied by the area ratio. That
    assumption is stored with every case and is shown to the reviewer.
    """
    measured = max(measured_area, Decimal("0"))
    declared_area = max(declared_area, Decimal("0"))

    if declared_area > 0:
        ratio = (measured / declared_area).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
    else:
        ratio = Decimal("0.0000")

    if unregistered:
        implied = max(estimated_gross_sales or Decimal("0"), Decimal("0"))
        declared_tax = Decimal("0.00")
        assessed_tax = compute_tax(implied, brackets)
        flagged = measured > 0
        bracket_label = find_bracket(implied, brackets)["label"] if implied > 0 and brackets else ""
    else:
        implied = declared_gross_sales
        if ratio > 1:
            implied = declared_gross_sales * ratio
        declared_tax = compute_tax(declared_gross_sales, brackets)
        assessed_tax = compute_tax(implied, brackets)
        flagged = ratio >= threshold
        bracket_label = find_bracket(implied, brackets)["label"] if implied > 0 and brackets else ""

    gap = assessed_tax - declared_tax
    if gap < 0 or not flagged:
        # Below the configured ratio there is no review lead, so the case
        # carries no recoverable estimate even though the raw difference exists.
        gap = Decimal("0.00")

    return {
        "footprint_ratio": ratio,
        "size_class": size_class(measured),
        "declared_tax": money(declared_tax),
        "assessed_tax": money(assessed_tax),
        "estimated_gap": money(gap),
        "implied_gross_sales": money(implied),
        "flagged": flagged,
        "bracket_label": bracket_label,
        "tax_category": tax_category,
    }
