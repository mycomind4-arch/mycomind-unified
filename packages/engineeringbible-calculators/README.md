# Engineering Bible calculator extraction package

Pinned source: https://github.com/engineeringbible/calculators at `641d55431b1aab019a1ba7bfa61cbc0e3b5c9cf1`.

License: MIT for code; the original upstream `LICENSE` is retained. Upstream articles are excluded because their separate license is CC BY-NC-ND 4.0.

## Verified calculators

### Ohm's law
- Upstream tests: 6/6 passed.
- MycoMind independent checks: 2/2 passed.
- Fuzz/boundary checks: 331 probes, zero findings.
- Verification run: https://github.com/mycomind4-arch/Mycomind/actions/runs/50067092868

### Concrete volume and rebar
- Upstream tests: 8/8 passed.
- MycoMind independent checks: 2/2 passed.
- Fuzz/boundary checks: 416 probes, zero findings.
- Verification run: https://github.com/mycomind4-arch/Mycomind/actions/runs/50067679017
- This is an estimating calculator, not structural design. Its assumptions and limitations must remain visible; its steel-ratio outputs are not engineering approval.

## Combined verification

**18/18 tests passed. 747 fuzz/boundary probes. Zero failing findings and zero infinite-value notes.**

## Commands

```sh
node run-tests.js
node fuzz.js ohms-law concrete-volume
```

Calculation modules and upstream test files are retained verbatim. MycoMind-specific checks are kept in separate files. No upstream webpage, CSS, UI or article content is included.
