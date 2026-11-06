"""Project maths (SPEC rule B19). No database, no clock: today is passed in.

A project is a customer's job at one of their sites, with a contract value and dates. Progress is
the value billed to that site over the contract value. The status is worked out from the facts;
only "on hold" and "completed" are set by the owner.
"""

from datetime import date
from decimal import Decimal
from enum import StrEnum

from app.domain.money import ZERO, money


class ProjectStatus(StrEnum):
    IN_PROGRESS = "in_progress"
    AT_RISK = "at_risk"
    COMPLETED = "completed"
    ON_HOLD = "on_hold"


def progress_pct(billed: Decimal, contract: Decimal) -> Decimal:
    """Billed value as a percentage of the contract, to two places. It can pass 100 when more
    than the contract was billed. A contract of nothing has no progress to measure."""
    if contract <= ZERO:
        return money(ZERO)
    return money(billed * 100 / contract)


def project_status(
    *,
    contract: Decimal,
    billed: Decimal,
    end_date: date | None,
    today: date,
    on_hold: bool,
    completed_on: date | None,
) -> ProjectStatus:
    """Completed beats on hold, which beats at risk. At risk is the day after the end date has
    passed, or more billed than the contract."""
    if completed_on is not None:
        return ProjectStatus.COMPLETED
    if on_hold:
        return ProjectStatus.ON_HOLD
    if end_date is not None and today > end_date:
        return ProjectStatus.AT_RISK
    if billed > contract:
        return ProjectStatus.AT_RISK
    return ProjectStatus.IN_PROGRESS
