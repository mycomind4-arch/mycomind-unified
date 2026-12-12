import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StatCard, StepProgress, Timeline } from "../src/index.js";

describe("workflow and dashboard components", () => {
  it("renders workflow states and supports completed-step navigation", () => {
    const onStepClick = vi.fn();
    render(<StepProgress activeIndex={1} onStepClick={onStepClick} steps={[{ id: "a", title: "Details" }, { id: "b", title: "Review" }, { id: "c", title: "Submit" }]} />);
    expect(screen.getByText("Details").closest("li")).toHaveClass("is-complete");
    expect(screen.getByText("Review").closest("li")).toHaveAttribute("aria-current", "step");
    fireEvent.click(screen.getByRole("button", { name: /Details/ }));
    expect(onStepClick).toHaveBeenCalledWith(0);
  });
  it("renders a labelled activity timeline", () => {
    render(<Timeline items={[{ id: "1", title: "Created", date: "Today", description: "Case opened", tone: "success" }]} />);
    expect(screen.getByRole("list", { name: "Activity timeline" })).toHaveTextContent("Case opened");
    expect(screen.getByText("Today").tagName).toBe("TIME");
  });
  it("renders reusable metric cards", () => {
    render(<StatCard label="Open cases" value={12} detail="Across all projects" trend="+2 this week" tone="success" />);
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("+2 this week")).toHaveClass("is-success");
  });
});
