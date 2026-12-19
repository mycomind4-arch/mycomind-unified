import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from disability_evaluation import assess_evidence, AssessmentInputError, EVIDENCE_AREAS

class DisabilityEvaluationTests(unittest.TestCase):
    def test_empty_ssdi_case_is_incomplete_and_separates_insured_status(self):
        result = assess_evidence({"program":"SSDI","claimant":{},"evidence":{}})
        self.assertEqual(result["readiness"], "incomplete_evidence_inventory")
        self.assertIn("ssdi_insured_status", result["technical_screen"])
        self.assertNotIn("ssi_nonmedical", result["technical_screen"])
        self.assertEqual(len(result["five_step_review"]), 5)

    def test_ssi_case_includes_financial_evidence(self):
        result = assess_evidence({"program":"SSI","claimant":{},"evidence":{}})
        self.assertIn("ssi_financial", result["evidence_areas"])
        self.assertIn("ssi_nonmedical", result["technical_screen"])
        self.assertNotIn("ssdi_insured_status", result["technical_screen"])

    def test_combined_case_keeps_both_screens_separate(self):
        result = assess_evidence({"program":"SSDI_AND_SSI","claimant":{},"evidence":{}})
        self.assertIn("ssdi_insured_status", result["technical_screen"])
        self.assertIn("ssi_nonmedical", result["technical_screen"])

    def test_complete_inventory_only_means_ready_for_review(self):
        evidence = {area: {field: "provided" for field in fields}
                    for area, fields in EVIDENCE_AREAS.items()}
        result = assess_evidence({"program":"SSDI_AND_SSI","evidence":evidence})
        self.assertEqual(result["readiness"], "ready_for_human_review")
        self.assertIn("No eligibility or disability conclusion is generated.",
                      result["mandatory_review_flags"])

    def test_bad_program_rejected(self):
        with self.assertRaises(AssessmentInputError):
            assess_evidence({"program":"VA"})

    def test_invalid_date_rejected(self):
        with self.assertRaises(AssessmentInputError):
            assess_evidence({"program":"SSDI","claimant":{"date_of_birth":"yesterday"}})

    def test_never_returns_approval_or_denial(self):
        result = assess_evidence({"program":"SSI","evidence":{}})
        self.assertNotIn("decision", result)
        self.assertNotIn("eligible", result)
        self.assertNotIn("approval_probability", result)

if __name__ == "__main__":
    unittest.main()
