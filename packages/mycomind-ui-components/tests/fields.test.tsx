import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Checkbox, Switch, TextAreaField, TextField } from "../src/index.js";

describe("form fields", () => {
  it("associates label, hint and error with a text field", () => {
    render(<TextField label="Email" hint="Work address" error="Invalid address" />);
    const field = screen.getByLabelText("Email");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Work address Invalid address");
  });
  it("supports checkbox and switch interaction", async () => {
    const user = userEvent.setup();
    render(<><Checkbox label="Accept terms" /><Switch label="Notifications" /></>);
    await user.click(screen.getByLabelText("Accept terms"));
    await user.click(screen.getByRole("switch", { name: "Notifications" }));
    expect(screen.getByLabelText("Accept terms")).toBeChecked();
    expect(screen.getByRole("switch")).toBeChecked();
  });
  it("renders a labelled textarea", () => {
    render(<TextAreaField label="Notes" />);
    expect(screen.getByLabelText("Notes")).toBeInTheDocument();
  });
});
