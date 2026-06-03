## 1. tell-parse.ts — add --model flag

- [x] 1.1 Add `--model` CLI flag detection in the entry point (check `process.argv`)
- [x] 1.2 Add `toModelJSON(files: DiffFile[])` function that maps parser output to compact format: field names `t/o/n/x`, omits ctx lines, omits null-valued fields, omits structural metadata (`additions`, `deletions`, `hunkStart*`, `hunkLines*`)
- [x] 1.3 Wire `--model` flag: when set, call `toModelJSON` before writing to stdout; default path unchanged
- [x] 1.4 Verify: run a sample diff through both paths and confirm default output unchanged, `--model` output has no ctx lines and uses short field names

## 2. templates/tell-template.html — accept TELL_DIFF + TELL_EXPL

- [x] 2.1 Add `mergeData(diff, expl)` function that walks `diff.files[i].hunks[j]`, attaches `expl.files[i]?.hunks[j]?.explanation`; top-level fields (`title`, `ref`, `issue`, `source`, `flags`, `coverage`, `unanchored`) come from `expl`
- [x] 2.2 Change template init: `const DATA = mergeData(window.TELL_DIFF, window.TELL_EXPL) || window.TELL_DATA || DEMO_DATA` (preserves backwards compat with cached reports using old `TELL_DATA`)
- [x] 2.3 Update `__TELL_DATA_PLACEHOLDER__` injection comment in template to note it now expects two placeholders: `__TELL_DIFF_PLACEHOLDER__` and `__TELL_EXPL_PLACEHOLDER__`
- [x] 2.4 Verify: open demo in browser with split vars, confirm diff panel and explanation panel both render correctly

## 3. SKILL.md — update Step 3 and Step 6

- [x] 3.1 Step 3b: change parser command to use `--model` flag for the model-input JSON: `git diff ... | ts-node <SKILL_DIR>/tell-parse.ts --model`
- [x] 3.2 Step 3b: add a separate command for the display diff (no flag): `git diff ... | ts-node <SKILL_DIR>/tell-parse.ts` — store as `DISPLAY_JSON` to be injected as `TELL_DIFF`
- [x] 3.3 Step 4: update "Build the explanation" instructions to reference the lean model input format (short field names, no ctx lines)
- [x] 3.4 Step 6a: replace full tell JSON schema with lean output schema (omit `lines[]`, `status`, `hunkStart*`, `hunkLines*`; keep `files[].additions`, `files[].deletions` for terminal summary)
- [x] 3.5 Step 6b: update injection step to write two `<script>` vars: `window.TELL_DIFF = <DISPLAY_JSON>` and `window.TELL_EXPL = <lean model JSON>`; update template placeholder names accordingly
- [x] 3.6 Rule 10: update to reference `--model` flag and note that `lines[]` is no longer in model output

## 4. End-to-end verification

- [x] 4.1 Run `/tell` on a real MR (or local diff) and confirm HTML report opens with correct diff lines and explanations
- [x] 4.2 Confirm terminal summary still prints file stats (additions/deletions) correctly
- [x] 4.3 Open a cached old-format report (`/tmp/tell-N.html` with `TELL_DATA`) and confirm it still renders without error
- [x] 4.4 Spot-check output token count vs baseline on the same diff (rough comparison is fine)
