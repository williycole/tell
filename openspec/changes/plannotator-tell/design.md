## Context

Plannotator's review UI already has a toolbar with three toggle buttons: `annotations`, `ai`, and `agents`. Each button calls `reviewSidebar.toggleTab('<tab>')` and the corresponding panel renders on the right side. `PermissionCard.tsx` shows the inline approve/deny pattern already used in the repo. `claude-review.ts` shows the `claude --json-schema --output-format stream-json` pattern for structured AI output.

The explain feature slots in as a fourth toolbar button + fourth panel. The review session already has a loaded diff, PR metadata, and VCS context — no new CLI entry point or server startup is needed.

**Target repo:** `plannotator` at `/Users/cole.boren/Repos/personal/oss/plannotator`

## Goals / Non-Goals

**Goals:**
- One new toolbar button opens an explain panel without disrupting the existing session
- User optionally provides a plan path (openspec dir, SPEC.md, any markdown planning folder)
- Per-hunk explanations trace the provenance chain: changed line → requirement → planning document
- Explanations stream into the panel as they arrive; user can ask follow-ups in the AI panel
- Works for any diff already loaded in plannotator (local or PR)

**Non-Goals:**
- New `plannotator tell` CLI command or new server startup mode
- Changing how the diff is resolved or the review session is started
- Replacing `plannotator review` behavior
- Replacing the standalone `tell` SKILL.md skill

## Decisions

### Decision 1: Toolbar button + panel, not a new CLI mode

Plannotator's `prepareLocalReviewDiff` and `fetchPR` already resolve diffs. The review session has everything the explain pipeline needs. Adding a toolbar button is three changes: add `'explain'` to the tab union, add the button JSX in `App.tsx`, add the panel component. No CLI or server startup changes.

**Alternative considered:** New `plannotator tell [PR-URL]` CLI mode with `explainMode: boolean` server flag. Rejected — the diff is already loaded; forcing users to start a separate session is friction with no payoff.

### Decision 2: PermissionCard-style confirmation before invoking Claude

The panel opens with a confirmation card (mirrors `PermissionCard.tsx`): a statement of what the explain call will do, an optional plan-path text input, and `[Explain]` / `[Not now]` buttons. This gives users control and a place to point the explain call at their planning document before any API call is made.

**Plan path input** accepts any of:
- An openspec change directory (`openspec/changes/add-auth/`)
- A single spec or proposal file (`SPEC.md`, `openspec/changes/add-auth/specs/auth/spec.md`)
- Any directory of markdown planning docs

If left blank, the explain call runs without plan context — explanations are diff-anchored only (what changed and why, no requirement tracing).

### Decision 3: `/api/explain` and `/api/issue-context` on the existing review server, always available

Both endpoints are added to the existing `startReviewServer` without any mode flag. They're POST/GET on paths that don't conflict with existing routes. If the endpoints are hit outside of an active review session they return appropriate errors. This avoids any conditional server startup logic.

**Alternative considered:** `explainMode: boolean` flag on server startup, endpoints return 400 outside explain mode. Rejected — the endpoints are useful regardless of how the session started, and mode flags complicate the server startup path.

### Decision 4: Plan path resolved server-side, content read at request time

The browser sends the user-provided plan path (string) in the `POST /api/explain` body. The server reads the file(s) at that path, injects the content into the explain prompt alongside the diff and PR body. If the path is a directory, the server reads all `.md` files in it (non-recursive, to keep scope bounded).

**Alternative considered:** Browser reads plan files via a `/api/plan-content?path=...` endpoint. Rejected — the server already runs with local filesystem access; browser-to-server file roundtrip adds latency for no gain.

### Decision 5: Provenance chain as the primary prompt objective

`CLAUDE_EXPLAIN_PROMPT` in `claude-explain.ts` instructs Claude to answer a specific question for each hunk: "which requirement (from the plan doc) does this change satisfy, and where in the plan doc does that requirement live?" The output schema captures `satisfies[]` (requirement IDs/labels), `planRef` (path + excerpt), `summary`, `detail`, and `flag`.

This mirrors tell's core mechanic: the explanation is only valuable if it traces back to the plan. An explanation that just says "this adds a column" is noise; one that says "this satisfies the `user-sessions` requirement in `specs/auth/spec.md` §3.2" is the signal.

## Risks / Trade-offs

- **No plan path provided**: Explain runs without plan context. Explanations describe what changed but can't trace to requirements. ExplainPanel shows a notice: "No plan path provided — explanations will not reference requirements."
- **Plan path is a large directory**: Reading all `.md` files recursively could produce a very large context. Mitigation: non-recursive read, max 20 files, warn if truncated.
- **Claude CLI not on PATH**: `/api/explain` returns a clear error displayed in ExplainPanel, same pattern as review mode.
- **Large diffs**: Batch by 10 files per Claude call; stream results as each batch completes.
- **Issue body unavailable**: `/api/issue-context` fails gracefully; explain proceeds without it.

## Open Questions

- Should `ExplainPanel` show inline plan-ref chips on each hunk card, or only in a separate provenance section? Leaning toward both.
- Should the plan path be persisted across sessions (localStorage)? Useful for long-lived openspec changes.
- Should re-running explain (after editing plan docs) append or replace the existing explanation cards?
