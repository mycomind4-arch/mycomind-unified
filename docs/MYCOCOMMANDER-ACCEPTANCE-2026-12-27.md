# MycoCommander live desktop acceptance

Run on macOS: npm run test:acceptance:desktop

This uses the native MycoMind desktop-control wrapper and a disposable TextEdit fixture, not Desktop Commander for the actions under test. The test opens a fixture and sends real input; do not run while actively using the computer. It requires existing Accessibility and Screen Recording permission. It leaves its temporary fixture and window available for inspection.

2026-12-27: 14/14 checks passed on MacBook-Pro-3. Verified permission status, app inventory, allowlist rejection, fixture inspection, screenshot, raise, text replacement (changed value fingerprint), stale fingerprint rejection, navigation key, bounded click, scroll, wrong-window rejection, unsafe key rejection and oversized text rejection. The initial run failed four checks because a click at the top-left closed the disposable fixture window. The test was corrected to click within the document area and rerun successfully. This is a fixture issue, not evidence of a product defect.

Scope: this is not certification of all apps, arbitrary GUI automation, or the complete agent-to-tool path. No real user documents were edited. OS permission prompts, destructive operations, external accounts and privileged actions were not exercised. Additional end-to-end agent, application-specific and recovery coverage remains necessary.
