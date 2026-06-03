## Why

The `tell` skill sends the model full diff data (every `lines[]` array verbatim), then asks the model to echo it back unchanged inside the output JSON — paying output tokens twice for data that was already computed by the parser. On a 500-line diff this wastes ~25k output tokens with zero accuracy benefit.

## What Changes

- **Decouple diff data from model output**: model outputs only explanation metadata (indexed by file/hunk); a post-step merges it with the existing parser JSON before template injection
- **Strip context lines from model input**: `ctx`-type lines exist for human readability in the viewer; model only needs `add`/`del` lines to write explanations (with configurable context boundary lines retained for hunk framing)
- **Compact JSON field names in model-facing representation**: `type/oldNum/newNum/text` → `t/o/n/x` reduces per-line token weight ~25%

## Capabilities

### New Capabilities
- `lean-model-io`: Separate the data the model reads and writes from the full diff representation the template renders; model receives a compact, stripped input and emits a lightweight explanation-only output

### Modified Capabilities
- None — no user-facing behavior changes; same HTML report, same terminal summary, same follow-up conversation

## Impact

- `SKILL.md`: new input format instructions, new output schema (explanations-only JSON)
- `tell-parse.ts`: new `--model` flag emitting compact, ctx-stripped JSON; existing default output unchanged for display path
- `templates/tell-template.html`: accept two data blobs (`TELL_DIFF` + `TELL_EXPL`) and merge at render time, OR accept pre-merged JSON from a post-step
- No breaking changes to the `/tell` invocation interface
