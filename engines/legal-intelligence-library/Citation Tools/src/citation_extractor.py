"""Optional Eyecite adapter for extracting US legal citation candidates.

Extraction is not source verification, treatment checking, or legal analysis.
"""
from __future__ import annotations

from typing import Any, Callable


class CitationExtractionError(RuntimeError):
    pass


def _safe_mapping(value: Any) -> dict[str, Any]:
    if value is None:
        return {}
    if isinstance(value, dict):
        source = value
    elif hasattr(value, "__dict__"):
        source = vars(value)
    else:
        return {}
    result: dict[str, Any] = {}
    for key, item in source.items():
        if isinstance(item, (str, int, float, bool)) or item is None:
            result[str(key)] = item
    return result


class EyeciteAdapter:
    """Normalize Eyecite output to JSON-friendly records."""

    def __init__(self, extractor: Callable[..., list[Any]] | None = None):
        self._extractor = extractor

    def _get_extractor(self) -> Callable[..., list[Any]]:
        if self._extractor is not None:
            return self._extractor
        try:
            from eyecite import get_citations
        except ImportError as exc:
            raise CitationExtractionError(
                "Eyecite is optional. Install the citation-tools extra to enable extraction."
            ) from exc
        self._extractor = get_citations
        return self._extractor

    def extract(self, text: str, *, context_chars: int = 80) -> list[dict[str, Any]]:
        if not isinstance(text, str) or not text.strip():
            return []
        if len(text) > 10_000_000:
            raise CitationExtractionError("Input exceeds the 10 MB character safety limit.")
        if not isinstance(context_chars, int) or context_chars < 0 or context_chars > 500:
            raise ValueError("context_chars must be an integer from 0 through 500")

        try:
            citations = self._get_extractor()(text)
        except Exception as exc:
            raise CitationExtractionError(f"Citation extraction failed: {exc}") from exc

        records: list[dict[str, Any]] = []
        for citation in citations:
            try:
                start, end = citation.span()
            except Exception:
                start, end = None, None
            if isinstance(start, int) and isinstance(end, int) and 0 <= start <= end <= len(text):
                excerpt_start = max(0, start - context_chars)
                excerpt_end = min(len(text), end + context_chars)
                excerpt = text[excerpt_start:excerpt_end]
            else:
                excerpt = None
            citation_text = text[start:end] if isinstance(start, int) and isinstance(end, int) and 0 <= start <= end <= len(text) else str(citation)
            records.append({
                "citation_text": citation_text,
                "citation_type": type(citation).__name__,
                "span": [start, end] if isinstance(start, int) and isinstance(end, int) else None,
                "groups": _safe_mapping(getattr(citation, "groups", None)),
                "metadata": _safe_mapping(getattr(citation, "metadata", None)),
                "context": excerpt,
                "review_status": "extracted_not_verified",
            })
        return records
