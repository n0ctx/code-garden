#!/usr/bin/env node
// Checks every skills/<name>/SKILL.md: frontmatter name and description, one copy
// of shared/gardening.md, and a row in README.md. The copy lets each skill work
// when installed alone. --write renews the copies.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const shared = `<!-- shared:gardening -->\n${read('shared/gardening.md').trim()}\n<!-- /shared -->`;
const block = /<!-- shared:gardening -->\n[\s\S]*?<!-- \/shared -->/g;
const readme = read('README.md');
const names = readdirSync('skills', { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
let failed = false;

for (const name of names) {
  const file = `skills/${name}/SKILL.md`;
  const fail = (message) => {
    failed = true;
    console.error(`✗ ${file}: ${message}`);
  };
  if (!existsSync(file)) {
    fail('missing');
    continue;
  }
  const text = read(file);
  const [, id, description] = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(text) ?? [];
  if (id !== name) fail(`must start with frontmatter "name: ${name}" and a one-line description`);
  // Lenient readers show such a value; strict YAML parsers reject it or cut it short.
  else if (!/^"[^"\\]*"$/.test(description) && /: |:$| #|^[-?:,[\]{}#&*!|>'"%@`]/.test(description)) {
    fail('description is not a plain YAML value; wrap it in double quotes');
  }
  // garden hands work to the others instead of building, so it has rules of its own.
  if (name === 'garden') { if (text.includes('<!-- shared:')) fail('must not carry the shared section, which makes it build by itself'); }
  else if (text.match(block)?.length !== 1) fail('must contain one <!-- shared:gardening --> ... <!-- /shared --> block');
  else if (!text.includes(shared)) {
    if (process.argv.includes('--write')) writeFileSync(file, text.replace(block, () => shared));
    else fail('shared text differs; edit shared/gardening.md, then run: node scripts/validate.mjs --write');
  }
  if (!readme.includes(`\n| ${name} |`)) fail('has no row in the README.md table');
}

if (failed) process.exit(1);
console.log(`✓ ${names.length} skills valid`);
