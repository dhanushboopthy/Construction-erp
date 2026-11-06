import { render, screen } from "@testing-library/react";
import { Pencil } from "lucide-react";

import { Button } from "./Button";
import { RowIconButton } from "./DataTable";
import { Pager } from "./Pager";

/**
 * The Buildora orange is a documented contrast exception (plan D5): the QA axe run switches the
 * colour-contrast rule off only for elements marked `data-brand-orange`. So the marker must sit on
 * the orange elements and nowhere else, and icon-only buttons must still have a name.
 */
describe("brand orange marker", () => {
  it("marks primary buttons only", () => {
    render(
      <>
        <Button variant="primary">Save</Button>
        <Button variant="secondary">Cancel</Button>
        <Button variant="ghost">Skip</Button>
      </>,
    );
    const marked = document.querySelectorAll("[data-brand-orange]");
    expect(marked).toHaveLength(1);
    expect(marked[0]).toBe(screen.getByRole("button", { name: "Save" }));
  });

  it("marks only the current page button in the pager", () => {
    render(<Pager page={2} size={10} total={100} noun="bills" onPage={() => {}} />);
    const marked = document.querySelectorAll("[data-brand-orange]");
    expect(marked).toHaveLength(1);
    expect(marked[0]).toBe(screen.getByRole("button", { name: "Page 2" }));
    expect(marked[0]).toHaveAttribute("aria-current", "page");
  });

  it("marks nothing in a pager with a single page", () => {
    render(<Pager page={1} size={10} total={5} noun="bills" onPage={() => {}} />);
    expect(document.querySelectorAll("[data-brand-orange]")).toHaveLength(0);
  });
});

describe("icon-only buttons have accessible names", () => {
  it("RowIconButton is named by its label", () => {
    render(<RowIconButton label="Print BR-1" icon={Pencil} onClick={() => {}} />);
    expect(screen.getByRole("button", { name: "Print BR-1" })).toBeInTheDocument();
  });

  it("every Pager button has a name", () => {
    render(<Pager page={5} size={10} total={200} noun="bills" onPage={() => {}} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(5);
    for (const b of buttons) {
      expect(b).toHaveAccessibleName(/\S/);
    }
    for (const name of ["First page", "Previous page", "Next page", "Last page"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });
});
