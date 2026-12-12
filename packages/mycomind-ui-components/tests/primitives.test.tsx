import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Alert, Badge, Button, Card, EmptyState, Skeleton } from "../src/index.js";

describe("primitives", () => {
  it("renders a disabled loading button accessibly", () => {
    render(<Button loading>Saving</Button>);
    expect(screen.getByRole("button", { name: "Saving" })).toBeDisabled();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });
  it("renders semantic alert roles", () => {
    render(<Alert tone="danger">Something failed</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Something failed");
  });
  it("renders badges, cards and empty states", () => {
    render(<><Badge tone="success">Ready</Badge><Card>Panel</Card><EmptyState title="No results" /></>);
    expect(screen.getByText("Ready")).toBeInTheDocument();
    expect(screen.getByText("Panel")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("No results");
  });
  it("hides skeleton content from assistive technology", () => {
    const { container } = render(<Skeleton />);
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });
});
