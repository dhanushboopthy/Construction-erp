import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { createQueryClient } from "@/api/queryClient";
import { App } from "@/App";
import { COUNTER, mockApi, OWNER, page, PARTY, session } from "@/test/mockApi";

function renderAt(path: string) {
  window.history.pushState({}, "", path);
  return render(<App client={createQueryClient()} />);
}

afterEach(() => vi.unstubAllGlobals());

const project = (id: number, name: string, status: string, progress = "25.00") => ({
  id,
  name,
  party_id: 1,
  party_name: "Ravi Builders",
  site_id: 5,
  site_name: "Hosur site",
  contract_value: "1000000.00",
  billed: "250000.00",
  progress_pct: progress,
  start_date: "2026-09-01",
  end_date: "2027-03-31",
  on_hold: status === "on_hold",
  completed_on: status === "completed" ? "2026-10-30" : null,
  status,
  notes: null,
});

describe("Projects", () => {
  it("lists projects with value, progress and a status word, and filters by status", async () => {
    const user = userEvent.setup();
    const asked: string[] = [];
    mockApi({
      ...session(OWNER),
      "GET /projects": (_body, url) => {
        asked.push(url.search);
        return {
          body: [project(1, "Hosur warehouse", "in_progress"), project(2, "Late job", "at_risk")],
        };
      },
    });
    renderAt("/projects");

    const table = await screen.findByRole("table", { name: "Projects" });
    expect(within(table).getByText("Hosur warehouse")).toBeVisible();
    expect(within(table).getByText("In Progress")).toBeVisible();
    expect(within(table).getByText("At Risk")).toBeVisible();
    expect(within(table).getAllByText("10,00,000.00")).toHaveLength(2);

    await user.selectOptions(screen.getByRole("combobox", { name: "Status" }), "at_risk");
    await waitFor(() => expect(asked.some((s) => s.includes("status=at_risk"))).toBe(true));
    expect(window.location.search).toContain("status=at_risk");
  });

  it("opens a project in the side panel and puts it on hold", async () => {
    const user = userEvent.setup();
    const { calls } = mockApi({
      ...session(OWNER),
      "GET /projects": () => ({ body: [project(1, "Hosur warehouse", "in_progress")] }),
      "PATCH /projects/1": () => ({ body: project(1, "Hosur warehouse", "on_hold") }),
    });
    renderAt("/projects");

    await user.click(await screen.findByRole("button", { name: /Hosur warehouse/ }));
    const panel = await screen.findByRole("complementary", { name: "Hosur warehouse" });
    expect(within(panel).getByText(/billed ₹2,50,000.00 of ₹10,00,000.00/)).toBeVisible();
    await user.click(within(panel).getByRole("button", { name: "Put on hold" }));
    await waitFor(() =>
      expect(calls.find((c) => c.method === "PATCH" && c.path === "/projects/1")).toBeDefined(),
    );
    expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ on_hold: true });
  });

  it("makes a project for a customer's site", async () => {
    const user = userEvent.setup();
    const { calls } = mockApi({
      ...session(OWNER),
      "GET /projects": () => ({ body: [] }),
      "GET /parties": () => ({
        body: page([{ ...PARTY, id: 1, sites: [{ id: 5, name: "Hosur site", is_active: true }] }]),
      }),
      "POST /projects": () => ({ status: 201, body: project(9, "New job", "in_progress") }),
    });
    renderAt("/projects");

    await screen.findByText(/No projects yet/);
    await user.click(screen.getByRole("button", { name: /New Project/ }));
    await user.type(await screen.findByLabelText("Project name"), "New job");
    await screen.findByRole("option", { name: PARTY.name });
    await user.selectOptions(screen.getByLabelText("Customer"), "1");
    await user.selectOptions(screen.getByLabelText("Site"), "5");
    await user.type(screen.getByLabelText("Contract value (₹)"), "1000000");
    await user.click(screen.getByRole("button", { name: "Save project" }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === "POST" && c.path === "/projects")).toBeDefined(),
    );
    expect(calls.find((c) => c.method === "POST" && c.path === "/projects")?.body).toMatchObject({
      name: "New job",
      party_id: 1,
      site_id: 5,
      contract_value: "1000000",
    });
  });

  it("asks for the missing fields before sending anything", async () => {
    const user = userEvent.setup();
    const { calls } = mockApi({
      ...session(OWNER),
      "GET /projects": () => ({ body: [] }),
      "GET /parties": () => ({ body: page([]) }),
    });
    renderAt("/projects");
    await screen.findByText(/No projects yet/);
    await user.click(screen.getByRole("button", { name: /New Project/ }));
    await user.click(await screen.findByRole("button", { name: "Save project" }));
    expect(await screen.findByText("Enter the project's name.")).toBeVisible();
    expect(screen.getByText("Choose the customer.")).toBeVisible();
    expect(screen.getByText("Enter the contract value, like 1500000.")).toBeVisible();
    expect(calls.some((c) => c.method === "POST" && c.path === "/projects")).toBe(false);
  });

  it("is closed to counter staff: no menu item and the route turns them away", async () => {
    mockApi({ ...session(COUNTER) });
    renderAt("/projects");
    await screen.findByRole("navigation", { name: "Modules" });
    expect(screen.queryByRole("link", { name: /Projects/ })).toBeNull();
    expect(screen.queryByRole("table", { name: "Projects" })).toBeNull();
  });
});
