## 1. Shared types and issue fetching

- [ ] 1.1 Add `LinkedIssueContext { number: number; title: string; body: string }` type to `packages/shared/pr-types.ts`
- [ ] 1.2 Add `fetchLinkedIssue(runtime, ref, issueNumber)` to `packages/shared/pr-github.ts` — runs `gh issue view <N> --json title,body`, parses response, returns `LinkedIssueContext`
- [ ] 1.3 Add `fetchLinkedIssue(runtime, ref, issueNumber)` to `packages/shared/pr-gitlab.ts` — runs `glab issue view <N> --output json`, parses response, returns `LinkedIssueContext`

## 2. claude-explain.ts — explain prompt and Claude CLI wiring

- [ ] 2.1 Create `packages/server/claude-explain.ts` with `CLAUDE_EXPLAIN_PROMPT` — system prompt instructing Claude to explain each hunk's intent relative to the PR description, linked issue, and plan document; identify which requirements it satisfies and where they live in the plan doc; flag unrelated changes
- [ ] 2.2 Add `CLAUDE_EXPLAIN_SCHEMA_JSON` to `claude-explain.ts` — JSON Schema for `{ files[].{name, hunks[].{explanation: {summary, detail, satisfies, planRef: {path, excerpt}, flag}}}, coverage[] }`
- [ ] 2.3 Add `buildExplainCommand(diff, prBody, issueContext, planContent, schema)` to `claude-explain.ts` — builds `claude --json-schema ... --output-format stream-json` command array following the same pattern as `buildClaudeCommand` in `claude-review.ts`; handles null `planContent` gracefully
- [ ] 2.4 Add `parseExplainStreamOutput(lines)` to `claude-explain.ts` — parses JSONL stream, returns structured explain output, same pattern as `parseClaudeStreamOutput`

## 3. Server — new API endpoints

- [ ] 3.1 Add `GET /api/issue-context` endpoint to `packages/server/review.ts` — fetches first linked issue body via `fetchLinkedIssue`; returns `{ available: true, number, title, body }` or `{ available: false, reason }`; no mode flag required
- [ ] 3.2 Add `POST /api/explain` endpoint to `packages/server/review.ts` — accepts `{ planPath?: string }` body; reads plan docs from `planPath` if provided (all `.md` files in dir, non-recursive, max 20; single file if path is a file); gets diff from VCS layer; gets PR body from `prMetadata`; calls `buildExplainCommand`; spawns Claude CLI; streams JSONL as SSE events; no mode flag required

## 4. ExplainPanel UI component

- [ ] 4.1 Add `'explain'` to `ReviewSidebarTab` union type in `packages/review-editor/components/ReviewSidebar.tsx` and wire up panel slot
- [ ] 4.2 Create `packages/review-editor/components/ExplainPanel.tsx` — initial state is a `PermissionCard`-style confirmation card with plan-path text input and `[Explain]` / `[Not now]` buttons; `[Not now]` closes panel; `[Explain]` POSTs to `/api/explain` and begins streaming
- [ ] 4.3 Implement hunk card rendering in `ExplainPanel` — global hunk number, file path chip, hunk header, summary, detail (Markdown), satisfies badges, planRef chip (path + excerpt), flag badge
- [ ] 4.4 Implement requirements coverage section at bottom of `ExplainPanel` — collapsible, shows each requirement with covered/partial/missing status icon
- [ ] 4.5 Implement loading skeleton in `ExplainPanel` — show skeleton cards for hunks not yet received while streaming; completed hunks render as SSE events arrive
- [ ] 4.6 Add "Ask AI" button to each hunk card — calls `onAskAI(hunkContext)` with formatted context string

## 5. App.tsx — toolbar button and panel wiring

- [ ] 5.1 Add Explain toolbar button to `packages/review-editor/App.tsx` — alongside existing annotations/AI/agents buttons; calls `reviewSidebar.toggleTab('explain')`
- [ ] 5.2 Import and render `ExplainPanel` in the sidebar panel area when `activeTab === 'explain'`
- [ ] 5.3 Wire `onAskAI` callback: sets AI tab input pre-fill text and switches sidebar to `'ai'` tab

## 6. plannotator-tell skill

- [ ] 6.1 Create `apps/skills/plannotator-tell/SKILL.md` — name: `plannotator-tell`, description targeting PR/MR explain use cases, body runs `plannotator review [url]` and instructs user to click the Explain button in the UI (same pattern as `plannotator-review/SKILL.md`)

## 7. End-to-end verification

- [ ] 7.1 Start `plannotator review` against a local branch — confirm Explain button appears in toolbar
- [ ] 7.2 Click Explain button — confirm confirmation card appears with plan-path input and `[Explain]` / `[Not now]` buttons
- [ ] 7.3 Click `[Explain]` with a plan path — confirm explanations stream in with `satisfies` badges and `planRef` chips
- [ ] 7.4 Click `[Explain]` without a plan path — confirm explanations stream in with "No plan path provided" notice; no `satisfies` or `planRef` on cards
- [ ] 7.5 Click "Ask AI" on a hunk card — confirm AI tab opens with pre-filled context
- [ ] 7.6 Confirm all existing toolbar buttons (annotations, AI, agents) are unaffected
