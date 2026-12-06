"""Convert the city's published business masterlist PDF into a CSV.

The PDF is text-based and laid out with visible cell rectangles, so pdfplumber
recovers the five columns without OCR. Wrapped cells come back with an embedded
newline; those are collapsed into a single space.

Usage:
    python tools/pdf_masterlist_to_csv.py masterlist.pdf out.csv
    python tools/pdf_masterlist_to_csv.py masterlist.pdf out.csv --sample 250

Only the columns the city publishes are emitted:
    business_name, business_phone, business_address, barangay, business_line

Turnover, TIN, and coordinates are not in this document; they live in e-BPLS and
the Treasurer's assessment records.
"""

from __future__ import annotations

import argparse
import csv
import sys
from pathlib import Path

import pdfplumber

HEADERS = ["BUSINESS NAME", "BUSINESS PHONE", "BUSINESS ADDRESS", "BARANGAY", "BUSINESS LINE"]


def clean(value: str | None) -> str:
    if not value:
        return ""
    text = value.replace("\u00a0", " ")
    return " ".join(text.split()).strip()


def is_header(row: list[str]) -> bool:
    return [cell.upper() for cell in row[:5]] == HEADERS


def rows_from_pdf(path: Path) -> list[list[str]]:
    collected: list[list[str]] = []
    with pdfplumber.open(path) as pdf:
        for page_number, page in enumerate(pdf.pages, start=1):
            for table in page.extract_tables():
                for raw in table:
                    if raw is None or all(cell in (None, "") for cell in raw):
                        continue
                    cells = [clean(cell) for cell in raw[:5]]
                    cells += [""] * (5 - len(cells))
                    if is_header(cells):
                        continue
                    if not cells[0] and not cells[2]:
                        continue
                    collected.append(cells)
            if page_number % 25 == 0:
                print(f"  read {page_number} pages, {len(collected)} rows", file=sys.stderr)
    return collected


def sample_evenly(rows: list[list[str]], size: int) -> list[list[str]]:
    if size <= 0 or size >= len(rows):
        return rows
    step = len(rows) / size
    return [rows[int(index * step)] for index in range(size)]


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path, help="downloaded business masterlist PDF")
    parser.add_argument("csv", type=Path, help="destination CSV")
    parser.add_argument(
        "--sample",
        type=int,
        default=0,
        help="keep an evenly spaced subset of N rows instead of all of them",
    )
    args = parser.parse_args(argv[1:])

    if not args.pdf.exists():
        print(f"missing input: {args.pdf}", file=sys.stderr)
        return 1

    rows = rows_from_pdf(args.pdf)
    total = len(rows)
    rows = sample_evenly(rows, args.sample)

    args.csv.parent.mkdir(parents=True, exist_ok=True)
    with args.csv.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(
            [
                "business_name",
                "business_phone",
                "business_address",
                "barangay",
                "business_line",
            ]
        )
        writer.writerows(rows)

    print(f"wrote {len(rows)} of {total} rows to {args.csv}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
