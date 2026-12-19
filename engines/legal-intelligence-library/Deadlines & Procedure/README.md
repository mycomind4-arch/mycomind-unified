# Deadlines & Procedure v0.1

Deterministic date arithmetic that runs only from an explicit, source-cited rule object.

## Scope
- Calendar-day and business-day counting.
- Include/exclude trigger-day conventions.
- Optional next/previous business-day adjustment.
- Explicit holiday lists and completeness declaration.
- Rule effective-date validation.
- Source provenance and calculation steps in every result.

## No legal rules bundled
There are no default California, federal, SSA, IRS, immigration, or court deadline rules. A caller must supply a rule with an official HTTPS source, citation, source type, verification date, effective dates, counting convention, and any complete holiday calendar needed by the calculation.

The test rule is synthetic and is not law.

Rule-object schema: see rule.schema.json.

## Example

    from deadline_calculator import DeadlineCalculator

    result = DeadlineCalculator.calculate("2026-12-01", rule_object)

## Deliberate limits
This engine does not infer service extensions, tolling, emergency orders, court closures, filing cutoffs, time zones, or exceptions. It does not decide whether the supplied rule applies to a particular case. Every result requires human review.

## Tests

    python3 -m unittest discover -s tests -v
