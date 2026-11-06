import { render, screen } from "@testing-library/react";
import { Receipt } from "lucide-react";

import { Card } from "./Card";

describe("Card", () => {
  it("shows a title as a heading, names the region by it and renders actions", () => {
    render(
      <Card title="Bill summary" icon={Receipt} actions={<button type="button">Edit</button>}>
        <p>Body</p>
      </Card>,
    );
    expect(screen.getByRole("heading", { name: "Bill summary" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Bill summary" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Edit" })).toBeVisible();
    expect(screen.getByText("Body")).toBeVisible();
  });

  it("hides the icon from assistive tech", () => {
    const { container } = render(
      <Card title="T" icon={Receipt}>
        x
      </Card>,
    );
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("without a title has no header and is not a region", () => {
    render(<Card>Just content</Card>);
    expect(screen.getByText("Just content")).toBeVisible();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
  });
});
