"""Evidence-first case-treatment research using CourtListener's citation graph.

This package identifies later opinions that cite a target opinion and flags
candidate treatment language. It never certifies that a case is good law.
"""
from __future__ import annotations

import json
import os
import re
from datetime import datetime, timezone
from html import unescape
from typing import Any, Callable
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

DEFAULT_BASE_URL = "https://www.courtlistener.com/api/rest/v4"
NEGATIVE_PATTERNS = {
    "overruled": r"\b(?:was\s+)?overruled\b|\boverrule[sd]?\s+",
    "abrogated": r"\b(?:was\s+)?abrogated\b|\babrogat(?:e|es|ed|ing)\b",
    "vacated": r"\b(?:was\s+)?vacated\b|\bvacat(?:e|es|ed|ing)\b",
    "reversed": r"\b(?:was\s+)?reversed\b|\brevers(?:e|es|ed|ing)\b",
    "disapproved": r"\b(?:was\s+)?disapproved\b|\bdisapprov(?:e|es|ed|ing)\b",
    "limited": r"\b(?:was\s+)?limited\b|\blimit(?:s|ed|ing)?\s+(?:the\s+)?holding\b",
    "questioned": r"\b(?:was\s+)?questioned\b|\bquestion(?:s|ed|ing)?\s+(?:the\s+)?validity\b",
}
POSITIVE_PATTERNS = {
    "followed": r"\bfollow(?:s|ed|ing)?\b",
    "reaffirmed": r"\breaffirm(?:s|ed|ing)?\b",
    "adopted": r"\badopt(?:s|ed|ing)?\b",
}
ALL_PATTERNS = {**NEGATIVE_PATTERNS, **POSITIVE_PATTERNS}


class TreatmentResearchError(RuntimeError):
    """Raised when CourtListener data cannot be safely retrieved or parsed."""


