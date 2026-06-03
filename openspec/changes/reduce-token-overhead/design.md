## Context

`tell` today has one data flow for a diff:

```
git diff → tell-parse.ts → parser JSON
                               │
                    ┌──────────┴────────────────────┐
                    │  MODEL INPUT                  │
                    │  (full parser JSON, pretty)   │
                    └──────────┬────────────────────┘
                               │
                    ┌──────────┴────────────────────┐
                    │  MODEL OUTPUT                 │
                    │  full tell JSON =             │
                    │    parser lines[] (verbatim)  │
                    │  + explanations               │
                    │  + coverage                   │
                    └──────────┬────────────────────┘
                               │
                    ┌──────────┴────────────────────┐
                    │  TEMPLATE                     │
                    │  injects single JSON blob     │
                    └───────────────────────────────┘
```

Problems:
1. Model re-emits every diff line in its output — ~25k output tokens for a 500-line diff
2. `ctx` lines bulk up the model's input but carry minimal signal for explanation generation
3. Verbose field names (`type`, `oldNum`, `newNum`, `text`) across hundreds of objects

## Goals / Non-Goals

**Goals:**
- Cut model output tokens by ~60–80% for typical diffs
- Cut model input tokens ~30–40% by stripping low-signal ctx lines
- Retain 100% display fidelity — viewer unchanged
- No change to `/tell` invocation interface

**Non-Goals:**
- Changing the HTML report's appearance or interaction model
- Chunked/streaming processing for very large diffs (separate concern)
- Changing how MR/issue metadata is fetched

## Decisions

### Decision 1: Lean output schema — model emits explanations only

Model stops emitting `lines[]`. New model output schema:

```json
{
  "title": "...",
  "ref": "...",
  "issue": { "number": 0, "title": "..." },
  "source": { "type": "...", "label": "..." },
  "flags": { "learn": false },
  "files": [
    {
      "name": "path/to/file.ex",
      "hunks": [
        {
          "explanation": {
            "summary": "...",
            "detail": "...",
            "satisfies": ["req-1"],
            "flag": null,
            "learn": null
          }
        }
      ]
    }
  ],
  "coverage": [...],
  "unanchored": [...]
}
```

Model omits: `status`, `additions`, `deletions`, `hunkStartOld`, `hunkStartNew`, `hunkLinesOld`, `hunkLinesNew`, `lines[]` — these come from parser output.

Post-step merges by index (`files[i].hunks[j]`): parser provides structural data, model provides `explanation`. The SKILL.md injection step writes two vars into the template:

```js
window.TELL_DIFF = <parser JSON>;
window.TELL_EXPL = <lean model JSON>;
```

Template merges at render time (no extra tooling needed).

**Alternatives considered:**
- Single merged JSON written by a shell script: requires distributing a merge script, adds a dependency
- Model still outputs full JSON but skips `lines[]` fields: still re-emits file metadata; the two-var approach is cleaner
- Keep current approach, just add a `--lean` flag: degrades DX; this should just be the default

### Decision 2: tell-parse.ts `--model` flag strips ctx lines and compacts field names

New flag `--model` produces a compact representation for model input:

```json
[
  {
    "name": "path/to/file.ex",
    "status": "M",
    "hunks": [
      {
        "header": "@@ -24,6 +30,12 @@",
        "lines": [
          { "t": "del", "o": 26, "x": "    Port     int" },
          { "t": "add", "n": 32, "x": "    Port     int    `yaml:\"port\" default:\"5432\"`" }
        ]
      }
    ]
  }
]
```

Changes vs default output:
- Field names: `t` (type), `o` (oldNum), `n` (newNum), `x` (text) — omit fields with null value
- `ctx` lines: stripped entirely
- `additions`, `deletions`, `hunkStart*`, `hunkLines*`: omitted (model doesn't need them)

Default output (no flag) unchanged — still used for `TELL_DIFF` display path.

**Alternatives considered:**
- Separate script `tell-parse-model.ts`: two files to maintain; a flag on the same script is cleaner
- Filter ctx in SKILL.md via jq: works but adds jq as a dep and puts the logic outside the parser
- Keep 1 boundary ctx line above/below each hunk: adds complexity for marginal accuracy gain; can revisit if accuracy regresses

### Decision 3: Template accepts TELL_DIFF + TELL_EXPL, merges at render time

Template init changes from:
```js
const DATA = window.TELL_DATA || DEMO_DATA;
```
to:
```js
const DATA = mergeData(window.TELL_DIFF, window.TELL_EXPL) || DEMO_DATA;
```

`mergeData` function (~15 lines): walks `TELL_DIFF.files[i].hunks[j]`, attaches `TELL_EXPL.files[i].hunks[j].explanation`. Top-level fields (`title`, `ref`, `issue`, `source`, `flags`, `coverage`, `unanchored`) come from `TELL_EXPL`. Falls back to `DEMO_DATA` if either is absent.

Backwards compat: if `TELL_DATA` is set (old format), still works. This covers any cached reports on disk.

## Risks / Trade-offs

- **Index alignment**: merge relies on `files[i].hunks[j]` matching between parser and model output. Model must not reorder or omit files/hunks. SKILL.md must instruct model to preserve file/hunk count exactly, even for empty-hunk files. → Mitigation: SKILL.md rule + template falls back to "no explanation" gracefully if index mismatches.

- **Accuracy without ctx lines**: model explains hunks with less surrounding code context. This is acceptable for most diffs; complex refactors where the rename/pattern matters may see slightly thinner explanations. → Mitigation: if accuracy regresses in practice, add a `--full-ctx` flag to the parser that keeps ctx lines in model input.

- **Cached reports**: existing `/tmp/tell-N.html` files use the old `TELL_DATA` single-blob format. → Mitigation: template checks for `TELL_DATA` as fallback; old caches still render correctly.

## Open Questions

- Should `--model` mode retain 1 ctx line at hunk boundaries (to give the model a "landing pad")? Leaning no — keep it simple, revisit if accuracy suffers.
- Should the lean output schema still include `additions`/`deletions` per file for the terminal summary? They're cheap for the model to echo and currently printed in the terminal output. Leaning yes — keep them in the lean schema.
