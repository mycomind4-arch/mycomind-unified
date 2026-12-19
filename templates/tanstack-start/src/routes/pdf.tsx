import { useState, type ChangeEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@mycomind/ui-components";
import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/pdf")({
  component: PdfToolsPage,
});

const MAX_PDF_BYTES = 25 * 1024 * 1024;

function PdfToolsPage() {
  const [pdfStatus, setPdfStatus] = useState("No PDF selected.");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [clickCount, setClickCount] = useState(0);

  async function handlePdfSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    setPdfLoading(true);
    setPdfStatus("Reading PDF locally…");

    try {
      if (
        file.type !== "application/pdf" &&
        !file.name.toLowerCase().endsWith(".pdf")
      ) {
        throw new Error("Choose a PDF file.");
      }
      if (file.size > MAX_PDF_BYTES) {
        throw new Error("This demo accepts PDFs up to 25 MB.");
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const { pageCount } = await import("@mycomind/pdf-engine");
      const count = await pageCount(bytes);
      setPdfStatus(`${file.name}: ${count} ${count === 1 ? "page" : "pages"}`);
    } catch (error) {
      setPdfStatus(
        error instanceof Error ? error.message : "Could not read this PDF.",
      );
    } finally {
      setPdfLoading(false);
    }
  }

  return (
    <main className="page">
      <p className="eyebrow">MYCOMIND DOCUMENT TOOLS</p>
      <h1>PDF tools</h1>
      <p>Inspect a PDF locally in your browser.</p>

      <Card className="starter-card">
        <CardHeader>
          <div className="starter-card__heading">
            <CardTitle>PDF page count</CardTitle>
            <Badge tone="success">Local processing</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p>
            Select a PDF to read its page count. This demo does not upload the
            file to a server and accepts files up to 25 MB.
          </p>
          <label className="pdf-file-picker">
            <span>{pdfLoading ? "Reading…" : "Choose PDF file"}</span>
            <input
              data-testid="pdf-file"
              type="file"
              accept="application/pdf,.pdf"
              disabled={pdfLoading}
              onChange={handlePdfSelection}
            />
          </label>
          <p className="starter-card__result" role="status" data-testid="pdf-result">
            {pdfStatus}
          </p>
          <Button onClick={() => setClickCount((count) => count + 1)}>
            Test shared button
          </Button>
          <p data-testid="pdf-button-count">Button clicks: {clickCount}</p>
        </CardContent>
      </Card>

      <p className="starter-card__back"><Link to="/">Return to the starter</Link></p>
    </main>
  );
}
