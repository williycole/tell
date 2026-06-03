## ADDED Requirements

### Requirement: Parser produces compact model-input format
The `tell-parse.ts` script SHALL support a `--model` flag that outputs a compact JSON representation suitable for model consumption: abbreviated field names (`t`, `o`, `n`, `x`), `ctx`-type lines omitted, and structural metadata fields (`additions`, `deletions`, `hunkStartOld`, `hunkStartNew`, `hunkLinesOld`, `hunkLinesNew`) omitted. Fields with null values SHALL be omitted. Default output (no flag) SHALL remain unchanged.

#### Scenario: --model flag strips ctx lines and compacts names
- **WHEN** `tell-parse.ts` is run with `--model` flag on a diff containing ctx, add, and del lines
- **THEN** output JSON contains only `add` and `del` lines, with fields `t`, `o`/`n`, and `x`; no `ctx`-type entries appear; null-valued fields are absent

#### Scenario: default output unchanged
- **WHEN** `tell-parse.ts` is run without `--model` flag
- **THEN** output JSON matches the existing schema with full field names and ctx lines included

### Requirement: Model outputs explanation-only JSON
The skill SHALL instruct the model to output a lean JSON structure containing only explanation metadata, indexed by `files[i].hunks[j]`. The model output SHALL NOT include `lines[]` arrays, `status`, `additions`, `deletions`, or hunk position fields. The model output SHALL include `title`, `ref`, `issue`, `source`, `flags`, `files[].name`, `files[].additions`, `files[].deletions`, `files[].hunks[].explanation`, `coverage`, and `unanchored`.

#### Scenario: model output omits lines arrays
- **WHEN** the skill generates a tell report for an MR with 3 files and 8 hunks
- **THEN** the model's raw JSON output contains no `lines` key at any level

#### Scenario: model output preserves file and hunk count
- **WHEN** the parser produces N files each with M_i hunks
- **THEN** the model output contains exactly N file entries each with exactly M_i hunk entries, in the same order

### Requirement: Template merges TELL_DIFF and TELL_EXPL at render time
The HTML template SHALL accept two injected data variables: `TELL_DIFF` (full parser JSON for display) and `TELL_EXPL` (lean model output for explanations, coverage, and metadata). A `mergeData` function SHALL combine them: structural diff data from `TELL_DIFF`, explanations and top-level metadata from `TELL_EXPL`. The template SHALL fall back to `DEMO_DATA` if either variable is absent or malformed.

#### Scenario: successful merge renders full report
- **WHEN** both `TELL_DIFF` and `TELL_EXPL` are injected into the template
- **THEN** the diff panel renders all lines from `TELL_DIFF` and the explanation panel renders all explanations from `TELL_EXPL`, matched by file/hunk index

#### Scenario: backwards compat with old TELL_DATA format
- **WHEN** `TELL_DATA` is injected (old single-blob format, e.g., a cached report)
- **THEN** the template renders correctly using the existing single-blob path

#### Scenario: missing TELL_EXPL falls back gracefully
- **WHEN** `TELL_DIFF` is present but `TELL_EXPL` is absent
- **THEN** the template renders the demo data rather than a broken page

### Requirement: SKILL.md documents new IO contract
The SKILL.md SHALL describe the two-step output: (1) run `tell-parse.ts --model` for model input, (2) run `tell-parse.ts` (default) for display, (3) model outputs lean JSON, (4) inject both blobs into template. The skill SHALL also document the `--model` flag and the lean output schema.

#### Scenario: skill instructions match implementation
- **WHEN** a developer reads SKILL.md and follows its instructions for Step 3 and Step 6
- **THEN** the commands they run and the JSON schema they target match actual parser and template behavior
