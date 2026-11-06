import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { Breadcrumb } from "./Breadcrumb";

describe("Breadcrumb", () => {
  it("is a labelled nav with links, and the last item is the current page", () => {
    render(
      <MemoryRouter>
        <Breadcrumb items={[{ label: "Sales Bills", to: "/sales" }, { label: "BR-000125" }]} />
      </MemoryRouter>,
    );
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav).toBeVisible();
    expect(screen.getByRole("link", { name: "Sales Bills" })).toHaveAttribute("href", "/sales");
    const current = screen.getByText("BR-000125");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current.closest("a")).toBeNull();
  });

  it("marks only the last item as current", () => {
    render(
      <MemoryRouter>
        <Breadcrumb
          items={[{ label: "Home", to: "/" }, { label: "Sales", to: "/sales" }, { label: "New" }]}
        />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });
});
