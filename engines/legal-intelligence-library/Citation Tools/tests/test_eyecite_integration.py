"""Integration test; runs when Eyecite is installed in the active interpreter."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

try:
    import eyecite  # noqa: F401
except ImportError:
    eyecite = None

from citation_extractor import EyeciteAdapter


@unittest.skipIf(eyecite is None, "optional Eyecite dependency is not installed")
class EyeciteRuntimeIntegrationTests(unittest.TestCase):
    def test_extracts_real_us_case_citation(self):
        text = "The Court decided Bush v. Gore, 531 U.S. 98, 99-100 (2000)."
        records = EyeciteAdapter().extract(text)
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["citation_type"], "FullCaseCitation")
        self.assertEqual(records[0]["citation_text"], "531 U.S. 98")
        self.assertEqual(records[0]["metadata"].get("year"), "2000")
        self.assertEqual(records[0]["review_status"], "extracted_not_verified")


if __name__ == "__main__":
    unittest.main()
