## ADDED Requirements

### Requirement: fetchLinkedIssue retrieves issue body from platform
The system SHALL provide `fetchLinkedIssue(runtime, ref, issueNumber)` in both `pr-github.ts` and `pr-gitlab.ts`. This function SHALL return a `LinkedIssueContext` object containing `number`, `title`, and `body`. It SHALL use the same CLI runtime pattern as existing PR fetching (`gh issue view <N> --json title,body` for GitHub; `glab issue view <N> --output json` for GitLab).

#### Scenario: GitHub issue fetched successfully
- **WHEN** `fetchLinkedIssue` is called with a valid GitHub issue number
- **THEN** returns `{ number, title, body }` with the issue's full description text

#### Scenario: issue fetch fails gracefully
- **WHEN** `gh` CLI is unavailable or the issue number is invalid
- **THEN** function throws an error with a descriptive message; callers treat absence of issue context as non-fatal

### Requirement: /api/issue-context endpoint returns linked issue body
The review server SHALL expose a `GET /api/issue-context` endpoint. It SHALL fetch the body and title of the first linked issue from `PRContext.linkedIssues` using `fetchLinkedIssue`. If no linked issues exist or the fetch fails, it SHALL return `{ available: false, reason: "<message>" }`. The endpoint SHALL be available on the existing review server without any mode flag.

#### Scenario: PR has a linked issue with fetchable body
- **WHEN** browser requests `GET /api/issue-context` during an active review session
- **THEN** returns `{ available: true, number, title, body }`

#### Scenario: PR has no linked issues
- **WHEN** browser requests `GET /api/issue-context` with no linked issues in PRContext
- **THEN** returns `{ available: false, reason: "No linked issues found" }`

### Requirement: claude-explain.ts defines the explain prompt and output schema
The system SHALL provide `packages/server/claude-explain.ts` containing:
- `CLAUDE_EXPLAIN_PROMPT`: system prompt instructing Claude to explain each diff hunk's intent relative to the PR description, linked issue body, and plan document — identifying which requirement (by label or ID) each hunk satisfies and where in the plan doc that requirement is defined
- `CLAUDE_EXPLAIN_SCHEMA_JSON`: JSON Schema for the structured output — an array of per-file explanations, each containing per-hunk `{ summary, detail, satisfies[], planRef: { path, excerpt }, flag }` objects, plus a top-level `coverage` array
- `buildExplainCommand(diff, prBody, issueContext, planContent, schema)`: builds the `claude --json-schema ... --output-format stream-json` command, following the same pattern as `buildClaudeCommand` in `claude-review.ts`
- `parseExplainStreamOutput(lines)`: parses the JSONL output stream, same pattern as `parseClaudeStreamOutput`

#### Scenario: explain output schema is valid
- **WHEN** `CLAUDE_EXPLAIN_SCHEMA_JSON` is parsed
- **THEN** it validates successfully as JSON Schema with required fields: `files[].name`, `files[].hunks[].explanation.{summary,detail,satisfies,planRef,flag}`, `coverage[]`

#### Scenario: explain command built with plan content
- **WHEN** `buildExplainCommand` is called with diff, PR body, issue context, and plan document content
- **THEN** returns a command array that includes `--json-schema`, `--output-format`, `stream-json`, and embeds the diff, plan content, and context in the user message

#### Scenario: explain command built without plan content
- **WHEN** `buildExplainCommand` is called with null plan content
- **THEN** returns a valid command array; prompt instructs Claude to describe what changed and why without requirement tracing

### Requirement: /api/explain endpoint invokes Claude and streams explanations
The review server SHALL expose a `POST /api/explain` endpoint. It SHALL:
1. Accept `{ planPath?: string }` in the request body
2. Get the current diff from the VCS layer
3. Get PR body from `prMetadata`
4. Read plan document content from `planPath` if provided (all `.md` files in directory, non-recursive, max 20 files; single file if path points to a file)
5. Get issue context from `/api/issue-context` (non-blocking — proceeds without it if unavailable)
6. Invoke `buildExplainCommand` and spawn the Claude CLI process
7. Stream JSONL output back to the client via Server-Sent Events (SSE), same pattern as other streaming endpoints in the server

The endpoint SHALL be available on the existing review server without any mode flag. It SHALL NOT require a new server startup option.

#### Scenario: successful explain invocation with plan path
- **WHEN** browser POSTs to `/api/explain` with `{ planPath: "openspec/changes/add-auth/" }` during an active review session
- **THEN** server responds with `Content-Type: text/event-stream` and streams SSE events containing partial and final explanation JSON with `planRef` populated

#### Scenario: successful explain invocation without plan path
- **WHEN** browser POSTs to `/api/explain` with `{}` (no plan path)
- **THEN** server streams explanations without `planRef` fields; `coverage` array is empty

#### Scenario: plan path directory read
- **WHEN** `planPath` points to a directory
- **THEN** server reads all `.md` files in that directory (non-recursive); if more than 20 files exist, reads the first 20 alphabetically and includes a warning in the SSE stream

### Requirement: plannotator-tell skill runs plannotator review
The system SHALL include `apps/skills/plannotator-tell/SKILL.md` — a Claude Code skill that, when invoked as `/plannotator-tell [url-or-path]`, starts `plannotator review [url-or-path]` and guides the user to click the Explain button in the review UI to begin the explain session. It SHALL follow the same pattern as `plannotator-review/SKILL.md`.

#### Scenario: skill invoked
- **WHEN** user runs `/plannotator-tell`
- **THEN** skill starts plannotator review and provides a brief instruction to click the Explain button once the UI opens
