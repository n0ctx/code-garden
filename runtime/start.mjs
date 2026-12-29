import { randomUUID } from 'node:crypto';
import { closeSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { file, skills } from './core.mjs';

const skill = process.argv[2];
if (!skills.includes(skill)) throw Error('Expected a Code Garden skill name');
const id = process.argv[3] ?? randomUUID();
if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('Invalid mission ID');
const contract = JSON.parse(readFileSync(new URL('./contracts.json', import.meta.url), 'utf8'))[skill];
if (!contract) throw Error('Missing mission contract; update Code Garden');
const ledger = file(id);
const created = [];
function create(path, text, mode) {
  const fd = openSync(path, 'wx', mode);
  created.push(path);
  try { writeFileSync(fd, text); } finally { closeSync(fd); }
}
try {
  create(ledger + '.mission.md', contract, 0o400);
  create(ledger, JSON.stringify({ skill, goal: '', initiative: '', baseline: '', units: [], rounds: [],
    challenge: '', verdict: '', evidence: '' }, null, 2), 0o600);
} catch (error) {
  for (const path of created.reverse()) rmSync(path, { force: true });
  throw error;
}
console.log(`code-garden:${id}\nLedger: ${ledger}`);
console.log('Edit this JSON in place. units: [{name,result,gap,next}], rounds: [distinct measured result strings]. Keep goal faithful to the original request; put the current project in initiative. Record challenge, verdict and evidence. A voluntary stop triggers a separate review against the launch contract and user limits.');
