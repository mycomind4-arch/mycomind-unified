import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AgentActivity, ApprovalCard, ChatComposer, ChatMessageList, CommandPalette, DocumentPageList, DocumentWorkspace, Drawer, DropdownMenu, FileDropzone, Popover, ReviewNote, Tooltip } from "../src/index.js";

describe("advanced interaction components", () => {
  it("opens dropdown items and invokes the selected action", () => {
    const action = vi.fn();
    render(<DropdownMenu label="Actions" items={[{ id: "edit", label: "Edit record", onSelect: action }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit record" }));
    expect(action).toHaveBeenCalledOnce();
  });
  it("opens and dismisses popovers", () => {
    render(<Popover trigger="Details">More context</Popover>);
    fireEvent.click(screen.getByRole("button", { name: "More information" }));
    expect(screen.getByText("More context")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("More context")).not.toBeInTheDocument();
  });
  it("opens the command palette and runs a matching command", () => {
    const action = vi.fn();
    render(<CommandPalette items={[{ id: "new", label: "New project", keywords: ["create"], onSelect: action }]} />);
    fireEvent.click(screen.getByRole("button", { name: /Search/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Search commands" }), { target: { value: "create" } });
    fireEvent.click(screen.getByRole("option", { name: /New project/ }));
    expect(action).toHaveBeenCalledOnce();
  });
  it("opens and closes a drawer with Escape", () => {
    function Example() { const [open, setOpen] = React.useState(true); return <Drawer open={open} onClose={() => setOpen(false)} title="Inspector">Panel contents</Drawer>; }
    render(<Example />);
    expect(screen.getByRole("dialog", { name: "Inspector" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Inspector" })).not.toBeInTheDocument();
  });
  it("exposes tooltip content accessibly", () => {
    render(<Tooltip content="Helpful hint"><button>Help</button></Tooltip>);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Helpful hint");
  });
});

describe("AI and document components", () => {
  it("sends a trimmed chat message and clears the composer", () => {
    const onSend = vi.fn();
    render(<ChatComposer onSend={onSend} />);
    const input = screen.getByRole("textbox", { name: "Your message" });
    fireEvent.change(input, { target: { value: "  Please review this  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSend).toHaveBeenCalledWith("Please review this");
    expect(input).toHaveValue("");
  });
  it("renders assistant streaming state and agent task statuses", () => {
    render(<><ChatMessageList messages={[{ id: "a", role: "assistant", content: "Working", status: "streaming" }]} /><AgentActivity tasks={[{ id: "t", label: "Parse file", status: "running" }]} /></>);
    expect(screen.getByLabelText("Generating")).toBeInTheDocument();
    expect(screen.getByText("Parse file")).toBeInTheDocument();
  });
  it("provides explicit human approval actions", () => {
    const approve = vi.fn(); const reject = vi.fn();
    render(<ApprovalCard title="Send response" onApprove={approve} onReject={reject} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(approve).toHaveBeenCalledOnce();
  });
  it("validates file size before passing files to the caller", () => {
    const onFiles = vi.fn();
    render(<FileDropzone onFiles={onFiles} maxSizeBytes={2} />);
    const file = new File(["large"], "notice.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Add files"), { target: { files: [file] } });
    expect(onFiles.mock.calls[0][0][0].errors).toHaveLength(1);
  });
  it("supports document workspace, page navigation and review notes", () => {
    const select = vi.fn();
    render(<DocumentWorkspace toolbar="Document tools" viewer="Page preview" inspector={<><DocumentPageList pages={[{ id: "p1", label: "Page 1" }, { id: "p2", label: "Page 2" }]} selectedPage="p1" onSelect={select} /><ReviewNote author="Reviewer">Check this clause</ReviewNote></>} />);
    expect(screen.getByRole("main", { name: "Document viewer" })).toHaveTextContent("Page preview");
    fireEvent.click(screen.getByRole("button", { name: /Page 2/ }));
    expect(select).toHaveBeenCalledWith("p2");
    expect(screen.getByText("Check this clause")).toBeInTheDocument();
  });
});
