"""Provider-neutral wrapper around Docling's local document converter."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class ExtractionResult:
    source: str
    status: str
    markdown: str
    document: dict[str, Any] | None
    page_count: int | None
    errors: tuple[str, ...]


class DocumentIntelligenceError(RuntimeError):
    """Raised when a document cannot be safely or successfully extracted."""


class DoclingAdapter:
    def __init__(self, converter: Any | None = None, *, max_file_bytes: int = 100 * 1024 * 1024,
                 max_pages: int = 500) -> None:
        if max_file_bytes < 1 or max_pages < 1:
            raise ValueError("max_file_bytes and max_pages must be positive")
        self._converter = converter
        self.max_file_bytes = max_file_bytes
        self.max_pages = max_pages

    def _get_converter(self) -> Any:
        if self._converter is None:
            try:
                from docling.document_converter import DocumentConverter
            except ImportError as exc:
                raise DocumentIntelligenceError(
                    "Docling is not installed. Install this package with the [docling] extra."
                ) from exc
            # Remote inference services are not enabled by this adapter.
            self._converter = DocumentConverter()
        return self._converter

    def convert_file(self, source: str | Path) -> ExtractionResult:
        path = Path(source).expanduser().resolve()
        if not path.is_file():
            raise FileNotFoundError(path)
        size = path.stat().st_size
        if size > self.max_file_bytes:
            raise DocumentIntelligenceError(
                f"Input is {size} bytes; configured limit is {self.max_file_bytes} bytes."
            )
        try:
            result = self._get_converter().convert(
                str(path), max_file_size=self.max_file_bytes, max_num_pages=self.max_pages
            )
            document = result.document
            markdown = document.export_to_markdown()
            exported = document.export_to_dict()
            pages = getattr(document, "pages", None)
            page_count = len(pages) if pages is not None else None
            status_value = getattr(result, "status", "unknown")
            status = str(getattr(status_value, "value", status_value))
            errors = tuple(
                str(getattr(error, "error_message", error))
                for error in (getattr(result, "errors", None) or ())
            )
            return ExtractionResult(
                source=str(path), status=status, markdown=markdown,
                document=exported, page_count=page_count, errors=errors
            )
        except DocumentIntelligenceError:
            raise
        except Exception as exc:
            raise DocumentIntelligenceError(f"Docling conversion failed: {exc}") from exc
