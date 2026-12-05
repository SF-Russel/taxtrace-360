from decimal import Decimal

import pytest

from app.tax import Bracket, assess, compute_tax, find_bracket, size_class

BRACKETS: list[Bracket] = [
    {
        "min_gross": Decimal("0"),
        "max_gross": Decimal("400000"),
        "base_tax": Decimal("200"),
        "marginal_rate": Decimal("0.005"),
        "label": "Up to 400,000",
    },
    {
        "min_gross": Decimal("400000"),
        "max_gross": Decimal("800000"),
        "base_tax": Decimal("2200"),
        "marginal_rate": Decimal("0.0055"),
        "label": "400,001 to 800,000",
    },
    {
        "min_gross": Decimal("800000"),
        "max_gross": None,
        "base_tax": Decimal("4400"),
        "marginal_rate": Decimal("0.006"),
        "label": "Above 800,000",
    },
]


def test_tax_at_zero_is_zero() -> None:
    assert compute_tax(Decimal("0"), BRACKETS) == Decimal("0.00")


def test_tax_uses_base_plus_marginal_rate() -> None:
    # 200 + 0.5% of 100,000 = 700
    assert compute_tax(Decimal("100000"), BRACKETS) == Decimal("700.00")


def test_bracket_boundary_is_continuous() -> None:
    bracket = find_bracket(Decimal("400000"), BRACKETS)
    assert bracket["label"] == "400,001 to 800,000"
    assert compute_tax(Decimal("400000"), BRACKETS) == Decimal("2200.00")
    assert compute_tax(Decimal("399999.99"), BRACKETS) == Decimal("2200.00")


def test_tax_rounds_half_up_to_centavos() -> None:
    assert compute_tax(Decimal("100001"), BRACKETS) == Decimal("700.01")


def test_size_class_boundaries() -> None:
    assert size_class(Decimal("49.9")) == "micro"
    assert size_class(Decimal("50")) == "micro_small"
    assert size_class(Decimal("199.9")) == "micro_small"
    assert size_class(Decimal("200")) == "small_medium"
    assert size_class(Decimal("999.9")) == "small_medium"
    assert size_class(Decimal("1000")) == "medium_large"


def test_assess_flags_at_exactly_one_and_a_half() -> None:
    result = assess(
        declared_gross_sales=Decimal("500000"),
        declared_area=Decimal("100"),
        measured_area=Decimal("150"),
        brackets=BRACKETS,
        threshold=Decimal("1.5"),
        unregistered=False,
    )
    assert result["footprint_ratio"] == Decimal("1.5000")
    assert result["flagged"] is True
    assert result["implied_gross_sales"] == Decimal("750000.00")
    # declared 2,200 + 0.55% of 100,000 = 2,750
    assert result["declared_tax"] == Decimal("2750.00")
    # assessed 2,200 + 0.55% of 350,000 = 4,125
    assert result["assessed_tax"] == Decimal("4125.00")
    assert result["estimated_gap"] == Decimal("1375.00")


def test_assess_does_not_flag_below_threshold() -> None:
    result = assess(
        declared_gross_sales=Decimal("500000"),
        declared_area=Decimal("100"),
        measured_area=Decimal("140"),
        brackets=BRACKETS,
        threshold=Decimal("1.5"),
        unregistered=False,
    )
    assert result["flagged"] is False
    assert result["estimated_gap"] == Decimal("0.00")


def test_assess_handles_zero_declared_area() -> None:
    result = assess(
        declared_gross_sales=Decimal("300000"),
        declared_area=Decimal("0"),
        measured_area=Decimal("120"),
        brackets=BRACKETS,
        threshold=Decimal("1.5"),
        unregistered=False,
    )
    assert result["footprint_ratio"] == Decimal("0.0000")
    assert result["flagged"] is False


def test_unregistered_uses_estimated_sales_and_full_gap() -> None:
    result = assess(
        declared_gross_sales=Decimal("0"),
        declared_area=Decimal("0"),
        measured_area=Decimal("300"),
        brackets=BRACKETS,
        threshold=Decimal("1.5"),
        unregistered=True,
        estimated_gross_sales=Decimal("900000"),
    )
    assert result["flagged"] is True
    assert result["declared_tax"] == Decimal("0.00")
    # 4,400 + 0.6% of 100,000 = 5,000
    assert result["assessed_tax"] == Decimal("5000.00")
    assert result["estimated_gap"] == Decimal("5000.00")


def test_assess_requires_a_bracket() -> None:
    with pytest.raises(ValueError):
        compute_tax(Decimal("1000"), [])
