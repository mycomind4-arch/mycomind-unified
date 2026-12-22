import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { WorkspaceShell } from "../src/index.js";

const sections = [
  { id: "workspace", label: "Workspace", items: [
    { id: "overview", label: "Overview", icon: <span>⌂</span>, href: "/overview", active: true },
    { id: "projects", label: "Projects", icon: <span>▦</span>, href: "/projects", badge: "4" },
  ] },
  { id: "manage", label: "Manage", items: [
    { id: "integrations", label: "Integrations", icon: <span>⌘</span>, onClick: vi.fn() },
  ] },
];

describe("WorkspaceShell", () => {
  it("renders grouped navigation and the workspace content", () => {
    render(<WorkspaceShell brand="MYCOMIND" sections={sections}>Main workspace</WorkspaceShell>);
    expect(screen.getByRole("navigation", { name: "Workspace navigation" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Overview/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("heading", { name: "Workspace" })).toBeInTheDocument();
    expect(screen.getByText("Main workspace")).toBeInTheDocument();
  });

  it("collapses and expands with accessible labels", () => {
    render(<WorkspaceShell brand="MYCOMIND" sections={sections}>Content</WorkspaceShell>);
    fireEvent.click(screen.getByRole("button", { name: "Collapse navigation" }));
    expect(screen.getByRole("button", { name: "Expand navigation" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("title", "Overview");
    fireEvent.click(screen.getByRole("button", { name: "Expand navigation" }));
    expect(screen.getByRole("button", { name: "Collapse navigation" })).toHaveAttribute("aria-expanded", "true");
  });

  it("supports controlled collapsed state", () => {
    const onCollapsedChange = vi.fn();
    render(<WorkspaceShell brand="MYCOMIND" sections={sections} collapsed onCollapsedChange={onCollapsedChange}>Content</WorkspaceShell>);
    fireEvent.click(screen.getByRole("button", { name: "Expand navigation" }));
    expect(onCollapsedChange).toHaveBeenCalledWith(false);
  });
});
