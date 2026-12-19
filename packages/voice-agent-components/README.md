# MycoMind Voice Agent Components

Reusable, framework-neutral voice-control web component.

## Included
- `<mycomind-voice-control>`: accessible microphone, interaction-mode, mute, stop, status and transcript controls.
- Events: `voice-toggle`, `voice-stop`, `voice-wake-stop`, `voice-mute`, and `voice-mode`.
- Host-managed audio capture, transcription, speech synthesis, conversation submission, and permissions.
- The host bundles the Alkove browser SDK for local wake-word detection; see `THIRD_PARTY_NOTICES.md` for its Apache-2.0 notice. No model credentials or cloud voice provider are required.

## Runtime boundaries
Push-to-talk captures only after explicit activation. Hands-free can re-arm after an assistant response while visibly indicating microphone state. Wake-word activation is provided by the experimental host adapter using Alkove; it is not a standalone feature of the framework-neutral control element. Browser speech synthesis is an optional host adapter. Raw audio should not be retained by default.
