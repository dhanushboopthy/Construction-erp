"""Projects (SPEC rule B19): progress is billed value over contract value; the status is worked
out, not typed, apart from "on hold" and "completed", which the owner sets."""

from datetime import date
from decimal import Decimal

import pytest

from app.domain.projects import ProjectStatus, progress_pct, project_status

D = Decimal
TODAY = date(2026, 11, 6)


class TestProgress:
    @pytest.mark.parametrize(
        ("billed", "contract", "expected"),
        [
            ("0", "100000", "0.00"),
            ("25000", "100000", "25.00"),
            ("100000", "100000", "100.00"),
            ("33333.33", "100000", "33.33"),
            ("120000", "100000", "120.00"),  # over-billed shows above 100
            ("500", "0", "0.00"),  # no contract value: nothing to measure against
        ],
    )
    def test_billed_over_contract(self, billed, contract, expected):
        assert progress_pct(D(billed), D(contract)) == D(expected)

    def test_rounds_half_up_to_two_places(self):
        assert progress_pct(D("1"), D("8")) == D("12.50")
        assert progress_pct(D("2"), D("3")) == D("66.67")


def status(**kw):
    base = {
        "contract": D("100000"),
        "billed": D("20000"),
        "end_date": date(2027, 3, 31),
        "today": TODAY,
        "on_hold": False,
        "completed_on": None,
    }
    return project_status(**(base | kw))


class TestStatus:
    def test_in_progress_when_on_time_and_within_contract(self):
        assert status() is ProjectStatus.IN_PROGRESS

    def test_no_end_date_never_runs_late(self):
        assert status(end_date=None) is ProjectStatus.IN_PROGRESS

    def test_the_end_date_itself_is_still_on_time(self):
        assert status(end_date=TODAY) is ProjectStatus.IN_PROGRESS

    def test_at_risk_the_day_after_the_end_date(self):
        assert status(end_date=date(2026, 11, 5)) is ProjectStatus.AT_RISK

    def test_at_risk_when_billed_beyond_the_contract(self):
        assert status(billed=D("100000.01")) is ProjectStatus.AT_RISK

    def test_billed_exactly_the_contract_is_not_at_risk(self):
        assert status(billed=D("100000")) is ProjectStatus.IN_PROGRESS

    def test_on_hold_beats_late(self):
        assert status(on_hold=True, end_date=date(2026, 1, 1)) is ProjectStatus.ON_HOLD

    def test_completed_beats_everything(self):
        assert (
            status(completed_on=date(2026, 10, 1), on_hold=True, end_date=date(2026, 1, 1))
            is ProjectStatus.COMPLETED
        )
