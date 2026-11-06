import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { SplitButton } from "./SplitButton";

function setup() {
  const main = vi.fn();
  const other = vi.fn();
  const second = vi.fn();
  render(
    <SplitButton
      onClick={main}
      actions={[
        { label: "Save without printing", onSelect: other },
        { label: "Save as quotation", onSelect: second },
      ]}
    >
      Save &amp; Print
    </SplitButton>,
  );
  return { main, other, second };
}

describe("SplitButton", () => {
  it("runs the primary action from the main button", async () => {
    const { main } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Save & Print" }));
    expect(main).toHaveBeenCalledTimes(1);
  });

  it("exposes a menu button with aria-haspopup and aria-expanded", async () => {
    setup();
    const arrow = screen.getByRole("button", { name: "More save options" });
    expect(arrow).toHaveAttribute("aria-haspopup", "menu");
    expect(arrow).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(arrow);
    expect(arrow).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("menuitem")).toHaveLength(2);
  });

  it("opens with ArrowDown, moves with arrows and picks with Enter", async () => {
    const user = userEvent.setup();
    const { second, main } = setup();
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "More save options" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    const items = await screen.findAllByRole("menuitem");
    await vi.waitFor(() => expect(items[0]).toHaveFocus());
    await user.keyboard("{ArrowDown}");
    expect(items[1]).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(items[0]).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(items[1]).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(second).toHaveBeenCalledTimes(1);
    expect(main).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes on Escape and returns focus to the arrow", async () => {
    const user = userEvent.setup();
    setup();
    const arrow = screen.getByRole("button", { name: "More save options" });
    await user.click(arrow);
    await vi.waitFor(() => expect(screen.getAllByRole("menuitem")[0]).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(arrow).toHaveFocus();
    expect(arrow).toHaveAttribute("aria-expanded", "false");
  });
});
