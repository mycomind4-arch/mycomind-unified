# Universal Model Switcher

## Current milestone: conversation-preserving Codex model selection

The main composer now allows the user to select the Codex runtime's default model or an explicit model override for the next turn. The selected value is persisted in browser local storage and sent with each run. The server validates the model against an explicit allowlist and passes it through the Codex adapter, including verification repair turns.

The existing project-level Codex thread ID is reused with `resumeThread` when the next run starts. This preserves the existing Codex thread context when changing between models supported by the configured Codex runtime. A running turn is not hot-swapped; selection applies to the next turn.

### Current selectable IDs

- Runtime default (uses `MYCOMIND_CODEX_MODEL` when configured)
- `gpt-5.1-codex`
- `gpt-5.1-codex-mini`
- `gpt-5.1`

The Codex runtime may reject a model ID if the installed Codex CLI/account does not support it. This first increment does not claim support for Anthropic, Gemini, Grok, DeepSeek, OpenRouter, or local Ollama models.

## Next milestones

1. Add secure persistent provider credentials using macOS Keychain so users do not need to reconnect after restarting MycoMind.
2. Add direct provider adapters for Anthropic, Google, OpenAI and other providers, alongside OpenRouter.
3. Add model search, provider/capability filters, favorites, cost estimates and context-window indicators to the picker.
4. Add streamed responses, cancellation, retry and clear per-message provider/model metadata.
5. Extend transcript context to attachments, images, project references and approved MCP tool calls/results.
6. Add context-window budgeting and transparent summarization for conversations too large for a destination model. Never silently discard older context.
7. Add parallel model comparison and automatic routing only after cost visibility and cross-provider tests pass.

## Safety and product constraints

- MycoMind remains a local-first, single-user app.
- No silent provider fallback, hidden paid calls, or automatic model switching.
- Provider calls must use credentials explicitly configured by the user.
- Switching the chat model must not replace the project workspace, Codex/MCP tool configuration, or agent permissions.
- A model switch affects future turns; it must never imply that an in-flight response changed models.
- Context transfer must be tested against real provider APIs before being described as lossless. Provider-specific tool schemas and context limits differ.


## Second milestone: OpenRouter-backed main chat

- Added a standalone main-chat conversation store in SQLite, independent of project build runs and Codex agent threads.
- Added a live OpenRouter model catalog endpoint and a composer selector populated from the catalog.
- Added OpenRouter connection validation. The API key is held in server process memory only; it is not persisted. Reconnect after restarting the local API. An environment-provided `OPENROUTER_API_KEY` is also supported.
- Main-chat messages are persisted with role, model, provider and timestamps. Each new request sends the full stored text transcript for that conversation to the selected model.
- Switching models applies to the next message; prior messages remain in the conversation and are supplied as context.

Current boundaries: this chat path sends text messages only; it does not yet include image/file attachments, MCP tool execution, streamed token output, or automatic context compression. If a conversation exceeds a model's context window, the provider may reject the request; MycoMind must not silently discard history. Those are explicit next milestones.
