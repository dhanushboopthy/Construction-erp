import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { createQueryClient } from "@/api/queryClient";
import { App } from "@/App";
import { COUNTER, mockApi, page, PARTY, S1, session, TMT_ITEM } from "@/test/mockApi";

afterEach(() => vi.unstubAllGlobals());

const line = (gst: string, taxable: string, tax: string, cgst: string, sgst: string) => ({
  item_id: 10,
  description: "TMT bar 12 mm Fe500D",
  unit: "ton",
  quantity: "1.000",
  base_qty: "1000.000",
  base_unit: "kg",
  rate: "56.000000",
  rate_source: "market",
  discount: "0.00",
  taxable,
  gst_rate: gst,
  tax,
  cgst,
  sgst,
  igst: "0.00",
  line_total: "0.00",
  fulfilment_source: "shop",
  stock_available: "5000.000",
  stock_after: "4000.000",
  problems: [],
});

const PREVIEW = {
  place_of_supply: "33",
  supply_kind: "intra_state",
  supply_type: "B2B",
  pending_balance: "0.00",
  taxable_value: "30000.30",
  cgst: "2700.03",
  sgst: "2700.03",
  igst: "0.00",
  round_off: "0.00",
  grand_total: "35400.36",
  paid_now: "0.00",
  balance_due: "35400.36",
  invoice_problems: [],
  needs_owner: false,
  approvals_needed: [],
  can_save: true,
  lines: [
    line("18.00", "10000.10", "1800.02", "900.01", "900.01"),
    line("18.00", "10000.10", "1800.02", "900.01", "900.01"),
    line("12.00", "10000.10", "1200.01", "600.01", "600.00"),
  ],
};

const CUSTOMER = { ...PARTY, gstin: "33ABCDE1234F1Z5", phone: "9876543210", credit_days: 10 };

async function open(customer = CUSTOMER) {
  const user = userEvent.setup();
  mockApi({
    ...session(COUNTER),
    "GET /items": () => ({ body: page([TMT_ITEM]) }),
    "GET /parties": () => ({ body: page([customer]) }),
    "GET /locations": () => ({ body: [S1] }),
    "GET /invoices": () => ({ body: page([]) }),
    "POST /invoices/preview": () => ({ body: PREVIEW }),
  });
  window.history.pushState({}, "", "/sales/new");
  render(<App client={createQueryClient()} />);
  await screen.findByRole("option", { name: "Ravi Builders" });
  return user;
}

describe("New sales bill details", () => {
  it("shows the customer's GSTIN, phone and payment terms read-only", async () => {
    const user = await open();
    await user.selectOptions(screen.getByLabelText("Customer"), "20");
    const facts = screen.getByTestId("customer-facts");
    expect(within(facts).getByText(/33ABCDE1234F1Z5/)).toBeVisible();
    expect(within(facts).getByText(/9876543210/)).toBeVisible();
    const terms = screen.getByLabelText("Payment Terms");
    expect(terms).toHaveAttribute("readonly");
    expect((terms as HTMLInputElement).value).toMatch(/^10 days \(due \d+ \w+ \d{4}\)$/);
  });

  it("says Immediate when the customer has no credit days", async () => {
    const user = await open({ ...CUSTOMER, credit_days: null as unknown as number });
    await user.selectOptions(screen.getByLabelText("Customer"), "20");
    expect(screen.getByLabelText("Payment Terms")).toHaveValue("Immediate");
  });

  it("shows GST % on each line and one tax row per rate in the summary", async () => {
    const user = await open();
    await user.selectOptions(screen.getByLabelText("Customer"), "20");
    await user.selectOptions(screen.getByLabelText("Item 1"), "10");
    await user.type(screen.getByLabelText("Quantity"), "1");

    expect(await screen.findByTestId("line-gst-0", {}, { timeout: 3000 })).toHaveTextContent(
      "GST % 18%",
    );
    // Rows are summed from the server's line figures, exactly: 1800.02 + 1800.02 = 3,600.04.
    const eighteen = screen.getByTestId("tax-rate-18");
    expect(eighteen).toHaveTextContent("GST 18%");
    expect(eighteen).toHaveTextContent("3,600.04");
    expect(screen.getByTestId("tax-rate-12")).toHaveTextContent("1,200.01");
    // The CGST / SGST split per rate is the sum of the server's line figures.
    expect(screen.getByTestId("tax-rate-18-cgst")).toHaveTextContent("CGST 9%");
    expect(screen.getByTestId("tax-rate-18-cgst")).toHaveTextContent("1,800.02");
    expect(screen.getByTestId("tax-rate-12-sgst")).toHaveTextContent("SGST 6%");
    expect(screen.getByTestId("tax-rate-12-sgst")).toHaveTextContent("600.00");
    // The server's own totals are still shown, untouched.
    expect(screen.getByText("₹35,400.36")).toBeVisible();
    expect(screen.getAllByText("2,700.03")).toHaveLength(2);
  });

  it("titles the item and extra sections as cards", async () => {
    await open();
    expect(screen.getByRole("region", { name: "Add Items" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Additional Details" })).toBeVisible();
  });
});
