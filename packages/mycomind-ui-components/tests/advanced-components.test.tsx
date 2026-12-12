import * as React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AppShell, DataTable, NavItem, Progress, Sidebar, Tabs, ToastProvider, useToast } from "../src/index.js";

describe("navigation components", () => {
  it("composes an application shell and semantic navigation", () => {
    render(<AppShell sidebar={<Sidebar brand="MyComind"><NavItem href="/home" active>Home</NavItem></Sidebar>} header="Header">Workspace</AppShell>);
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("main")).toHaveTextContent("Workspace");
  });
  it("supports tab selection and arrow-key navigation", () => {
    render(<Tabs items={[{ id: "one", label: "One", content: "First panel" }, { id: "two", label: "Two", content: "Second panel" }]} />);
    const one = screen.getByRole("tab", { name: "One" });
    one.focus(); fireEvent.keyDown(one, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Two" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Second panel");
  });
});

describe("data and feedback components", () => {
  const columns = [{ key: "name", header: "Name", accessor: (row: { name: string; score: number }) => row.name, sortable: true }, { key: "score", header: "Score", accessor: (row: { name: string; score: number }) => row.score, sortable: true }];
  it("sorts rows and paginates accessible tables", () => {
    const rows = [{ name: "Beta", score: 2 }, { name: "Alpha", score: 1 }, { name: "Gamma", score: 3 }];
    render(<DataTable rows={rows} columns={columns} getRowId={row => row.name} pageSize={2} />);
    fireEvent.click(screen.getByRole("button", { name: "Sort by Name" }));
    const table = screen.getByRole("table");
    expect(table).toHaveTextContent("Alpha");
    expect(table).toHaveTextContent("Beta");
    expect(screen.getByText("Showing 1–2 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(table).toHaveTextContent("Gamma");
  });
  it("announces progress and renders dismissible toast notifications", () => {
    function Trigger() { const { addToast } = useToast(); return <button onClick={() => addToast({ title: "Saved", tone: "success", duration: 0 })}>Notify</button>; }
    const { container } = render(<><Progress label="Uploading" value={25} /><ToastProvider><Trigger /></ToastProvider></>);
    expect(container.querySelector('[role="progressbar"]')).toHaveAttribute("aria-valuenow", "25");
    fireEvent.click(screen.getByRole("button", { name: "Notify" }));
    expect(screen.getByText("Saved")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss Saved" }));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });
  it("clamps progress values to its accessible range", () => {
    const { container } = render(<Progress label="Upload complete" value={125} max={100} />);
    expect(container.querySelector('[role="progressbar"]')).toHaveAttribute("aria-valuenow", "100");
  });
});
