#!/usr/bin/env node
// Specialists ship as standalone files. Refresh only marked text, never a local mission.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const modes = {
  restructure: ['simplify', 'architect'],
  coverage: ['bug-hunt', 'secure', 'harden', 'compatibility', 'verify', 'constrain'],
  experiment: ['performance', 'agentify'],
  journey: ['polish', 'devex'],
  delivery: ['engineer', 'evolve', 'garden'],
};
const cold = new Set(['agentify', 'polish', 'devex', 'verify']);
const expected = Object.values(modes).flat().sort();
const dirs = readdirSync('skills', { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
if (!same(dirs, expected)) throw Error(`Expected ${expected}; found ${dirs}`);
const readme = read('README.md');
const errors = [];
const updates = new Map();
const block = /<!-- shared:([\w-]+) -->\n[\s\S]*?<!-- \/shared -->/g;
for (const [mode, names] of Object.entries(modes)) {
  for (const name of names) {
    const file = `skills/${name}/SKILL.md`;
    const text = read(file);
    const fail = message => errors.push(`${file}: ${message}`);
    const [, id, description] = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(text) ?? [];
    if (id !== name || !description?.trim()) fail(`expected name: ${name} and a one-line description`);
    else if (!/^"[^"\\]+"$/.test(description) || !description.slice(1,-1).trim()) {
      fail('expected a nonempty double-quoted description without escapes');
    }
    if (!readme.includes(`\n| ${name} |`)) fail('missing README table row');
    const blocks = [...text.matchAll(block)];
    const keys = ['scope', ...(cold.has(name) ? ['cold'] : []), 'gardening', mode];
    if (!same(blocks.map(m => m[1]), keys) ||
        text.split('<!-- shared:').length !== keys.length + 1 || text.split('<!-- /shared -->').length !== keys.length + 1) {
      fail(`expected shared blocks: ${keys.join(', ')}`);
      continue;
    }
    const heading = text.slice(0, blocks[0].index).replace(/^---\n[\s\S]*?\n---\n/, '');
    if (!/^\n# [^\n]+\n\n$/.test(heading)) fail('expected scope immediately after title');
    const local = text.slice(blocks[0].index + blocks[0][0].length, blocks[1].index).trim();
    if (!/^## Method\n\n\S/.test(local)) fail('missing local mission guidance');
    if (name === 'garden' && (!local.includes('## The siblings') ||
        expected.some(s => s !== 'garden' && !local.includes(`\n| ${s} |`)))) fail('incomplete sibling table');
    const mission = text.slice(blocks.at(-1).index + blocks.at(-1)[0].length).trim();
    if (!/^### Evidence for an open mission\n\n\S/.test(mission)) fail('missing mission-specific evidence');
    const renewed = text.replace(block, (_, key) => {
      const body = read(`shared/${key}.md`).trim();
      if (!body || body.includes('<!-- shared:') || body.includes('<!-- /shared -->')) fail(`invalid shared/${key}.md`);
      return `<!-- shared:${key} -->\n${body}\n<!-- /shared -->`;
    });
    if (renewed !== text) updates.set(file, renewed);
  }
}
if (!process.argv.includes('--write')) {
  for (const file of updates.keys()) errors.push(`${file}: stale shared text; run node scripts/validate.mjs --write`);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
for (const [file, text] of updates) writeFileSync(file, text);
console.log(`✓ ${dirs.length} skills valid, ${Object.keys(modes).length} modes, ${updates.size} refreshed`);
