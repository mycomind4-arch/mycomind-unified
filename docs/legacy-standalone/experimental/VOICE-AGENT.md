# MycoMind Hybrid Voice Agent

## Implemented in this experimental copy

- Reusable `@mycomind/voice-agent-components` web component extracted into the shared library.
- Push-to-talk capture using the browser MediaRecorder API.
- Hands-free conversation mode that re-arms the microphone after the assistant response.
- Visible recording, transcription, speaking, mute and stop states.
- Browser speech synthesis for spoken assistant responses.
- Local audio upload to the loopback-only MycoMind server, temporary FFmpeg conversion, and macOS Speech framework transcription.
- On-device recognition is required. If the Mac does not offer an on-device English model, the request fails rather than sending audio to a cloud transcription service.
- Voice transcripts are sent through the existing `/api/chat` route, preserving the same project context and approval gate as typed prompts.

## Not implemented yet

- Live streaming speech-to-speech, partial transcripts, and barge-in during an agent response.
- LiveKit/Micdrop orchestration. The first version reuses the current MycoMind chat and job system instead.
- Cross-device or phone voice sessions.
- Voice selection and durable voice preferences.

## Privacy and safety

- Microphone permission is requested only after the user presses the voice control. Wake-word listening also requires an explicit click and can be disabled with its dedicated control.
- Mute stops capture and discards an in-progress recording.
- Stop cancels speech playback and discards an in-progress recording.
- Raw audio is processed in a temporary directory and deleted after the transcription call.
- The recognizer is configured to require on-device speech recognition. No cloud fallback is allowed.
- The resulting transcript is handled like a normal MycoMind prompt. Existing project selection and approval checks remain in force.
- The service is protected by MycoMind's localhost-only HTTP middleware.

## Public project capability research

See `library/Reusable Libraries/Voice Agent Components/CAPABILITIES.md` and `THIRD_PARTY_NOTICES.md`. The research identified LiveKit Agents, Alkove, and Micdrop as integration candidates. The Alkove browser SDK is bundled in `static/alkove-wake.js`; its Apache-2.0 license and third-party NOTICE are included in the voice component library.

## Current limitations

The Mac Speech framework must grant Speech Recognition permission and report an on-device English model. Firefox microphone capture uses MediaRecorder, but microphone permission and audio-device access still depend on browser settings. Browser speech synthesis voices vary by installed OS voices. Hands-free mode reopens the mic after each completed reply. Wake-word mode uses Alkove locally in the browser; saying “Hey MycoMind” starts a separate capture for the following request. Wake detection does not send audio to a remote service.
