import sys
import unittest
from pathlib import Path
from urllib.parse import parse_qs

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from courtlistener_resolver import AuthorityResolutionError, CourtListenerResolver, MAX_TEXT_CHARS


class FakeTransport:
    def __init__(self, response):
        self.response = response
        self.calls = []

    def __call__(self, url, body, headers, timeout):
        self.calls.append((url, parse_qs(body.decode()), headers, timeout))
        return self.response


class ResolverTests(unittest.TestCase):
    def setUp(self):
        self.transport = FakeTransport([{
            "citation": "531 U.S. 98", "normalized_citations": ["531 U.S. 98"],
            "status": 200, "error_message": "",
            "clusters": [{
                "id": 123, "case_name": "Bush v. Gore", "court": "scotus",
                "date_filed": "2000-12-12",
                "absolute_url": "https://www.courtlistener.com/opinion/123/example/",
                "citations": [{"volume": 531, "reporter": "U.S.", "page": "98"}],
            }],
        }])
        self.resolver = CourtListenerResolver(api_token="test-token", transport=self.transport)

    def test_lookup_single_citation_normalizes_match(self):
        result = self.resolver.lookup_citation("531 U.S. 98")
        self.assertEqual(result["outcome"], "matched")
        self.assertEqual(result["matches"][0]["case_name"], "Bush v. Gore")
        self.assertEqual(result["review_status"], "source_found_not_reviewed")
        self.assertEqual(result["good_law_status"], "not_checked")
        self.assertEqual(self.transport.calls[0][1], {"text": ["531 U.S. 98"]})
        self.assertEqual(self.transport.calls[0][2]["Authorization"], "Token test-token")

    def test_lookup_text_requires_explicit_privacy_permission(self):
        with self.assertRaises(AuthorityResolutionError):
            self.resolver.lookup_text("confidential case text")
        self.assertEqual(self.transport.calls, [])

    def test_lookup_text_after_permission(self):
        results = self.resolver.lookup_text("Public opinion cites 531 U.S. 98", allow_external_submission=True)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["outcome"], "matched")
        self.assertEqual(self.transport.calls[0][1], {"text": ["Public opinion cites 531 U.S. 98"]})

    def test_rejects_text_over_documented_limit(self):
        with self.assertRaises(ValueError):
            self.resolver.lookup_text("x" * (MAX_TEXT_CHARS + 1), allow_external_submission=True)
        self.assertEqual(self.transport.calls, [])

    def test_requires_token_before_network_call(self):
        resolver = CourtListenerResolver(transport=self.transport, api_token="")
        with self.assertRaises(AuthorityResolutionError):
            resolver.lookup_citation("531 U.S. 98")
        self.assertEqual(self.transport.calls, [])

    def test_marks_ambiguous_citation(self):
        self.transport.response = [{
            "citation": "1 H. 150", "normalized_citations": ["1 Handy 150", "1 Haw. 150"],
            "status": 300, "error_message": "",
            "clusters": [{"id": 1, "case_name": "Possible Case A"}, {"id": 2, "case_name": "Possible Case B"}],
        }]
        result = self.resolver.lookup_citation("1 H. 150")
        self.assertEqual(result["outcome"], "ambiguous")
        self.assertEqual(len(result["matches"]), 2)
        self.assertEqual(result["review_status"], "needs_review")

    def test_marks_not_found(self):
        self.transport.response = [{
            "citation": "1 U.S. 200", "normalized_citations": ["1 U.S. 200"],
            "status": 404, "error_message": "Citation not found", "clusters": [],
        }]
        result = self.resolver.lookup_citation("1 U.S. 200")
        self.assertEqual(result["outcome"], "not_found")
        self.assertEqual(result["matches"], [])

    def test_rejects_insecure_base_url(self):
        with self.assertRaises(ValueError):
            CourtListenerResolver(base_url="http://localhost/api", api_token="x")

    def test_handles_empty_text_response(self):
        self.transport.response = []
        result = self.resolver.lookup_citation("not a citation")
        self.assertEqual(result["outcome"], "not_found")


if __name__ == "__main__":
    unittest.main()
