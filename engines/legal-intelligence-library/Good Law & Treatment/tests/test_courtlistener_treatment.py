import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from courtlistener_treatment import (
    CourtListenerTreatmentResearch, TreatmentResearchError,
)


class FakeTransport:
    def __init__(self, payloads):
        self.payloads = payloads
        self.calls = []

    def __call__(self, url, headers, timeout):
        self.calls.append((url, headers, timeout))
        for key, payload in self.payloads.items():
            if key in url:
                return payload
        raise AssertionError(f"Unexpected URL: {url}")


class TreatmentResearchTests(unittest.TestCase):
    def setUp(self):
        self.transport = FakeTransport({
            "opinions-cited": {
                "count": 2, "next": None,
                "results": [
                    {"citing_opinion": "https://www.courtlistener.com/api/rest/v4/opinions/200/","depth": 2},
                    {"citing_opinion": "https://www.courtlistener.com/api/rest/v4/opinions/201/","depth": 1},
                ],
            },
            "/opinions/200/": {
                "id": 200, "cluster": "https://www.courtlistener.com/api/rest/v4/clusters/20/",
                "plain_text": "The earlier decision was overruled by the en banc court.",
                "absolute_url": "https://www.courtlistener.com/opinion/200/example/",
            },
            "/clusters/20/": {
                "case_name": "Example v. State", "court": "ca9",
                "date_filed": "2024-01-02", "precedential_status": "Published",
            },
            "/opinions/201/": {
                "id": 201, "cluster": "https://www.courtlistener.com/api/rest/v4/clusters/21/",
                "plain_text": "We follow the rule described in the earlier decision.",
            },
            "/clusters/21/": {"case_name": "Later Case", "court": "ca9", "date_filed": "2025-01-02"},
        })
        self.engine = CourtListenerTreatmentResearch(api_token="test", transport=self.transport)

    def test_flags_candidate_negative_treatment_and_preserves_passage(self):
        result = self.engine.research(100)
        self.assertEqual(result["status"], "potential_negative_treatment_found")
        self.assertEqual(result["good_law_status"], "not_determined")
        self.assertEqual(result["review_status"], "needs_human_review")
        first = result["citing_opinions"][0]
        self.assertEqual(first["case_name"], "Example v. State")
        self.assertIn("overruled", first["candidate_negative_signals"])
        self.assertIn("overruled", first["passages"][0]["passage"])
        self.assertEqual(first["text_review_status"], "heuristic_scan_only")

    def test_positive_signals_do_not_mean_negative_treatment(self):
        self.transport.payloads["/opinions/200/"]["plain_text"] = "We follow the prior rule."
        result = self.engine.research(100)
        self.assertEqual(result["status"], "no_negative_signal_found_in_checked_sources")
        self.assertEqual(result["good_law_status"], "not_determined")

    def test_no_citing_opinions_is_insufficient_coverage(self):
        self.transport.payloads["opinions-cited"] = {"count": 0, "next": None, "results": []}
        result = self.engine.research(100)
        self.assertEqual(result["status"], "insufficient_coverage")

    def test_marks_incomplete_pagination(self):
        self.transport.payloads["opinions-cited"]["next"] = "https://www.courtlistener.com/api/rest/v4/opinions-cited/?page=2"
        result = self.engine.research(100, max_pages=1)
        self.assertEqual(result["status"], "insufficient_coverage")
        self.assertTrue(result["scope"]["coverage_limited"])

    def test_refuses_off_domain_pagination(self):
        self.transport.payloads["opinions-cited"]["next"] = "https://evil.example/steal"
        with self.assertRaises(TreatmentResearchError):
            self.engine.research(100, max_pages=2)

    def test_requires_token_before_request(self):
        engine = CourtListenerTreatmentResearch(api_token="", transport=self.transport)
        with self.assertRaises(TreatmentResearchError):
            engine.research(100)
        self.assertEqual(self.transport.calls, [])

    def test_rejects_http_base_url(self):
        with self.assertRaises(ValueError):
            CourtListenerTreatmentResearch(base_url="http://localhost/api", api_token="x")

    def test_limits_are_validated(self):
        with self.assertRaises(ValueError):
            self.engine.research(100, max_opinions=0)
        with self.assertRaises(ValueError):
            self.engine.research(100, max_pages=21)

    def test_only_public_opinion_identifier_is_sent(self):
        self.engine.research("https://www.courtlistener.com/api/rest/v4/opinions/100/")
        self.assertIn("cited_opinion=100", self.transport.calls[0][0])
        self.assertTrue(all("Authorization" in call[1] for call in self.transport.calls))


    def test_ignores_simple_negated_overruled_phrase(self):
        self.transport.payloads["/opinions/200/"]["plain_text"] = "The precedent has not been overruled."
        result = self.engine.research(100)
        self.assertEqual(result["citing_opinions"][0]["candidate_negative_signals"], [])
        self.assertEqual(result["good_law_status"], "not_determined")


    def test_missing_opinion_text_marks_coverage_insufficient(self):
        self.transport.payloads["/opinions/200/"]["plain_text"] = ""
        result = self.engine.research(100)
        self.assertEqual(result["status"], "insufficient_coverage")
        self.assertTrue(any("text was unavailable" in item["error"] for item in result["retrieval_errors"]))

    def test_handles_failed_opinion_as_limited_coverage(self):
        self.transport.payloads["/opinions/200/"] = RuntimeError("offline")
        # Fake transport raises a runtime error; engine records it for that opinion.
        result = self.engine.research(100)
        self.assertEqual(result["status"], "insufficient_coverage")
        self.assertEqual(len(result["retrieval_errors"]), 1)


if __name__ == "__main__":
    unittest.main()
