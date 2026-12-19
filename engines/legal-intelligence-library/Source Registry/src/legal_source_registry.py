"""Dependency-free metadata validation for a legal source registry.

Validates source records and freshness metadata. It does not resolve citations,
authenticate publishers, or determine legal authority.
"""
from __future__ import annotations

from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any
import json
from urllib.parse import urlparse

AUTHORITY_TYPES = {
    "constitution", "statute", "regulation", "court_rule", "court_opinion",
    "agency_decision", "agency_guidance", "secondary", "dataset", "other",
}
STATUSES = {"active", "historical", "superseded", "withdrawn", "unverified"}
REQUIRED = {
    "source_id", "title", "jurisdiction", "authority_type", "publisher",
    "canonical_url", "status", "retrieved_at", "last_verified_at",
}


def _parse_date(value: Any, field: str, errors: list[str]) -> date | None:
    if value in (None, ""):
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except (TypeError, ValueError):
        errors.append(f"{field} must be an ISO date (YYYY-MM-DD) or ISO timestamp")
        return None


def validate_source(record: dict[str, Any]) -> list[str]:
    """Return validation errors; an empty list means structurally valid."""
    errors: list[str] = []
    if not isinstance(record, dict):
        return ["source record must be an object"]
    for field in sorted(REQUIRED):
        if not isinstance(record.get(field), str) or not record[field].strip():
            errors.append(f"{field} is required and must be a non-empty string")
    authority = record.get("authority_type")
    if authority and authority not in AUTHORITY_TYPES:
        errors.append(f"authority_type must be one of: {', '.join(sorted(AUTHORITY_TYPES))}")
    status = record.get("status")
    if status and status not in STATUSES:
        errors.append(f"status must be one of: {', '.join(sorted(STATUSES))}")
    url = record.get("canonical_url")
    if url:
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.netloc:
            errors.append("canonical_url must be an absolute HTTPS URL")
    retrieved = _parse_date(record.get("retrieved_at"), "retrieved_at", errors)
    verified = _parse_date(record.get("last_verified_at"), "last_verified_at", errors)
    start = _parse_date(record.get("effective_from"), "effective_from", errors)
    end = _parse_date(record.get("effective_to"), "effective_to", errors)
    if retrieved and verified and verified > retrieved:
        errors.append("last_verified_at cannot be later than retrieved_at")
    if start and end and end < start:
        errors.append("effective_to cannot be earlier than effective_from")
    return errors


def freshness_status(
    record: dict[str, Any], *, today: date | None = None, max_age_days: int = 180
) -> str:
    """Classify metadata freshness; this is not a legal-validity determination."""
    today = today or datetime.now(timezone.utc).date()
    verified = _parse_date(record.get("last_verified_at"), "last_verified_at", [])
    if verified is None:
        return "needs_verification"
    if verified > today:
        return "invalid_future_verification"
    if (today - verified).days > max_age_days:
        return "stale"
    end = _parse_date(record.get("effective_to"), "effective_to", [])
    start = _parse_date(record.get("effective_from"), "effective_from", [])
    if end and end < today:
        return "historical_or_expired"
    if start and start > today:
        return "not_yet_effective"
    if record.get("status") != "active":
        return "not_active"
    return "recently_verified"


def load_registry(path: str | Path) -> list[dict[str, Any]]:
    """Load a JSON array of source records."""
    with Path(path).open("r", encoding="utf-8") as handle:
        records = json.load(handle)
    if not isinstance(records, list):
        raise ValueError("registry file must contain a JSON array")
    return records


def validate_registry(records: list[dict[str, Any]]) -> list[str]:
    """Validate records and enforce unique source_id values."""
    errors: list[str] = []
    seen: set[str] = set()
    for index, record in enumerate(records):
        for error in validate_source(record):
            errors.append(f"record[{index}]: {error}")
        source_id = record.get("source_id") if isinstance(record, dict) else None
        if source_id:
            if source_id in seen:
                errors.append(f"record[{index}]: duplicate source_id {source_id!r}")
            seen.add(source_id)
    return errors
