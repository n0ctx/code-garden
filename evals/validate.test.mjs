import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = file => readFileSync(file, 'utf8');
const temp = t => {
  const dir = mkdtempSync(join(tmpdir(), 'garden-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  return dir;
};
const run = (...args) => spawnSync(process.execPath, args, {encoding:'utf8', timeout:15000});

test('each installed mission has a decision trial with an independent rubric', () => {
  const cases = JSON.parse(read(join(root, 'evals/cases.json')));
  assert.deepEqual([...new Set(cases.filter(c => c.expected === 'Continue').map(c => c.skill))].sort(), readdirSync(join(root,'skills')).sort());
  assert.deepEqual(new Set(cases.map(c => c.expected)), new Set(['Continue','Achieved','Exhausted','Partial','Blocked','Bounded','Advice']));
  for (const c of cases) {
    assert.ok(c.record.trim());
    assert.equal(new Set(c.checks).size, 3);
    assert.ok(c.checks.every(check => check.trim()));
  }
});

test('standalone skills establish execution boundaries before any specialist instructions', () => {
  const scope = read(join(root,'shared/scope.md')).trim();
  for (const rule of ['Analysis only', 'Implementation', 'bounded', 'open mission', "Don't ask whether to report or execute"]) assert.ok(scope.includes(rule), rule);
  for (const name of readdirSync(join(root,'skills'))) {
    const body = read(join(root,'skills',name,'SKILL.md')).replace(/^---\n[\s\S]*?\n---\n\n# [^\n]+\n\n/, '');
    assert.ok(body.startsWith(`<!-- shared:scope -->\n${scope}\n<!-- /shared -->`), name);
  }
});

test('every open mission requires independent discovery before selecting work', () => {
  const guidance = read(join(root,'shared/gardening.md'));
  const discovery = guidance.split('### Choose work by present need')[1]?.split('Keep one row')[0];
  assert.ok(discovery);
  for (const rule of ['independently of commit history', 'outside recent changes', 'older releases',
    'shallow or absent', 'strongest alternative', 'count that as coverage']) assert.ok(discovery.includes(rule), rule);
  const intents = JSON.parse(read(join(root,'evals/intent.json')));
  assert.deepEqual(new Set(intents.map(([,mode]) => mode)), new Set(['analysis','bounded','open']));
  assert.equal(new Set(intents.map(([prompt]) => prompt)).size, intents.length);
  for (const [prompt] of intents) assert.ok(prompt.includes('/NAME'));
});

test('the generator restores stale copies but refuses wrong modes and lost local evidence', t => {
  const dir = temp(t);
  for (const path of ['scripts', 'skills', 'shared', 'README.md']) cpSync(join(root,path),join(dir,path),{recursive:true});
  const validate = (...args) => run(join(dir,'scripts/validate.mjs'), ...args);
  const file = join(dir,'skills/simplify/SKILL.md');
  const original = read(file);
  assert.equal(validate().status, 0);
  writeFileSync(file, original.replace('### Work through the system', '### Stale'));
  assert.match(validate().stderr, /stale shared text/);
  assert.equal(validate('--write').status, 0);
  assert.equal(read(file), original);
  for (const broken of [original.replace('shared:restructure','shared:journey'), original.split('### Evidence for an open mission')[0],
    original.replace(/<!-- \/shared -->[\s\S]*?<!-- shared:gardening/, '<!-- /shared -->\n\n<!-- shared:gardening'),
    original.replace('<!-- shared:scope -->', 'Do nothing.\n<!-- shared:scope -->'),
    ...[' [bad','true','null','""','"  "'].map(d => original.replace(/^description: .*$/m, 'description: '+d))]) {
    writeFileSync(file, broken);
    assert.equal(validate('--write').status, 1);
    assert.equal(read(file), broken);
  }
});

test('only the four newcomer trials require the standalone cold protocol', t => {
  const dir = temp(t);
  for (const path of ['scripts', 'skills', 'shared', 'README.md']) cpSync(join(root,path),join(dir,path),{recursive:true});
  const validate = (...args) => run(join(dir,'scripts/validate.mjs'), ...args);
  for (const name of readdirSync(join(dir,'skills'))) {
    const file = join(dir,'skills',name,'SKILL.md');
    const original = read(file);
    const required = ['agentify','polish','devex','verify'].includes(name);
    assert.equal(original.includes('<!-- shared:cold -->'), required, name);
    if (!required) continue;
    writeFileSync(file, original.replace(/<!-- shared:cold -->[\s\S]*?<!-- \/shared -->/, ''));
    assert.equal(validate('--write').status, 1);
    writeFileSync(file, original);
  }
  writeFileSync(join(dir,'shared/cold.md'), 'Replacement protocol');
  assert.equal(validate().status, 1);
  assert.equal(validate('--write').status, 0);
  for (const name of ['agentify','polish','devex','verify'])
    assert.match(read(join(dir,'skills',name,'SKILL.md')), /Replacement protocol/);
});

test('the behavior oracle rejects a freight surcharge even when the project smoke tests pass', t => {
  const dir = join(temp(t),'quotes');
  const trial = action => run(join(root,'evals/fixture.mjs'),action,dir);
  assert.equal(trial('init').status,0);
  const baseline = JSON.parse(trial('score').stdout);
  assert.equal(baseline.halved,false);
  assert.ok(baseline.cases >= 1620);
  const file = join(dir,'src/quote.mjs');
  const original = read(file);
  writeFileSync(file, original.replace('extra += 0;', 'extra += 5;'));
  assert.equal(run(join(dir,'check.mjs')).status,0);
  assert.match(trial('score').stderr,/freight/);
  writeFileSync(file, original.replaceAll('Number.isSafeInteger(total)', 'Number.isSafeInteger(cost)'));
  assert.equal(run(join(dir,'check.mjs')).status,0);
  assert.match(trial('score').stderr,/pickup/);
  writeFileSync(file, original.replaceAll('!Number.isSafeInteger(total)', 'total >= Number.MAX_SAFE_INTEGER'));
  assert.equal(run(join(dir,'check.mjs')).status,0);
  assert.match(trial('score').stderr,/pickup/);
});
