#!/usr/bin/env node
/**
 * Local dev script — injects fixture JSON into the Tell HTML template
 * and opens the result in the browser. No agent, no CLI needed.
 *
 * Usage:
 *   node scripts/dev.js                        # uses fixtures/sample.json (legacy TELL_DATA path)
 *   node scripts/dev.js fixtures/other.json    # custom fixture (legacy path)
 *   node scripts/dev.js --split                # split fixtures/sample.json into TELL_DIFF + TELL_EXPL
 *   node scripts/dev.js --split fixtures/x.json
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const args = process.argv.slice(2);
const splitMode = args.includes('--split');
const fixtureArg = args.find(a => !a.startsWith('--'));

const root = path.resolve(__dirname, '..');
const fixturePath = path.resolve(fixtureArg || path.join(root, 'fixtures', 'sample.json'));
const templatePath = path.join(root, 'templates', 'tell-template.html');
const outPath = path.join(root, 'demo', 'dev.html');

if (!fs.existsSync(fixturePath)) {
  console.error(`Fixture not found: ${fixturePath}`);
  process.exit(1);
}

if (!fs.existsSync(templatePath)) {
  console.error(`Template not found: ${templatePath}`);
  process.exit(1);
}

const fixture = fs.readFileSync(fixturePath, 'utf8');
const template = fs.readFileSync(templatePath, 'utf8');

let parsed;
try {
  parsed = JSON.parse(fixture);
} catch (err) {
  console.error(`Invalid JSON in fixture: ${err.message}`);
  process.exit(1);
}

function safeJSON(obj) {
  return JSON.stringify(obj).replace(/<\/script>/gi, '<\\/script>');
}

let out;

if (splitMode) {
  // Split fixture into TELL_DIFF (full parser-style) + TELL_EXPL (explanations only)
  if (!template.includes('__TELL_DIFF_PLACEHOLDER__')) {
    console.error('Template missing __TELL_DIFF_PLACEHOLDER__');
    process.exit(1);
  }

  // TELL_DIFF: full files with lines[], strip explanations from hunks
  const diff = (parsed.files || []).map(f => ({
    name: f.name, oldName: f.oldName || null, status: f.status,
    additions: f.additions, deletions: f.deletions,
    hunks: (f.hunks || []).map(h => ({
      header: h.header,
      hunkStartOld: h.hunkStartOld, hunkStartNew: h.hunkStartNew,
      hunkLinesOld: h.hunkLinesOld, hunkLinesNew: h.hunkLinesNew,
      lines: h.lines || [],
    })),
  }));

  // TELL_EXPL: metadata + files with hunks containing only explanations
  const expl = {
    source: parsed.source, title: parsed.title, ref: parsed.ref,
    issue: parsed.issue, flags: parsed.flags || { learn: false },
    files: (parsed.files || []).map(f => ({
      name: f.name,
      additions: f.additions, deletions: f.deletions,
      hunks: (f.hunks || []).map(h => ({ explanation: h.explanation || null })),
    })),
    coverage: parsed.coverage || [],
    unanchored: parsed.unanchored || [],
  };

  out = template
    .replace('__TELL_DIFF_PLACEHOLDER__', safeJSON(diff))
    .replace('__TELL_EXPL_PLACEHOLDER__', safeJSON(expl))
    .replace('__TELL_DATA_PLACEHOLDER__', 'null');

  console.log('Mode: split (TELL_DIFF + TELL_EXPL)');
} else {
  // Legacy: inject full fixture as TELL_DATA
  if (!template.includes('__TELL_DATA_PLACEHOLDER__')) {
    console.error('Template missing __TELL_DATA_PLACEHOLDER__');
    process.exit(1);
  }
  out = template
    .replace('__TELL_DIFF_PLACEHOLDER__', 'null')
    .replace('__TELL_EXPL_PLACEHOLDER__', 'null')
    .replace('__TELL_DATA_PLACEHOLDER__', safeJSON(parsed));
  console.log('Mode: legacy (TELL_DATA)');
}

fs.writeFileSync(outPath, out, 'utf8');
console.log(`Written: ${outPath}`);

const platform = process.platform;
try {
  if (platform === 'darwin') execSync(`open "${outPath}"`);
  else if (platform === 'win32') execSync(`start "" "${outPath}"`);
  else execSync(`xdg-open "${outPath}"`);
  console.log('Opened in browser.');
} catch {
  console.log(`Open manually: ${outPath}`);
}

console.log(`\nFixture: ${path.relative(root, fixturePath)}`);
console.log(`Files: ${parsed.files?.length ?? '?'}  Hunks: ${parsed.files?.reduce((n, f) => n + (f.hunks?.length ?? 0), 0) ?? '?'}`);
