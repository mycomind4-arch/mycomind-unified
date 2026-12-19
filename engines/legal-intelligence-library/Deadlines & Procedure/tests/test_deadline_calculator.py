import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from deadline_calculator import DeadlineCalculator, DeadlineRuleError


def rule(**overrides):
    value = {
        "rule_id": "SYNTHETIC-10-CALENDAR",
        "jurisdiction": "TEST-ONLY",
        "trigger_event": "sample_notice_received",
        "days": 10,
        "day_type": "calendar",
        "counting_method": "exclude_trigger_day",
        "roll_convention": "none",
        "effective_from": "2020-01-01",
        "effective_to": None,
        "holiday_dates": [],
        "holiday_calendar_complete": False,
        "source": {
            "title": "Synthetic fixture rule — not law",
            "citation": "Example Rule 1",
            "url": "https://example.invalid/synthetic-rule",
            "source_type": "synthetic_test_fixture",
            "verified_at": "2026-12-05",
        },
    }
    value.update(overrides)
    return value


class DeadlineCalculatorTests(unittest.TestCase):
    def test_calendar_days_exclude_trigger(self):
        result = DeadlineCalculator.calculate("2026-12-01", rule())
        self.assertEqual(result["deadline_date"], "2026-12-11")

    def test_calendar_days_include_trigger(self):
        result = DeadlineCalculator.calculate(
            "2026-12-01", rule(counting_method="include_trigger_day"))
        self.assertEqual(result["deadline_date"], "2026-12-10")

    def test_business_days_exclude_trigger_and_skip_weekends(self):
        r = rule(days=5, day_type="business", holiday_calendar_complete=True)
        result = DeadlineCalculator.calculate("2026-12-04", r)  # Friday
        self.assertEqual(result["deadline_date"], "2026-12-11")

    def test_business_days_skip_supplied_holiday(self):
        r = rule(days=2, day_type="business", holiday_calendar_complete=True,
                 holiday_dates=["2026-12-07"])
        result = DeadlineCalculator.calculate("2026-12-04", r)
        self.assertEqual(result["deadline_date"], "2026-12-09")

    def test_roll_forward_from_weekend(self):
        r = rule(days=1, roll_convention="next_business_day",
                 holiday_calendar_complete=True)
        result = DeadlineCalculator.calculate("2026-12-04", r)
        self.assertEqual(result["unadjusted_deadline_date"], "2026-12-05")
        self.assertEqual(result["deadline_date"], "2026-12-07")

    def test_roll_forward_skips_holiday(self):
        r = rule(days=1, roll_convention="next_business_day",
                 holiday_calendar_complete=True, holiday_dates=["2026-12-07"])
        result = DeadlineCalculator.calculate("2026-12-04", r)
        self.assertEqual(result["deadline_date"], "2026-12-08")

    def test_roll_backward(self):
        r = rule(days=1, roll_convention="previous_business_day",
                 holiday_calendar_complete=True)
        result = DeadlineCalculator.calculate("2026-12-05", r)
        self.assertEqual(result["deadline_date"], "2026-12-04")

    def test_rejects_business_day_rule_without_complete_calendar(self):
        with self.assertRaises(DeadlineRuleError):
            DeadlineCalculator.calculate("2026-12-01", rule(day_type="business"))

    def test_rejects_roll_without_complete_calendar(self):
        with self.assertRaises(DeadlineRuleError):
            DeadlineCalculator.calculate("2026-12-01", rule(roll_convention="next_business_day"))

    def test_rejects_trigger_outside_rule_effectivity(self):
        with self.assertRaises(DeadlineRuleError):
            DeadlineCalculator.calculate("2019-12-31", rule())

    def test_requires_source_provenance(self):
        r = rule()
        r["source"] = {"title": "Missing provenance"}
        with self.assertRaises(DeadlineRuleError):
            DeadlineCalculator.calculate("2026-12-01", r)

    def test_rejects_invalid_or_non_https_source(self):
        r = rule()
        r["source"]["url"] = "http://example.invalid/rule"
        with self.assertRaises(DeadlineRuleError):
            DeadlineCalculator.calculate("2026-12-01", r)

    def test_exposes_calculation_steps_and_review_flag(self):
        result = DeadlineCalculator.calculate("2026-12-01", rule())
        self.assertTrue(result["requires_human_review"])
        self.assertGreaterEqual(len(result["calculation_steps"]), 2)
        self.assertEqual(result["status"], "calculated_from_supplied_rule")


if __name__ == "__main__":
    unittest.main()
