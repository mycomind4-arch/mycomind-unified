import { PDFDocument } from "pdf-lib";

export type PdfFormField = {
  name: string;
  kind: "text" | "checkbox" | "dropdown" | "radio" | "unsupported";
  value: string;
  options: string[];
};

/** Inspect standard AcroForm fields without changing the source document. */
export async function inspectFormFields(bytes: Uint8Array): Promise<PdfFormField[]> {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  return document.getForm().getFields().map((field) => {
    const name = field.getName();
    const kind = field.constructor.name;
    if (kind === "PDFTextField") return { name, kind: "text" as const, value: (field as any).getText() ?? "", options: [] };
    if (kind === "PDFCheckBox") return { name, kind: "checkbox" as const, value: (field as any).isChecked() ? "true" : "false", options: [] };
    if (kind === "PDFDropdown" || kind === "PDFOptionList") return { name, kind: "dropdown" as const, value: ((field as any).getSelected?.() ?? [])[0] ?? "", options: (field as any).getOptions() ?? [] };
    if (kind === "PDFRadioGroup") return { name, kind: "radio" as const, value: (field as any).getSelected?.() ?? "", options: (field as any).getOptions() ?? [] };
    return { name, kind: "unsupported" as const, value: "", options: [] };
  });
}

/** Apply supplied values to supported AcroForm fields and return a new PDF byte array. */
export async function fillFormFields(bytes: Uint8Array, values: Record<string, string>): Promise<Uint8Array> {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const form = document.getForm();
  for (const field of form.getFields()) {
    const name = field.getName();
    const value = values[name];
    if (value === undefined) continue;
    const kind = field.constructor.name;
    if (kind === "PDFTextField") form.getTextField(name).setText(value);
    else if (kind === "PDFCheckBox") value === "true" ? form.getCheckBox(name).check() : form.getCheckBox(name).uncheck();
    else if (kind === "PDFDropdown" || kind === "PDFOptionList") { if (value) (form.getField(name) as any).select(value); }
    else if (kind === "PDFRadioGroup") { if (value) form.getRadioGroup(name).select(value); }
  }
  return new Uint8Array(await document.save());
}
