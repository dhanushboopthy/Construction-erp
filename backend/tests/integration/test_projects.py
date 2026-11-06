"""Projects (SPEC rule B19): a customer's job at one of their sites. Billed value comes from the
bills to that site; counter staff never see contract value or progress."""

import pytest

from tests.conftest import login
from tests.integration.test_sales import body, day, line, post, world  # noqa: F401

pytestmark = pytest.mark.integration

COUNTER = ("counter1", "counter-pass-123")
ACCOUNTANT = ("accounts", "accounts-pass-123")
URL = "/api/v1/projects"


def make(client, world, **extra):  # noqa: F811
    return client.post(
        URL,
        headers=world["owner"],
        json={
            "name": "Hosur warehouse",
            "party_id": world["ravi"]["id"],
            "site_id": world["sites"]["Hosur site"],
            "contract_value": "1000000",
            "start_date": day(10),
            "end_date": day(-60),
        }
        | extra,
    )


def test_a_new_project_has_no_progress_and_is_in_progress(client, world):  # noqa: F811
    made = make(client, world)
    assert made.status_code == 201
    out = made.json()
    assert out["billed"] == "0.00"
    assert out["progress_pct"] == "0.00"
    assert out["status"] == "in_progress"
    assert out["party_name"] == "Ravi Builders"
    assert out["site_name"] == "Hosur site"


def test_progress_is_the_taxable_value_billed_to_the_site(client, world):  # noqa: F811
    made = make(client, world).json()
    # One tonne of TMT at 56,000 a tonne is 56,000 before GST.
    bill = post(
        client,
        world,
        body(world, [line(world, "tmt", "1", "ton")], site="Hosur site"),
    )
    assert bill.status_code == 201
    out = client.get(f"{URL}/{made['id']}", headers=world["owner"]).json()
    assert out["billed"] == "56000.00"
    assert out["progress_pct"] == "5.60"
    # A bill to another site of the same customer is not counted.
    post(client, world, body(world, [line(world, "tmt", "1", "ton")], site="Chennai site"))
    again = client.get(f"{URL}/{made['id']}", headers=world["owner"]).json()
    assert again["billed"] == "56000.00"


def test_past_the_end_date_is_at_risk_and_on_hold_or_completed_win(client, world):  # noqa: F811
    late = make(client, world, end_date=day(1)).json()
    assert late["status"] == "at_risk"
    held = client.patch(
        f"{URL}/{late['id']}", headers=world["owner"], json={"on_hold": True}
    ).json()
    assert held["status"] == "on_hold"
    done = client.patch(
        f"{URL}/{late['id']}", headers=world["owner"], json={"completed": True}
    ).json()
    assert done["status"] == "completed"
    assert done["completed_on"] == day(0)
    reopened = client.patch(
        f"{URL}/{late['id']}", headers=world["owner"], json={"completed": False, "on_hold": False}
    ).json()
    assert reopened["status"] == "at_risk"


def test_counts_for_the_dashboard_and_the_status_filter(client, world):  # noqa: F811
    make(client, world)
    make(client, world, name="Late job", end_date=day(1))
    counts = client.get(f"{URL}/counts", headers=world["owner"]).json()
    assert counts == {"in_progress": 1, "at_risk": 1, "completed": 0, "on_hold": 0, "total": 2}
    only = client.get(URL, headers=world["owner"], params={"status": "at_risk"}).json()
    assert [p["name"] for p in only] == ["Late job"]
    found = client.get(URL, headers=world["owner"], params={"q": "hosur"}).json()
    assert [p["name"] for p in found] == ["Hosur warehouse"]


def test_the_site_must_belong_to_the_customer_and_dates_must_be_in_order(client, world):  # noqa: F811
    other = client.post(
        "/api/v1/parties",
        headers=world["owner"],
        json={
            "name": "Other Co",
            "type": "customer",
            "state_code": "33",
            "sites": [{"name": "Other site", "state_code": "33"}],
        },
    ).json()
    wrong = make(client, world, site_id=other["sites"][0]["id"])
    assert wrong.status_code == 404
    backwards = make(client, world, end_date=day(20))
    assert backwards.status_code == 422 or backwards.json()["code"] == "DATES_OUT_OF_ORDER"
    assert make(client, world).status_code == 201
    assert make(client, world).status_code == 409


def test_a_supplier_cannot_have_a_project(client, world):  # noqa: F811
    wrong = make(client, world, party_id=world["supplier"]["id"])
    assert wrong.status_code == 409
    assert wrong.json()["code"] == "NOT_A_CUSTOMER"


def test_the_accountant_reads_and_the_counter_is_refused(client, world):  # noqa: F811
    made = make(client, world).json()
    accountant = login(client, *ACCOUNTANT)
    assert client.get(URL, headers=accountant).status_code == 200
    counter = login(client, *COUNTER)
    assert client.get(URL, headers=counter).status_code == 403
    assert client.get(f"{URL}/counts", headers=counter).status_code == 403
    assert client.get(f"{URL}/{made['id']}", headers=counter).status_code == 403
    assert client.post(URL, headers=counter, json={}).status_code == 403
