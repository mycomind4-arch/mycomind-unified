import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from legal_source_registry import validate_source, validate_registry, freshness_status


def sample(**overrides):
    record = {
        "source_id": "us-example-statute",
        "title": "Example statute source record",
        "jurisdiction": "US-FEDERAL",
        "authority_type": "statute",
        "publisher": "Example official publisher",
        "canonical_url": "https://example.gov/law",
        "status": "active",
        "retrieved_at": "2026-12-05",
        "last_verified_at": "2026-12-04",
        "effective_from": "2020-01-01",
        "version_label": "example-only",
        "notes": "Fictional test fixture; not a real legal authority.",
    }
    record.update(overrides)
    return record


class SourceRegistryTests(unittest.TestCase):
    def test_valid_record(self):
        self.assertEqual(validate_source(sample()), [])

    def test_missing_required_field(self):
        record = sample()
        del record["publisher"]
        self.assertTrue(any("publisher is required" in e for e in validate_source(record)))

    def test_rejects_non_https_url(self):
        self.assertTrue(any("HTTPS" in e for e in validate_source(sample(canonical_url="http://example.gov"))))

    def test_rejects_unknown_authority_type(self):
        self.assertTrue(any("authority_type" in e for e in validate_source(sample(authority_type="blog"))))

    def test_rejects_verification_after_retrieval(self):
        errors = validate_source(sample(last_verified_at="2026-12-06"))
        self.assertTrue(any("later than retrieved_at" in e for e in errors))

    def test_rejects_inverted_effective_dates(self):
        errors = validate_source(sample(effective_from="2025-01-01", effective_to="2024-01-01"))
        self.assertTrue(any("earlier than effective_from" in e for e in errors))

    def test_detects_stale_record(self):
        self.assertEqual(freshness_status(sample(last_verified_at="2025-01-01"), today=date(2026, 12, 5)), "stale")

    def test_detects_non_active_record(self):
        self.assertEqual(freshness_status(sample(status="superseded"), today=date(2026, 12, 5)), "not_active")

    def test_registry_detects_duplicate_ids(self):
        errors = validate_registry([sample(), sample()])
        self.assertTrue(any("duplicate source_id" in e for e in errors))


if __name__ == "__main__":
    unittest.main()
