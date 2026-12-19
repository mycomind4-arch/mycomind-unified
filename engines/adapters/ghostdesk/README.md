# GhostDesk browser runtime adapter

This directory contains MycoMind's custom semantic-browser runtime wrapper, not the upstream GhostDesk source. The upstream GhostDesk project is separately licensed (FSL); keep that source and its container image as an external dependency and preserve its license notices.

The wrapper runs inside the isolated GhostDesk container and communicates over newline-delimited JSON on stdin/stdout. It supports navigation, DOM snapshots, element inspection, clicks, safe text entry, select, press, wait, screenshot and tabs. It allows public HTTP(S) pages and the authenticated current-project preview bridge only; DNS results resolving to private, loopback, link-local, reserved, multicast or unspecified addresses are blocked. Password, file and hidden inputs are not fillable; downloads and external-app links are blocked.

## Container prerequisites

The existing local GhostDesk devcontainer had a user-authored Dockerfile patch adding Python 3, a dedicated `/opt/mycomind-playwright` virtual environment, Playwright 1.65.3, Chromium, and copying this script to `/opt/mycomind_browser_runtime.py`. That patch is preserved in the private `~/.mycomind/legacy-backups` area; it is not applied to or bundled with the FSL upstream source here.

## Status

- Wrapper source migrated.
- Python syntax check is part of the Unified backend verification.
- The active Unified app has not yet been wired to launch this runtime through the GhostDesk container; do not treat the browser runtime as production-enabled until that integration and the custom image are verified.
