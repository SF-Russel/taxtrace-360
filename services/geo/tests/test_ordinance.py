import json
from decimal import Decimal
from pathlib import Path

from app.tax import Bracket, compute_tax, default_tax_category

CONFIG = Path(__file__).resolve().parents[3] / "config" / "tax-schedule-2017-033.json"
SCHEDULE = json.loads(CONFIG.read_text(encoding="utf-8"))


def brackets(category: str) -> list[Bracket]:
    return [
        {
            "min_gross": Decimal(str(row[0])),
            "max_gross": None,
            "base_tax": Decimal(str(row[1])),
            "marginal_rate": Decimal(str(row[2])),
            "label": str(row[3]),
        }
        for row in SCHEDULE["categories"][category]["brackets"]
    ]


def test_retailer_other_uses_three_point_three_then_one_point_six_five() -> None:
    table = brackets("retailer_other")
    # 3.30% of 200,000
    assert compute_tax(Decimal("200000"), table) == Decimal("6600.00")
    # 13,200 + 1.65% of 600,000
    assert compute_tax(Decimal("1000000"), table) == Decimal("23100.00")


def test_retailer_essential_is_half_the_other_rate() -> None:
    table = brackets("retailer_essential")
    assert compute_tax(Decimal("200000"), table) == Decimal("3300.00")
    # 6,600 + 0.83% of 600,000
    assert compute_tax(Decimal("1000000"), table) == Decimal("11580.00")


def test_small_retailer_is_left_to_the_barangay() -> None:
    assert compute_tax(Decimal("50000"), brackets("retailer_other")) == Decimal("0.00")


def test_wholesaler_uses_step_brackets() -> None:
    table = brackets("wholesaler")
    assert compute_tax(Decimal("1400000"), table) == Decimal("15000.00")
    assert compute_tax(Decimal("1600000"), table) == Decimal("15000.00")


def test_services_top_bracket_has_a_marginal_rate() -> None:
    table = brackets("services")
    assert compute_tax(Decimal("1500000"), table) == Decimal("18975.00")
    # 18,975 + 0.6875% of 1,000,000
    assert compute_tax(Decimal("3000000"), table) == Decimal("25850.00")


def test_manufacturer_top_bracket() -> None:
    # 40,218.75 + 0.4125% of 3,500,000
    assert compute_tax(Decimal("10000000"), brackets("manufacturer")) == Decimal("54656.25")


def test_bank_is_a_flat_percentage_of_receipts() -> None:
    assert compute_tax(Decimal("1000000"), brackets("bank")) == Decimal("8250.00")


def test_peddler_pays_the_flat_fee() -> None:
    assert compute_tax(Decimal("100000"), brackets("peddler")) == Decimal("82.50")


def test_registry_categories_map_to_section_51() -> None:
    assert default_tax_category("retail") == "retailer_other"
    assert default_tax_category("manufacturing") == "manufacturer"
    assert default_tax_category("food_service") == "services"
    assert default_tax_category(None) == "services"
    assert default_tax_category("spaceport") == "services"
