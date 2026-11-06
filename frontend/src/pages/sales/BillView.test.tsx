import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { createQueryClient } from "@/api/queryClient";
import { App } from "@/App";
import { COUNTER, mockApi, OWNER, page, session } from "@/test/mockApi";

function renderAt(path: string) {
  window.history.pushState({}, "", path);
  return render(<App client={createQueryClient()} />);
}

afterEach(() => vi.unstubAllGlobals());

const SUMMARY = {
  id: 7,
  number: "S1/26-27/00001",
  invoice_date: "2026-10-09",
  party_id: 21,
  party_name: "Ravi Traders",
  location_id: 1,
  location_code: "S1",
  supply_type: "B2B",
  grand_total: "66080.00",
  status: "posted",
};

const LINE = {
  id: 1,
  line_no: 1,
  item_id: 10,
  description: "TMT bar 12 mm Fe500D",
  hsn: "72142090",
  unit: "ton",
  quantity: "1.000",
  base_qty: "1000.000",
  base_unit: "kg",
  rate: "56.000000",
  rate_source: "market",
  discount: "0.00",
  discount_reason: null,
  taxable: "56000.00",
  gst_rate: "18.00",
  cgst: "5040.00",
  sgst: "5040.00",
  igst: "0.00",
  line_total: "66080.00",
  fulfilment_source: "shop",
  source_location_id: 1,
  stock_after: "4000.000",
  returned_qty: "0.000",
};

const DETAIL = {
  ...SUMMARY,
  cancelled_by: null,
  financial_year: "26-27",
  site_id: null,
  bill_to_name: "Ravi Traders",
  bill_to_address: "12 Mount Road",
  bill_to_gstin: "33ABCDE1234F1Z5",
  ship_to_name: null,
  ship_to_address: null,
  ship_to_gstin: null,
  place_of_supply: "33",
  supply_kind: "intra_state",
  due_date: null,
  taxable_value: "56000.00",
  cgst: "5040.00",
  sgst: "5040.00",
  igst: "0.00",
  round_off: "0.00",
  pending_balance_at_billing: "0.00",
  paid_at_billing: "0.00",
  vehicle_no: null,
  remark: "Deliver before noon",
  lines: [LINE],
};

describe("Sales bill view", () => {
  it("shows the seller, the customer, the lines and the tax by rate", async () => {
    mockApi({
      ...session(COUNTER),
      "GET /invoices/7": () => ({ body: DETAIL }),
      "GET /attachments": () => ({ body: [] }),
    });
    renderAt("/sales/7");

    expect(await screen.findByRole("heading", { name: "Sales Bill S1/26-27/00001" })).toBeVisible();
    const buyer = screen.getByRole("article", { name: "Bill to" });
    expect(within(buyer).getByText("Ravi Traders")).toBeVisible();
    expect(within(buyer).getByText("GSTIN 33ABCDE1234F1Z5")).toBeVisible();
    expect(screen.getByRole("article", { name: "Seller" })).toBeVisible();
    const items = screen.getByRole("table", { name: "Items on this bill" });
    expect(within(items).getByText("TMT bar 12 mm Fe500D")).toBeVisible();
    expect(within(items).getByText("18%")).toBeVisible();
    const summary = screen.getByRole("article", { name: /Bill Summary/ });
    expect(within(summary).getByText("CGST")).toBeVisible();
    expect(within(summary).getByText("SGST")).toBeVisible();
    expect(within(summary).getAllByText("₹5,040.00")).toHaveLength(2);
    expect(within(summary).getByText("₹66,080.00")).toBeVisible();
    expect(screen.getByText("Deliver before noon")).toBeVisible();
    // Counter staff never see profit.
    expect(screen.queryByText(/Profit on this bill/)).toBeNull();
  });

  it("offers Print, Download and Share, and goes back to the list by the breadcrumb", async () => {
    const user = userEvent.setup();
    mockApi({
      ...session(OWNER),
      "GET /invoices/7": () => ({ body: { ...DETAIL, profit: "1000.00" } }),
      "GET /attachments": () => ({ body: [] }),
      "GET /invoices": () => ({ body: page([SUMMARY]) }),
    });
    renderAt("/sales/7");

    await screen.findByRole("heading", { name: "Sales Bill S1/26-27/00001" });
    expect(screen.getByRole("button", { name: /Print/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Download PDF/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Share/ })).toBeVisible();
    expect(screen.getByText("Profit on this bill: ₹1,000.00")).toBeVisible();

    await user.click(screen.getByRole("link", { name: "Sales Bills" }));
    expect(await screen.findByRole("table", { name: "Sales bills" })).toBeVisible();
  });

  it("says so when the bill cannot be found", async () => {
    mockApi({
      ...session(OWNER),
      "GET /invoices/99": () => ({ status: 404, body: { code: "NOT_FOUND", message: "x" } }),
    });
    renderAt("/sales/99");
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be found");
  });
});
