import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BarChart, FilterBar, SearchInput, Sparkline } from "../src/index.js";

describe("data visualization and filtering", () => {
  it("renders an accessible sparkline summary", () => {
    render(<Sparkline label="Monthly activity" data={[{ label: "Jan", value: 2 }, { label: "Feb", value: 8 }]} />);
    expect(screen.getByRole("img", { name: /Monthly activity.*Latest value 8/ })).toBeInTheDocument();
  });
  it("renders labelled bar data without a chart dependency", () => {
    render(<BarChart label="Cases by status" data={[{ label: "Open", value: 4 }, { label: "Closed", value: 2 }]} />);
    expect(screen.getByRole("list", { name: "Cases by status" })).toHaveTextContent("Open");
    expect(screen.getByText("4")).toBeInTheDocument();
  });
  it("reports search changes", () => {
    const change = vi.fn();
    render(<SearchInput value="" onChange={change} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), { target: { value: "appeal" } });
    expect(change).toHaveBeenCalledWith("appeal");
  });
  it("changes and clears selected filters", () => {
    const change = vi.fn(); const clear = vi.fn();
    render(<FilterBar filters={[{ key: "status", label: "Status", options: [{ value: "open", label: "Open" }] }]} values={{ status: "open" }} onChange={change} onClear={clear} />);
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "" } });
    expect(change).toHaveBeenCalledWith("status", "");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters (1)" }));
    expect(clear).toHaveBeenCalledOnce();
  });
});
