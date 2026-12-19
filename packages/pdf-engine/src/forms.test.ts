import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { fillFormFields, inspectFormFields } from "./forms";

async function formFixture() {
  const document = await PDFDocument.create();
  const page = document.addPage([400, 600]);
  const form = document.getForm();
  const name = form.createTextField("applicant.name");
  const accepted = form.createCheckBox("applicant.accepted");
  accepted.addToPage(page, { x: 20, y: 60, width: 18, height: 18 });
  const category = form.createDropdown("applicant.category");
  category.addOptions(["Residential", "Commercial"]);
  const choice = form.createRadioGroup("applicant.choice");
  choice.addOptionToPage("yes", page, { x: 20, y: 20, width: 18, height: 18 });
  choice.addOptionToPage("no", page, { x: 50, y: 20, width: 18, height: 18 });
  return new Uint8Array(await document.save());
}

describe("reusable AcroForm operations", () => {
  it("inspects standard text, checkbox, dropdown and radio fields", async () => {
    const fields = await inspectFormFields(await formFixture());
    expect(fields.map((field) => field.kind)).toEqual(["text", "checkbox", "dropdown", "radio"]);
    expect(fields.map((field) => field.name)).toEqual([
      "applicant.name", "applicant.accepted", "applicant.category", "applicant.choice",
    ]);
  });

  it("fills supported fields and returns a readable updated PDF", async () => {
    const input = await formFixture();
    const output = await fillFormFields(input, {
      "applicant.name": "Jordan Example",
      "applicant.accepted": "true",
      "applicant.category": "Commercial",
      "applicant.choice": "yes",
    });
    const fields = await inspectFormFields(output);
    expect(fields.find((field) => field.name === "applicant.name")?.value).toBe("Jordan Example");
    expect(fields.find((field) => field.name === "applicant.accepted")?.value).toBe("true");
    expect(fields.find((field) => field.name === "applicant.category")?.value).toBe("Commercial");
    expect(fields.find((field) => field.name === "applicant.choice")?.value).toBe("yes");
    expect(await PDFDocument.load(input)).toBeTruthy();
    expect(await PDFDocument.load(output)).toBeTruthy();
  });
});
