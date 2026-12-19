# SSA Disability Evaluation & Evidence Engine

Version 0.1 — evidence-readiness and structured review only.

## Purpose
A reusable intake and evidence-organization engine for adult Title II SSDI and Title XVI SSI disability cases. It keeps nonmedical program screening separate from the medical sequential evaluation and reports missing evidence without deciding eligibility.

## Included
- `src/disability_evaluation.py`: dependency-free Python evidence inventory and review checklist.
- `tests/test_disability_evaluation.py`: unit tests.
- `evidence_schema.json`: input contract.
- `EVALUATION-MAP.md`: five-step evaluation, technical screening, evidence mapping, and source references.

## Output contract
The engine returns `incomplete_evidence_inventory` or `ready_for_human_review`. The latter means only that the configured evidence fields are populated. It is not a finding that the evidence is sufficient, credible, legally adequate, or that the claimant is disabled.

## Separate program screens
- SSDI: SSA must verify insured status using the earnings record, quarters of coverage, date last insured, and potential onset date. This engine does not calculate them.
- SSI: income, resources, living arrangement, residency, and other nonmedical eligibility factors must be assessed separately. This engine does not calculate countable income or resources.
- Concurrent claims: both screens remain distinct.

## Adult five-step review
The engine records review status for SGA, severity/duration, listings/equivalence, past relevant work, and other work. It does not make the findings. Use the rule version and facts applicable to the period being adjudicated.

## Run tests
```sh
python3 -m unittest discover -s tests -v
```

## Safety
Never turn diagnosis labels, claimant-reported limitations, incomplete records, or a completeness flag into an automated legal conclusion. Preserve provenance for every evidence item. Human review is mandatory for technical eligibility, medical equivalence, RFC, vocational findings, and any submission to SSA.
