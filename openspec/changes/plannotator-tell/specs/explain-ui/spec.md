## ADDED Requirements

### Requirement: Explain toolbar button opens explain panel
`App.tsx` SHALL include an Explain toolbar button alongside the existing `annotations`, `ai`, and `agents` buttons. The button SHALL call `reviewSidebar.toggleTab('explain')`. The `ReviewSidebarTab` union type in `ReviewSidebar.tsx` SHALL include `'explain'`. All existing tabs and buttons SHALL be unaffected.

#### Scenario: explain button toggles panel
- **WHEN** user clicks the Explain toolbar button
- **THEN** the explain panel opens on the right side; clicking it again closes the panel
- **AND** all other toolbar buttons continue to work normally

#### Scenario: explain tab absent from existing tab rendering
- **WHEN** `ReviewSidebar` renders with `activeTab` set to `'annotations'`, `'ai'`, or `'agents'`
- **THEN** no explain panel content is rendered; existing panel behavior is unchanged

### Requirement: ExplainPanel shows confirmation card before invoking Claude
`ExplainPanel.tsx` SHALL render a `PermissionCard`-style confirmation card as its initial state. The card SHALL display a brief statement of what the explain call will do ("Explain this diff against your plan, tracing each change back to the requirements that motivated it"). It SHALL include an optional plan-path text input (placeholder: "Path to plan docs (optional) — e.g. openspec/changes/add-auth/") and two buttons: `[Explain]` and `[Not now]`. Clicking `[Not now]` SHALL close the panel. Clicking `[Explain]` SHALL begin the explain session.

#### Scenario: confirmation card is initial state
- **WHEN** user opens the explain panel for the first time in a session
- **THEN** only the confirmation card is visible; no explanation cards are shown yet

#### Scenario: plan path input is optional
- **WHEN** user clicks `[Explain]` with no plan path entered
- **THEN** explain proceeds; panel shows a notice "No plan path provided — explanations will not reference requirements"; hunk cards render without `planRef` or `satisfies` badges

#### Scenario: plan path input provided
- **WHEN** user enters a plan path and clicks `[Explain]`
- **THEN** explain proceeds with that path; server reads the plan docs; hunk cards include `planRef` and `satisfies` badges

### Requirement: ExplainPanel renders per-hunk explanation cards
After the user confirms, `ExplainPanel` SHALL render one explanation card per hunk, in file order (global hunk numbering continuous across files). Each card SHALL display: hunk number, file path chip, hunk header (`@@ ... @@`), summary (5–8 words), detail paragraph (Markdown rendered), `satisfies` badges listing requirement labels, `planRef` chip (file path + short excerpt) when present, and a flag badge when `flag` is non-null (`tangential` or `non-behavioral`). A collapsible requirements coverage section SHALL appear at the bottom of the panel.

#### Scenario: explanation cards render in hunk order
- **WHEN** explain panel is active with 3 files containing 2, 1, 3 hunks respectively
- **THEN** explanation cards appear as hunks 1–2 (file 1), hunk 3 (file 2), hunks 4–6 (file 3), in that order

#### Scenario: planRef chip on card
- **WHEN** a hunk explanation has `planRef: { path: "specs/auth/spec.md", excerpt: "user sessions SHALL..." }`
- **THEN** the card shows a chip with that path and excerpt; clicking it could (future) navigate to the file

#### Scenario: card shows satisfies badges
- **WHEN** a hunk explanation has `satisfies: ["req-1", "req-3"]`
- **THEN** the card shows two badges labeled "req-1" and "req-3"

#### Scenario: coverage section renders all requirements
- **WHEN** coverage data contains covered, partial, and missing entries
- **THEN** coverage section shows each requirement with the correct status indicator: ✓ covered, ~ partial, ✗ missing

#### Scenario: loading state while explanations stream
- **WHEN** `/api/explain` is still streaming
- **THEN** ExplainPanel shows a loading skeleton for hunks not yet received; completed hunks render immediately as SSE events arrive

### Requirement: Ask AI follow-up scoped to a hunk
Each explanation card in `ExplainPanel` SHALL include an "Ask AI" button. Clicking it SHALL switch focus to the `ai` tab and pre-populate the AI input with the hunk's context (file path + hunk header + summary) as a reference so the user can ask a follow-up question anchored to that specific hunk.

#### Scenario: Ask AI button switches to AI tab with context
- **WHEN** user clicks "Ask AI" on hunk 3's explanation card
- **THEN** sidebar switches to AI tab and input is pre-filled with a context reference like "Re: hunk 3 in path/to/file.ex (@@ -24,6 +30,12 @@) — "

#### Scenario: AI tab accepts free-form question after pre-fill
- **WHEN** AI input is pre-filled from "Ask AI" click
- **THEN** user can edit or append to the pre-filled text before sending
