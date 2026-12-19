"""Deterministic deadline arithmetic driven only by an explicit sourced rule pack.

No jurisdiction-specific legal rules or holiday calendars are bundled.
"""
from __future__ import annotations

from datetime import date, timedelta
from typing import Any
from urllib.parse import urlparse


class DeadlineRuleError(ValueError):
    pass


def _parse_date(value: str, field: str) -> date:
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError) as exc:
        raise DeadlineRuleError(f"{field} must be an ISO date YYYY-MM-DD") from exc


def _is_business_day(day: date, holidays: set[date]) -> bool:
    return day.weekday() < 5 and day not in holidays


class DeadlineCalculator:
    REQUIRED = {
        "rule_id", "jurisdiction", "trigger_event", "days", "day_type",
        "counting_method", "roll_convention", "effective_from", "source",
    }

    @classmethod
    def validate_rule(cls, rule: dict[str, Any]) -> None:
        missing = sorted(cls.REQUIRED - set(rule))
        if missing:
            raise DeadlineRuleError(f"Missing required rule fields: {', '.join(missing)}")
        if not isinstance(rule["days"], int) or rule["days"] < 1:
            raise DeadlineRuleError("days must be a positive integer")
        if rule["day_type"] not in {"calendar", "business"}:
            raise DeadlineRuleError("day_type must be calendar or business")
        if rule["counting_method"] not in {"exclude_trigger_day", "include_trigger_day"}:
            raise DeadlineRuleError("Unsupported counting_method")
        if rule["roll_convention"] not in {"none", "next_business_day", "previous_business_day"}:
            raise DeadlineRuleError("Unsupported roll_convention")
        start = _parse_date(rule["effective_from"], "effective_from")
        end = _parse_date(rule["effective_to"], "effective_to") if rule.get("effective_to") else None
        if end and end < start:
            raise DeadlineRuleError("effective_to cannot be earlier than effective_from")
        for field in ("rule_id", "jurisdiction", "trigger_event"):
            if not str(rule[field]).strip():
                raise DeadlineRuleError(f"{field} cannot be blank")
        source = rule["source"]
        if not isinstance(source, dict):
            raise DeadlineRuleError("source must be an object")
        for field in ("title", "citation", "url", "source_type", "verified_at"):
            if not source.get(field):
                raise DeadlineRuleError(f"source.{field} is required")
        _parse_date(source["verified_at"], "source.verified_at")
        parsed = urlparse(source["url"])
        if parsed.scheme != "https" or not parsed.netloc:
            raise DeadlineRuleError("source.url must be an HTTPS URL")
        holidays = rule.get("holiday_dates", [])
        if not isinstance(holidays, list):
            raise DeadlineRuleError("holiday_dates must be a list of ISO dates")
        for item in holidays:
            _parse_date(item, "holiday_dates entry")
        if rule["day_type"] == "business" and not rule.get("holiday_calendar_complete", False):
            raise DeadlineRuleError(
                "Business-day rules require an explicitly complete holiday calendar."
            )
        if rule["roll_convention"] != "none" and not rule.get("holiday_calendar_complete", False):
            raise DeadlineRuleError(
                "Weekend/holiday rolling requires an explicitly complete holiday calendar."
            )

    @classmethod
    def calculate(cls, trigger_date: str, rule: dict[str, Any]) -> dict[str, Any]:
        cls.validate_rule(rule)
        trigger = _parse_date(trigger_date, "trigger_date")
        effective_from = _parse_date(rule["effective_from"], "effective_from")
        effective_to = _parse_date(rule["effective_to"], "effective_to") if rule.get("effective_to") else None
        if trigger < effective_from or (effective_to and trigger > effective_to):
            raise DeadlineRuleError(
                "The supplied rule is not effective on the trigger date; choose the correct rule version."
            )

        holidays = {_parse_date(x, "holiday_dates entry") for x in rule.get("holiday_dates", [])}
        steps = [f"Trigger event date: {trigger.isoformat()}."]
        days = rule["days"]
        if rule["day_type"] == "calendar":
            if rule["counting_method"] == "include_trigger_day":
                candidate = trigger + timedelta(days=days - 1)
                steps.append(f"Counted {days} calendar days including the trigger date.")
            else:
                candidate = trigger + timedelta(days=days)
                steps.append(f"Excluded the trigger date, then counted {days} calendar days.")
        else:
            current = trigger
            remaining = days
            if rule["counting_method"] == "exclude_trigger_day":
                current += timedelta(days=1)
                steps.append("Excluded the trigger date before counting business days.")
            else:
                steps.append("Included the trigger date if it is a business day.")
            while remaining:
                if _is_business_day(current, holidays):
                    remaining -= 1
                    if remaining == 0:
                        candidate = current
                        break
                current += timedelta(days=1)
            steps.append(f"Counted {days} business days using the supplied holiday dates.")

        unadjusted = candidate
        if rule["roll_convention"] == "next_business_day" and not _is_business_day(candidate, holidays):
            while not _is_business_day(candidate, holidays):
                candidate += timedelta(days=1)
            steps.append(f"Rolled forward from {unadjusted.isoformat()} to the next business day.")
        elif rule["roll_convention"] == "previous_business_day" and not _is_business_day(candidate, holidays):
            while not _is_business_day(candidate, holidays):
                candidate -= timedelta(days=1)
            steps.append(f"Rolled backward from {unadjusted.isoformat()} to the previous business day.")
        else:
            steps.append("No weekend/holiday adjustment was applied.")

        return {
            "status": "calculated_from_supplied_rule",
            "deadline_date": candidate.isoformat(),
            "unadjusted_deadline_date": unadjusted.isoformat(),
            "trigger_date": trigger.isoformat(),
            "rule_id": rule["rule_id"],
            "jurisdiction": rule["jurisdiction"],
            "trigger_event": rule["trigger_event"],
            "days": days,
            "day_type": rule["day_type"],
            "counting_method": rule["counting_method"],
            "roll_convention": rule["roll_convention"],
            "holiday_dates_used": sorted(x.isoformat() for x in holidays),
            "rule_effective_from": rule["effective_from"],
            "rule_effective_to": rule.get("effective_to"),
            "source": rule["source"],
            "calculation_steps": steps,
            "assumptions": [
                "This is date arithmetic, not a determination that the supplied rule applies.",
                "No service-method extension, tolling, emergency order, court closure, or special statutory exception is inferred.",
                "The holiday calendar is only as complete as the supplied, verified list.",
                "No time-of-day, timezone, or filing-system cutoff is calculated.",
            ],
            "requires_human_review": True,
        }
