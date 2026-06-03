## Why

`tell`'s core value — tracing each diff hunk all the way back to the planning document that initiated the change — is currently a standalone SKILL.md pattern: one large context-window call, fully serialized, static HTML output, no follow-up interaction. Plannotator already has the right home for this: an interactive review UI, an AI chat panel, and a local HTTP server with streaming AI calls. The missing piece is a single new toolbar button.

The provenance chain is what matters: *changed line → diff hunk → requirement the hunk satisfies → planning document (openspec proposal, spec, SPEC.md) that defined that requirement*. That chain is the explanation. Rendering it in plannotator's existing panel system makes it interactive — users can click through, ask follow-ups, and stay in the same review session.

## What Changes

- **New `explain` toolbar button** in `packages/review-editor/App.tsx` — sits alongside annotations/AI/agents, calls `reviewSidebar.toggleTab('explain')`
- **New `'explain'` tab value** added to `ReviewSidebarTab` union type in `ReviewSidebar.tsx`
- **New `ExplainPanel` component** — starts with a `PermissionCard`-style confirmation card ("Explain this diff against your plan?"), an optional plan-path text input (openspec change dir, SPEC.md, any folder of markdown planning docs), and `[Explain]` / `[Not now]` buttons; after confirmation streams per-hunk explanation cards
- **New `/api/explain` endpoint** in `packages/server/review.ts` — accepts diff + PR body + plan doc content, invokes `claude-explain.ts`, streams JSONL as SSE
- **New `/api/issue-context` endpoint** in `packages/server/review.ts` — fetches linked issue body/title from GitHub/GitLab using existing CLI patterns
- **New `fetchLinkedIssue`** in `pr-github.ts` and `pr-gitlab.ts` — `gh issue view <N> --json title,body` / `glab issue view <N> --output json`
- **New `LinkedIssueContext` type** in `pr-types.ts`
- **New `claude-explain.ts`** in `packages/server/` — explain prompt + per-hunk output schema + Claude CLI command builder (mirrors `claude-review.ts`)
- **New `plannotator-tell` skill** in `apps/skills/plannotator-tell/SKILL.md` — `/plannotator-tell` starts plannotator review and guides users to click the explain button

## Capabilities

### New Capabilities
- `tell-explain-mode`: Server-side explain pipeline — `/api/explain`, `/api/issue-context`, `claude-explain.ts` prompt and schema, `fetchLinkedIssue`
- `explain-ui`: Browser-side explain panel — toolbar button, `ExplainPanel` component with confirmation card + plan path input + streaming explanation cards

### Modified Capabilities
- None — all changes are additive. Existing review mode, all toolbar buttons, all existing panels are untouched.

## Impact

- **Target repo**: `plannotator` (`/Users/cole.boren/Repos/personal/oss/plannotator`)
- `packages/shared/pr-github.ts` and `pr-gitlab.ts` — new `fetchLinkedIssue` function
- `packages/shared/pr-types.ts` — new `LinkedIssueContext` type
- `packages/server/claude-explain.ts` — new file
- `packages/server/review.ts` — two new API endpoints (`/api/explain`, `/api/issue-context`)
- `packages/review-editor/App.tsx` — new toolbar button, new `ExplainPanel` import
- `packages/review-editor/components/ReviewSidebar.tsx` — `'explain'` added to tab union type
- `packages/review-editor/components/ExplainPanel.tsx` — new file
- `apps/skills/plannotator-tell/SKILL.md` — new skill (~12 lines)
- No changes to plannotator CLI entry point, server startup, or diff resolution — the review session already has a loaded diff
- No changes to tell's SKILL.md, tell-parse.ts, or templates — standalone skill stays as-is
