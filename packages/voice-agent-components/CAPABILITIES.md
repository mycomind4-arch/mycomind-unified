# Voice Agent Capability Extraction

## Candidate projects reviewed
| Source | Capabilities | License | Decision |
|---|---|---|---|
| livekit/agents | Real-time sessions, STT/LLM/TTS, turn detection, MCP tools, handoffs, evaluation | Apache-2.0 verified | Preferred future orchestration adapter |
| alkove-ai/alkove | On-device wake words, VAD, voice isolation, React hooks, LiveKit/Pipecat adapters | Apache-2.0 verified | Integrated as local browser wake-word adapter; mic/device validation still required |
| Godefroy/micdrop | Browser/React Native transport, turn-taking, interruptions, reconnects, pluggable STT/LLM/TTS | MIT verified | Alternative lighter TypeScript transport |
| agents-ui/agents-kit | Voice controls, transcripts, playback, visualizers, tool/approval UI | Exact license not verified | Design reference only; do not copy code yet |
| orb-ui | Audio-reactive voice orb and provider adapters | Project advertises MIT; source license not verified | Design reference only; do not vendor yet |

## Capabilities to extract into shared library
1. Voice transport adapter: connect, disconnect, audio send/receive, session state.
2. Input lifecycle: permission, device selection, capture, mute, push-to-talk.
3. Voice activity: speech start/end, silence, barge-in, echo suppression.
4. Wake-word adapter: local keyword model, confidence, false-trigger controls.
5. Recognition: partial/final transcript, language, engine health.
6. Output: voice selection, streaming playback, interrupt/cancel, queue.
7. Conversation state: turns, tool events, transcript, errors.
8. Tool bridge: MCP discovery/invocation routed through MycoMind approvals.
9. Agent lifecycle: idle, listening, thinking, speaking, interrupted, error.
10. Observability: latency, dropped audio, recognition confidence, opt-in diagnostics.
11. Privacy: visible mic state, hard mute, no raw-audio retention by default.
12. QA: synthetic audio, turn-taking, false-positive, permission-denied tests.

## Architecture decision
Keep the library provider-neutral. Integrate one orchestration framework only. LiveKit is the stronger long-term candidate because its agent framework supports MCP and turn detection. Alkove can supply local wake/VAD. Micdrop is an alternative if a smaller TypeScript server proves easier. Do not run two orchestration frameworks simultaneously.