class CourtListenerTreatmentResearch:
    def __init__(self, *, api_token: str | None = None,
                 base_url: str = DEFAULT_BASE_URL, timeout: float = 20.0,
                 transport: Callable[[str, dict[str, str], float], Any] | None = None):
        if not base_url.startswith("https://"):
            raise ValueError("CourtListener base_url must use HTTPS")
        self.api_token = api_token if api_token is not None else os.getenv("COURTLISTENER_API_TOKEN")
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self._transport = transport or self._http_get

    @staticmethod
    def _http_get(url: str, headers: dict[str, str], timeout: float) -> Any:
        request = Request(url, headers=headers, method="GET")
        try:
            with urlopen(request, timeout=timeout) as response:
                return json.loads(response.read().decode("utf-8"))
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")[:500]
            raise TreatmentResearchError(f"CourtListener HTTP {exc.code}: {detail}") from exc
        except (URLError, TimeoutError) as exc:
            raise TreatmentResearchError(f"CourtListener request failed: {exc}") from exc

    def _get(self, url: str) -> Any:
        if not self.api_token:
            raise TreatmentResearchError(
                "COURTLISTENER_API_TOKEN is not configured; no remote request was attempted."
            )
        parsed = urlparse(url)
        base = urlparse(self.base_url)
        if parsed.scheme != "https" or parsed.netloc != base.netloc or not parsed.path.startswith("/api/rest/v4/"):
            raise TreatmentResearchError("Refusing a non-HTTPS, off-domain, or out-of-API CourtListener URL.")
        headers = {
            "Accept": "application/json",
            "Authorization": f"Token {self.api_token}",
            "User-Agent": "Legal-Intelligence-Library/0.1 (treatment research adapter)",
        }
        try:
            return self._transport(url, headers, self.timeout)
        except TreatmentResearchError:
            raise
        except Exception as exc:
            raise TreatmentResearchError(f"CourtListener request failed: {exc}") from exc

    @staticmethod
    def _numeric_id(uri_or_id: Any) -> int:
        if isinstance(uri_or_id, int) and uri_or_id > 0:
            return uri_or_id
        if isinstance(uri_or_id, str):
            match = re.search(r"/(\d+)/?$", uri_or_id)
            if match:
                return int(match.group(1))
            if uri_or_id.isdigit() and int(uri_or_id) > 0:
                return int(uri_or_id)
        raise ValueError(f"Unsupported CourtListener resource identifier: {uri_or_id!r}")

    @staticmethod
    def _plain_text(opinion: dict[str, Any]) -> str:
        text = opinion.get("plain_text") or opinion.get("html_with_citations") or opinion.get("html") or ""
        text = re.sub(r"<(script|style)\b[^>]*>.*?</\1>", " ", text, flags=re.I | re.S)
        text = re.sub(r"<[^>]+>", " ", text)
        return re.sub(r"\s+", " ", unescape(text)).strip()

    @staticmethod
    def _extract_passages(text: str, *, radius: int = 220) -> list[dict[str, str]]:
        found = []
        for label, pattern in ALL_PATTERNS.items():
            for match in re.finditer(pattern, text, flags=re.I):
                prefix = text[max(0, match.start() - 45):match.start()]
                if re.search(r"\b(?:not|never|no longer)\s+(?:been\s+)?$", prefix, flags=re.I):
                    continue
                start, end = max(0, match.start() - radius), min(len(text), match.end() + radius)
                found.append({
                    "signal": label,
                    "passage": text[start:end].strip(),
                    "matched_text": match.group(0),
                })
                if len(found) >= 30:
                    return found
        return found

    def _citing_edges(self, target_id: int, *, max_pages: int) -> tuple[list[dict[str, Any]], bool]:
        url = f"{self.base_url}/opinions-cited/?cited_opinion={target_id}&page_size=100"
        edges: list[dict[str, Any]] = []
        pages = 0
        complete = True
        while url and pages < max_pages:
            payload = self._get(url)
            if not isinstance(payload, dict) or not isinstance(payload.get("results"), list):
                raise TreatmentResearchError("Unexpected citation-graph response.")
            edges.extend(x for x in payload["results"] if isinstance(x, dict))
            url = payload.get("next")
            pages += 1
        if url:
            complete = False
        return edges, complete

    def _opinion_and_cluster(self, opinion_id: int) -> tuple[dict[str, Any], dict[str, Any]]:
        opinion = self._get(f"{self.base_url}/opinions/{opinion_id}/")
        if not isinstance(opinion, dict):
            raise TreatmentResearchError(f"Unexpected opinion response for {opinion_id}.")
        cluster_ref = opinion.get("cluster")
        if cluster_ref:
            cluster_id = self._numeric_id(cluster_ref)
            cluster = self._get(f"{self.base_url}/clusters/{cluster_id}/")
            if not isinstance(cluster, dict):
                cluster = {}
        else:
            cluster = {}
        return opinion, cluster

    def research(self, target_opinion_id: int | str, *, max_opinions: int = 100,
                 max_pages: int = 5) -> dict[str, Any]:
        """Retrieve later citing opinions and flag candidate treatment passages.

        Only the numeric public opinion identifier is sent. No user document or
        free-text query is transmitted. Pagination and opinion counts are capped.
        """
        target_id = self._numeric_id(target_opinion_id)
        if not 1 <= max_opinions <= 500:
            raise ValueError("max_opinions must be between 1 and 500")
        if not 1 <= max_pages <= 20:
            raise ValueError("max_pages must be between 1 and 20")
        edges, graph_complete = self._citing_edges(target_id, max_pages=max_pages)
        unique_ids: list[tuple[int, int]] = []
        seen = set()
        for edge in edges:
            try:
                opinion_id = self._numeric_id(edge.get("citing_opinion"))
            except ValueError:
                continue
            if opinion_id not in seen:
                seen.add(opinion_id)
                unique_ids.append((opinion_id, int(edge.get("depth") or 1)))
        total_found = len(unique_ids)
        selected = unique_ids[:max_opinions]
        records = []
        retrieval_errors = []
        for opinion_id, depth in selected:
            try:
                opinion, cluster = self._opinion_and_cluster(opinion_id)
                text = self._plain_text(opinion)
                if not text:
                    retrieval_errors.append({
                        "opinion_id": opinion_id,
                        "error": "Opinion text was unavailable; treatment scan could not be completed.",
                    })
                passages = self._extract_passages(text)
                signals = sorted({p["signal"] for p in passages})
                negative = sorted(set(signals) & set(NEGATIVE_PATTERNS))
                positive = sorted(set(signals) & set(POSITIVE_PATTERNS))
                records.append({
                    "opinion_id": opinion_id,
                    "case_name": cluster.get("case_name") or opinion.get("case_name"),
                    "court": cluster.get("court") or opinion.get("court"),
                    "date_filed": cluster.get("date_filed") or opinion.get("date_filed"),
                    "precedential_status": cluster.get("precedential_status"),
                    "absolute_url": opinion.get("absolute_url") or cluster.get("absolute_url"),
                    "citation_depth": depth,
                    "candidate_negative_signals": negative,
                    "candidate_positive_signals": positive,
                    "passages": passages,
                    "text_review_status": "heuristic_scan_only",
                })
            except Exception as exc:
                retrieval_errors.append({"opinion_id": opinion_id, "error": str(exc)})
        negative_found = any(r["candidate_negative_signals"] for r in records)
        if retrieval_errors or not graph_complete or total_found > max_opinions:
            status = "insufficient_coverage"
        elif negative_found:
            status = "potential_negative_treatment_found"
        elif records:
            status = "no_negative_signal_found_in_checked_sources"
        else:
            status = "insufficient_coverage"
        return {
            "target_opinion_id": target_id,
            "source": "CourtListener REST API v4 citation graph and opinion records",
            "retrieved_at": datetime.now(timezone.utc).isoformat(),
            "status": status,
            "good_law_status": "not_determined",
            "review_status": "needs_human_review",
            "scope": {
                "citation_graph_edges_seen": len(edges),
                "unique_citing_opinions_found": total_found,
                "opinions_checked": len(records),
                "max_opinions": max_opinions,
                "max_pages": max_pages,
                "graph_pagination_complete": graph_complete,
                "coverage_limited": bool(retrieval_errors or not graph_complete or total_found > max_opinions),
            },
            "citing_opinions": records,
            "retrieval_errors": retrieval_errors,
            "limitations": [
                "Citation relationships and keyword matches are research leads, not legal treatment determinations.",
                "A citing opinion may quote, distinguish, criticize, or merely discuss the target case; context and procedural posture matter.",
                "Absence of detected language does not establish that the target case remains good law.",
                "Coverage depends on CourtListener indexing, citation extraction, pagination limits, and retrieved opinion text.",
                "Check controlling jurisdiction, later history, subsequent appeals, statutes, and authoritative citators before relying on a case.",
            ],
        }
