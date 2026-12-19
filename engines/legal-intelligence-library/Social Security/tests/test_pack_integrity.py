import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class PackIntegrityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sources = json.loads((ROOT / "sources.json").read_text())
        cls.workflows = json.loads((ROOT / "workflows.json").read_text())
        cls.deadlines = json.loads((ROOT / "deadline_candidates.json").read_text())
        cls.source_ids = {x["id"] for x in cls.sources["sources"]}

    def test_source_ids_are_unique(self):
        ids = [x["id"] for x in self.sources["sources"]]
        self.assertEqual(len(ids), len(set(ids)))

    def test_all_workflow_sources_resolve(self):
        for workflow in self.workflows["workflows"]:
            for source_id in workflow["sources"]:
                self.assertIn(source_id, self.source_ids)

    def test_all_deadline_sources_resolve(self):
        for item in self.deadlines["items"]:
            for source_id in item["sources"]:
                self.assertIn(source_id, self.source_ids)

    def test_no_deadline_candidate_is_calculator_ready(self):
        self.assertTrue(self.deadlines["items"])
        self.assertTrue(all(x["calculator_ready"] is False for x in self.deadlines["items"]))

    def test_poms_never_labeled_as_regulation(self):
        for source in self.sources["sources"]:
            if source["id"].startswith("POMS-"):
                self.assertEqual(source["authority_type"], "agency_internal_operating_guidance")

    def test_distinct_workflow_types_exist(self):
        ids = {x["id"] for x in self.workflows["workflows"]}
        self.assertTrue({"initial_disability_application", "medical_reconsideration", "medical_cessation_cdr", "overpayment"}.issubset(ids))

if __name__ == "__main__":
    unittest.main()
