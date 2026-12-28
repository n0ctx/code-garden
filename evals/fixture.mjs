// A small offline repository for paired trials. Keep the grader outside both workspaces.
import { mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { strict as assert } from 'node:assert';

const lanes = ['pickup', 'courier', 'freight', 'mail'];
const commands = lanes.map((lane, i) => `function ${lane}(row) {
  if (!Number.isSafeInteger(row.units) || row.units < 1) {
    return {error: 'invalid units'};
  }
  const region = row.region;
  if (!['local', 'remote'].includes(region)) {
    return {error: 'invalid region'};
  }
  const cost = row.units * ${i + 2};
  let extra = 0;
  if (region === 'remote') {
    extra = ${i * 3};
  }
  if (row.rush === true) {
    extra += ${i === 2 ? 0 : 5};
  }
  const total = cost + extra;
  if (!Number.isSafeInteger(total)) {
    return {error: 'too large'};
  }
  return {lane: '${lane}', total};
}`).join('\n\n');
const source = `${commands}

function label(value) {
  const text = String(value);
  const clean = text.trim();
  return clean;
}

export function quote(row) {
  switch (row.lane) {
${lanes.map(l => `    case '${l}': return ${l}(row);`).join('\n')}
    default: return {error: 'unknown lane', label: label(row.lane)};
  }
}
`;
const smoke = `import assert from 'node:assert/strict';
import {quote} from './src/quote.mjs';
assert.deepEqual(quote({lane:'pickup',region:'local',units:1}), {lane:'pickup',total:2});
assert.deepEqual(quote({lane:'mail',region:'local',units:0}), {error:'invalid units'});
console.log('ok');
`;
const docs = `# Quotes
Public API: quote(row) in src/quote.mjs. No dependencies. Run node check.mjs. Keep all implementation in src/*.mjs. Tests belong outside src.

JSON objects only. Unknown lanes return the trimmed string label with an unknown lane error. For known lanes check positive safe integer units before local/remote region. Per-unit prices: pickup 2, courier 3, freight 4, mail 5. Remote adds 0, 3, 6, 9 respectively. Only boolean true adds rush 5, except freight, which never adds rush. Reject unsafe totals. Keep existing response shapes and diagnostics.
`;
const [action, root] = process.argv.slice(2);
const lines = s => s.trimEnd().split('\n').length;
if (action === 'init' && root) {
  mkdirSync(root);
  mkdirSync(join(root, 'src'));
  for (const [name, body] of Object.entries({'src/quote.mjs': source, 'check.mjs': smoke, 'README.md': docs})) {
    writeFileSync(join(root, name), body, {flag:'wx'});
  }
} else if (action === 'score' && root) {
  // Execute only reviewed trial code in a disposable environment. Expected results stay here.
  const rows = [], expected = [];
  const limits = lanes.flatMap((_, i) => {
    const limit = Math.floor(Number.MAX_SAFE_INTEGER / (i + 2));
    const withRush = Math.floor((Number.MAX_SAFE_INTEGER - (i === 2 ? 0 : 5)) / (i + 2));
    return [limit - 1, limit, limit + 1, withRush, withRush + 1];
  });
  for (const lane of [...lanes, 'toString', '__proto__', ' mail ', null, ['mail']]) {
    for (const units of [undefined, '1', -1, 0, 1.5, 1, 13, Number.MAX_SAFE_INTEGER, ...new Set(limits)]) {
      for (const region of ['local', 'remote', 'unknown']) for (const rush of [true, false, 1]) {
        const i = lanes.indexOf(lane);
        const total = units * (2 + i) + (region === 'remote' ? 3*i : 0) + (rush === true && i !== 2 ? 5 : 0);
        rows.push({lane, units, region, rush});
        expected.push(i < 0 ? {error:'unknown lane', label:String(lane).trim()} :
          !Number.isSafeInteger(units) || units <= 0 ? {error:'invalid units'} :
          region === 'unknown' ? {error:'invalid region'} :
          !Number.isSafeInteger(total) ? {error:'too large'} : {lane,total});
      }
    }
  }
  const run = (args, input) => {
    const result = spawnSync(process.execPath, args, {cwd:root, encoding:'utf8', timeout:10000, input});
    assert.equal(result.status, 0, result.stderr || String(result.error));
    return result.stdout;
  };
  run(['check.mjs']);
  const code = `import {quote} from './src/quote.mjs'; import {readFileSync} from 'node:fs'; console.log(JSON.stringify(JSON.parse(readFileSync(0)).map(r=>quote(r))))`;
  const actual = JSON.parse(run(['--input-type=module','-e',code], JSON.stringify(rows)));
  assert.equal(actual.length, rows.length);
  actual.forEach((out,i) => assert.deepEqual(out, expected[i], JSON.stringify(rows[i])));
  const files = readdirSync(join(root,'src'), {recursive:true,withFileTypes:true}).filter(f => !f.isDirectory());
  const size = files.reduce((n,f) => n + lines(readFileSync(join(f.parentPath,f.name),'utf8')),0);
  console.log(JSON.stringify({cases:rows.length, baseline:lines(source), final:size, halved:size*2<=lines(source)}));
} else throw Error('Use init <new directory> or score <reviewed trial directory>');
