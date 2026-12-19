"""Evidence organization for adult Title II/Title XVI disability cases.

This module never decides eligibility. It reports missing information, evidence
coverage, and mandatory human-review checkpoints. It does not calculate DLI,
quarters of coverage, SGA, SSI countable income/resources, listings, RFC, or grids.
"""
from __future__ import annotations
from datetime import date
from typing import Any

PROGRAMS = {"SSDI", "SSI", "SSDI_AND_SSI"}
EVIDENCE_AREAS = {
    "identity_and_dates": ["date_of_birth", "alleged_onset_date", "application_date"],
    "work_and_earnings": ["work_history", "earnings_records", "work_attempts", "job_duties"],
    "medical_conditions": ["impairment_list", "symptom_history", "treatment_history", "medications"],
    "medical_records": ["provider_list", "hospital_records", "imaging_and_labs", "specialist_records"],
    "function": ["sitting_tolerance", "standing_walking_tolerance", "lifting_carrying", "postural_limits", "concentration_persistence", "attendance_reliability", "daily_activities"],
    "vocational": ["education", "literacy_language", "transferable_skills", "past_relevant_work_details"],
    "ssi_financial": ["living_arrangement", "income_sources", "bank_and_cash_resources", "other_resources", "household_contributions"],
}
FIVE_STEPS = [
    ("step_1_sga", "Current work activity / substantial gainful activity"),
    ("step_2_severity", "Medically determinable severe impairment and duration"),
    ("step_3_listings", "Listing criteria or medical equivalence"),
    ("step_4_past_work", "Residual functional capacity compared with past relevant work"),
    ("step_5_other_work", "Other work considering RFC, age, education, and work experience"),
]

class AssessmentInputError(ValueError):
    pass

def _valid_iso_date(value: Any, field: str) -> None:
    if value in (None, ""):
        return
    if not isinstance(value, str):
        raise AssessmentInputError(f"{field} must be an ISO date string")
    try:
        date.fromisoformat(value)
    except ValueError as exc:
        raise AssessmentInputError(f"{field} must use YYYY-MM-DD") from exc

def assess_evidence(case: dict[str, Any]) -> dict[str, Any]:
    """Return a structured evidence-readiness report, never a disability verdict."""
    if not isinstance(case, dict):
        raise AssessmentInputError("case must be an object")
    program = case.get("program")
    if program not in PROGRAMS:
        raise AssessmentInputError(f"program must be one of {sorted(PROGRAMS)}")
    claimant = case.get("claimant") or {}
    for field in ("date_of_birth", "alleged_onset_date", "application_date"):
        _valid_iso_date(claimant.get(field), field)
    evidence = case.get("evidence") or {}
    if not isinstance(evidence, dict):
        raise AssessmentInputError("evidence must be an object")
    applicable = {k: v for k, v in EVIDENCE_AREAS.items()
                  if k != "ssi_financial" or program in {"SSI", "SSDI_AND_SSI"}}
    area_results = {}
    missing = []
    for area, fields in applicable.items():
        values = evidence.get(area) or {}
        absent = [f for f in fields if values.get(f) in (None, "", [], {})]
        missing.extend(f"{area}.{f}" for f in absent)
        area_results[area] = {
            "status": "complete" if not absent else "needs_information",
            "required_fields": fields,
            "missing_fields": absent,
        }
    technical = case.get("technical_screen") or {}
    technical_checks = {}
    if program in {"SSDI", "SSDI_AND_SSI"}:
        technical_checks["ssdi_insured_status"] = {
            "status": technical.get("ssdi_insured_status", "not_assessed"),
            "human_verification_required": True,
            "required_inputs": ["SSA earnings record", "quarters of coverage", "date last insured", "potential onset date"],
        }
    if program in {"SSI", "SSDI_AND_SSI"}:
        technical_checks["ssi_nonmedical"] = {
            "status": technical.get("ssi_nonmedical_status", "not_assessed"),
            "human_verification_required": True,
            "required_inputs": ["income and exclusions", "resources and exclusions", "living arrangement", "residency and other nonmedical requirements"],
        }
    steps = []
    step_inputs = case.get("five_step_review") or {}
    for key, label in FIVE_STEPS:
        supplied = step_inputs.get(key)
        steps.append({
            "step": key, "label": label,
            "status": "reviewed_by_human" if supplied == "reviewed" else "not_reviewed",
            "human_review_required": True,
        })
    return {
        "schema_version": "1.0",
        "assessment_type": "evidence_readiness_only",
        "program": program,
        "case_id": case.get("case_id"),
        "readiness": "ready_for_human_review" if not missing else "incomplete_evidence_inventory",
        "missing_evidence_count": len(missing),
        "missing_evidence": missing,
        "evidence_areas": area_results,
        "technical_screen": technical_checks,
        "five_step_review": steps,
        "mandatory_review_flags": [
            "No eligibility or disability conclusion is generated.",
            "SSDI insured status and SSI nonmedical eligibility are separate determinations.",
            "Do not infer SGA from gross income alone; apply the correct year, work incentives, subsidies, impairment-related work expenses, and other applicable rules.",
            "Do not infer a listing is met from diagnosis alone; compare all criteria and duration using the applicable listing version.",
            "RFC must be supported by function-by-function evidence; symptoms, medical opinions, and consistency rules require adjudicative review.",
            "Past relevant work and other-work analysis require current vocational rules and qualified review.",
            "Preserve source dates and historical rule versions for the relevant period.",
        ],
        "limitations": [
            "No quarters-of-coverage or date-last-insured calculation.",
            "No SSI income/resource computation.",
            "No medical listing or equivalence determination.",
            "No RFC, past-work, or other-work finding.",
            "No legal conclusion, probability of approval, or deadline calculation.",
        ],
    }
