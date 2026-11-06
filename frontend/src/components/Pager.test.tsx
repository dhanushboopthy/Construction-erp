import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Pager, pageWindow } from "./Pager";

describe("pageWindow", () => {
  it("shows every page when there are few", () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
  });

  it("keeps the first, the last and the neighbours of the current page", () => {
    expect(pageWindow(1, 25)).toEqual([1, 2, "gap", 25]);
    expect(pageWindow(12, 25)).toEqual([1, "gap", 11, 12, 13, "gap", 25]);
    expect(pageWindow(25, 25)).toEqual([1, "gap", 24, 25]);
  });
});

describe("Pager", () => {
  it("says which rows are shown", () => {
    render(<Pager page={1} size={5} total={125} noun="bills" onPage={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 to 5 of 125 bills");
  });

  it("clamps the last page's range to the total", () => {
    render(<Pager page={3} size={25} total={60} noun="bills" onPage={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("Showing 51 to 60 of 60 bills");
  });

  it("says Showing 0 to 0 when empty and offers no buttons", () => {
    render(<Pager page={1} size={25} total={0} noun="bills" onPage={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("Showing 0 to 0 of 0 bills");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("marks the current page and disables first and previous on page 1", () => {
    render(<Pager page={1} size={5} total={125} noun="bills" onPage={() => {}} />);
    expect(screen.getByRole("button", { name: "Page 1" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "First page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
  });

  it("changes page with a click or the keyboard", async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();
    render(<Pager page={2} size={5} total={125} noun="bills" onPage={onPage} />);
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPage).toHaveBeenLastCalledWith(3);
    screen.getByRole("button", { name: "Last page" }).focus();
    await user.keyboard("{Enter}");
    expect(onPage).toHaveBeenLastCalledWith(25);
    await user.click(screen.getByRole("button", { name: "First page" }));
    expect(onPage).toHaveBeenLastCalledWith(1);
  });
});
