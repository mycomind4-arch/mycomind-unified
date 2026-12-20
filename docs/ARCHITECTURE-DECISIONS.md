# MycoMind Unified — Architecture Decisions

**Status:** Owner-approved architectural direction  
**Last updated:** 2026-12-19  
**Authority:** This document records durable product and engineering decisions. Update it when the owner changes a decision; do not silently reverse decisions during implementation.

## AD-001 — MycoMind is an independent, local-first system

MycoMind must own the core capabilities required to operate: agent orchestration, persistent memory, local workspace/filesystem operations, capability discovery, approvals, and task continuity.

External plugins, MCP servers, model providers, and services are optional extensions. They may add capabilities, but MycoMind must remain useful when any external integration is disconnected or unavailable. Do not make Context Commander, Desktop Commander, or another third-party product a required runtime dependency for core functionality.

## AD-002 — Native persistent memory is a core service

MycoMind must maintain its own durable, searchable memory in its local data home. It must preserve provenance and distinguish:
- user-confirmed decisions and preferences;
- project facts and architecture;
- task state, checkpoints, blockers and handoffs;
- agent observations and recommendations;
- imported historical conversation archives;
- unverified inferences.

Memory must survive restarts and new conversations. Agents should retrieve relevant context before substantial work and write back meaningful decisions and progress. Imported conversation archives are source material, not automatically trusted instructions. Never store secrets or credentials as memory.

Current implementation is partial: current chats/messages are stored in SQLite and a separate ChatGPT export archive supports provenance-preserving import and FTS search. A complete first-party decision/project/agent memory lifecycle is not yet verified.

## AD-003 — Native local filesystem and computer capability

MycoMind must provide first-party local file operations without requiring an external desktop-control product: discover, list, read, create, edit, move, and organize files; work with local repositories; and use local terminals and applications where authorized.

Access must be permissioned and observable. Use explicit approved roots, path canonicalization, symlink/traversal defenses, operation-specific safeguards, and audit records. Reading and editing an approved workspace should be straightforward; destructive operations and access to sensitive locations require stronger confirmation. Never silently grant unrestricted disk access.

Current implementation is workspace-scoped: Codex runs use workspace-write in the selected project or private conversation directory; MCP tools receive a scoped workspace path; the legacy Manus runtime has its own workspace boundary. This is not yet equivalent to native, user-approved access to arbitrary folders across the user's hard drive. MycoCommander and existing computer tooling must be inspected and reused rather than replaced.

## AD-004 — Dynamic, task-specific agent workforce

MycoMind uses one accountable lead/coordinator and creates temporary specialist agents as needed. It must not require a fixed permanent team for every task.

The coordinator decides whether delegation is useful, selects specialist roles/instructions/tools, assigns narrow objectives, and runs independent work in parallel when it shortens the critical path. Dependent work remains ordered. Use a single writer for overlapping code changes and independent QA/security review when proportionate. Agents share project context, relevant memory, tools and Adaptive Workspace infrastructure.

## AD-005 — Cost-aware, provider-independent model selection

Model selection should be based on task difficulty, required reliability, latency and cost. Use the least expensive capable model for routine work; reserve stronger models for complex reasoning, high-impact decisions and independent review. Model providers are replaceable. No agent may spawn unbounded work or exceed configured task, concurrency, time or cost budgets.

Existing provider/model selection is present, but a complete task-aware model router and per-agent budget enforcement are not yet certified. Do not claim automatic cost optimization until tested.

## AD-006 — One shared Adaptive Workspace

Agents share the same underlying project/workspace services. Relevant work areas (code, terminal, browser, writing, image/video, preview) should appear contextually when needed, not as permanent panels or separate applications the user must manage. Conversation remains the primary interface.

## AD-007 — Preserve and integrate before replacing

Inspect existing code, databases, repositories, backups and engines before implementing equivalents. Preserve original, experimental and Unified versions until migration is verified. Do not delete or overwrite existing infrastructure as part of routine integration. Record evidence and dependencies before retiring anything.

## AD-008 — Verification and explicit authority

The agent's self-report is not proof. Report only observed tool results and tests. Local reversible project edits may proceed within approved workspaces. Publishing, deployment, pushes/merges, purchases, sending, destructive actions and changes to sensitive locations require the applicable explicit owner authorization and approval gate.

## AD-009 — Minimal, conversation-first interface

Do not add dashboards, panels or controls merely to expose internal architecture. Show useful activity and work areas contextually. Optimize for capabilities and completed work, not interface surface area.
