"""Calendar-safe, non-predictive monthly run-rate reference for the dashboard."""
from __future__ import annotations

from datetime import date
import re


def month_index(period: str | None) -> int | None:
    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", period or "") or period[:4] == "0000":
        return None
    month = date.fromisoformat(period + "-01")
    return month.year * 12 + month.month - 1


def run_rate_reference(historical: list[dict], forecast_months: int) -> list[dict]:
    """Hold the mean of the latest three consecutive real months for at most 3 months.

    This is a static budget comparison, not a statistical forecast. Missing
    months and incomplete histories produce no reference rather than fake zeros.
    """
    return project_monthly_level(historical, min(forecast_months, 3))


def project_monthly_level(historical: list[dict], months_requested: int) -> list[dict]:
    """Extend the last three complete consecutive months as a constant planning assumption."""
    recent = historical[-3:]
    if len(recent) != 3:
        return []
    months = [month_index(point["period"]) for point in recent]
    if None in months or months[-1] - months[0] != 2 or months[1] - months[0] != 1:
        return []
    baseline = sum(point["total"] for point in recent) / 3
    output = []
    for offset in range(1, min(max(months_requested, 0), 36) + 1):
        year, month = divmod(months[-1] + offset, 12)
        output.append({"period": f"{year:04d}-{month + 1:02d}", "total": round(baseline, 6)})
    return output
