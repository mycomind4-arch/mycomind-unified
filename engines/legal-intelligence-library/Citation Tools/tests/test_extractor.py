import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from citation_extractor import EyeciteAdapter, CitationExtractionError


class FakeMetadata:
    def __init__(self):
        self.year = "2000"
        self.pin_cite = "99-100"


class FakeCitation:
    groups = {"reporter": "U.S.", "volume": "531"}
    metadata = FakeMetadata()

    def __str__(self):
        return "Bush v. Gore, 531 U.S. 98"

    def span(self):
        return (12, 37)


class CitationAdapterTests(unittest.TestCase):
    def test_normalizes_citation(self):
        adapter = EyeciteAdapter(extractor=lambda text: [FakeCitation()])
        records = adapter.extract("Intro text. Bush v. Gore, 531 U.S. 98, then more.", context_chars=5)
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["citation_type"], "FakeCitation")
        self.assertEqual(records[0]["span"], [12, 37])
        self.assertEqual(records[0]["groups"]["reporter"], "U.S.")
        self.assertEqual(records[0]["metadata"]["year"], "2000")
        self.assertEqual(records[0]["review_status"], "extracted_not_verified")

    def test_empty_text_returns_empty_list(self):
        self.assertEqual(EyeciteAdapter(extractor=lambda text: []).extract("  "), [])

    def test_rejects_oversized_input(self):
        with self.assertRaises(CitationExtractionError):
            EyeciteAdapter(extractor=lambda text: []).extract("x" * 10_000_001)

    def test_validates_context_limit(self):
        with self.assertRaises(ValueError):
            EyeciteAdapter(extractor=lambda text: []).extract("abc", context_chars=501)

    def test_wraps_extractor_errors(self):
        def fail(text):
            raise RuntimeError("test failure")
        with self.assertRaises(CitationExtractionError):
            EyeciteAdapter(extractor=fail).extract("sample text")


if __name__ == "__main__":
    unittest.main()
