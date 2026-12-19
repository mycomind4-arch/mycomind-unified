"""CourtListener citation lookup adapter.

Remote submission is explicit because submitted text leaves the local machine.
This adapter resolves US case citations only; it does not resolve statutes or
determine whether a case remains good law.
"""
from __future__ import annotations
import json
import os
from typing import Any, Callable
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DEFAULT_BASE_URL = "https://www.courtlistener.com/api/rest/v4"
MAX_TEXT_CHARS = 64_000


class AuthorityResolutionError(RuntimeError):
    pass


class CourtListenerResolver:
    def __init__(self, *, api_token: str | None = None, base_url: str = DEFAULT_BASE_URL,
                 timeout: float = 20.0,
                 transport: Callable[[str, bytes, dict[str, str], float], Any] | None = None):
        if not base_url.startswith("https://"):
            raise ValueError("CourtListener base_url must use HTTPS")
        self.api_token = api_token if api_token is not None else os.getenv("COURTLISTENER_API_TOKEN")
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self._transport = transport or self._http_post

    @staticmethod
    def _http_post(url: str, body: bytes, headers: dict[str, str], timeout: float) -> Any:
        request = Request(url, data=body, headers=headers, method="POST")
        try:
            with urlopen(request, timeout=timeout) as response:
                return json.loads(response.read().decode("utf-8"))
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")[:1000]
            raise AuthorityResolutionError(f"CourtListener HTTP {exc.code}: {detail}") from exc
        except URLError as exc:
            raise AuthorityResolutionError(f"CourtListener connection failed: {exc.reason}") from exc
        except TimeoutError as exc:
            raise AuthorityResolutionError("CourtListener request timed out") from exc

    def _post(self, fields: dict[str, str]) -> Any:
        if not self.api_token:
            raise AuthorityResolutionError("COURTLISTENER_API_TOKEN is not configured; no remote lookup was attempted.")
        body = urlencode(fields).encode("utf-8")
        headers = {
            "Accept": "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
            "Authorization": f"Token {self.api_token}",
            "User-Agent": "Legal-Intelligence-Library/0.1 (citation-resolution adapter)",
        }
        try:
            return self._transport(f"{self.base_url}/citation-lookup/", body, headers, self.timeout)
        except AuthorityResolutionError:
            raise
        except Exception as exc:
            raise AuthorityResolutionError(f"Citation lookup failed: {exc}") from exc

    @staticmethod
    def _normalize_item(item: dict[str, Any]) -> dict[str, Any]:
        status = item.get("status")
        outcome = {200: "matched", 300: "ambiguous", 404: "not_found",
                   400: "invalid_or_unsupported", 429: "throttled"}.get(status, "unknown")
        matches = []
        for cluster in item.get("clusters") or []:
            if isinstance(cluster, dict):
                matches.append({
                    "cluster_id": cluster.get("id"),
                    "case_name": cluster.get("case_name"),
                    "court": cluster.get("court"),
                    "date_filed": cluster.get("date_filed"),
                    "absolute_url": cluster.get("absolute_url"),
                    "citations": cluster.get("citations") or [],
                })
        return {
            "citation": item.get("citation"),
            "normalized_citations": item.get("normalized_citations") or [],
            "lookup_status": status,
            "outcome": outcome,
            "error_message": item.get("error_message") or "",
            "matches": matches,
            "source": "CourtListener citation-lookup API v4",
            "review_status": "source_found_not_reviewed" if outcome == "matched" else "needs_review",
            "good_law_status": "not_checked",
        }

    def lookup_citation(self, citation: str) -> dict[str, Any]:
        """Look up one citation string. This transmits the citation to CourtListener."""
        if not isinstance(citation, str) or not citation.strip():
            raise ValueError("citation must be a non-empty string")
        if len(citation) > 1000:
            raise ValueError("citation exceeds 1,000 characters")
        response = self._post({"text": citation})
        if not isinstance(response, list):
            raise AuthorityResolutionError("Unexpected response: expected a JSON array")
        if not response:
            return {
                "citation": citation, "normalized_citations": [], "lookup_status": None,
                "outcome": "not_found", "error_message": "", "matches": [],
                "source": "CourtListener citation-lookup API v4",
                "review_status": "needs_review", "good_law_status": "not_checked",
            }
        return self._normalize_item(response[0])

    def lookup_text(self, text: str, *, allow_external_submission: bool = False) -> list[dict[str, Any]]:
        """Resolve citations in text only after explicit authorization to send it remotely."""
        if not allow_external_submission:
            raise AuthorityResolutionError(
                "Privacy gate: set allow_external_submission=True only after obtaining permission to send this text to CourtListener."
            )
        if not isinstance(text, str):
            raise TypeError("text must be a string")
        if not text.strip():
            return []
        if len(text) > MAX_TEXT_CHARS:
            raise ValueError(f"text exceeds CourtListener's {MAX_TEXT_CHARS}-character request limit")
        response = self._post({"text": text})
        if not isinstance(response, list):
            raise AuthorityResolutionError("Unexpected response: expected a JSON array")
        return [self._normalize_item(item) for item in response if isinstance(item, dict)]
