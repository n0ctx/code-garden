import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { file, skills } from './core.mjs';

const skill = process.argv[2];
if (!skills.includes(skill)) throw Error('Expected a Code Garden skill name');
const id = process.argv[3] ?? randomUUID();
if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('Invalid mission ID');
const ledger = file(id);
writeFileSync(ledger, JSON.stringify({ skill, goal: '', initiative: '', baseline: '', units: [], rounds: [],
  challenge: '', verdict: '', evidence: '' }, null, 2), { flag: 'wx', mode: 0o600 });
console.log(`code-garden:${id}\nLedger: ${ledger}`);
console.log('Edit this JSON in place. units: [{name,result,gap,limitations,next}] (strings; gap = unmet success criterion, limitations = residual caveats that do not prevent success, next = feasible in-scope step; use empty strings when none), rounds: [distinct measured result strings]. Keep the original goal separate from the current initiative. Before stopping, fill in challenge, verdict and evidence.');
