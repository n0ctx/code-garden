import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { file, skills } from './core.mjs';

const skill = process.argv[2];
if (!skills.includes(skill)) throw Error('Expected a Code Garden skill name');
const id = process.argv[3] ?? randomUUID();
if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('Invalid mission ID');
const ledger = file(id);
writeFileSync(ledger, JSON.stringify({ skill, goal: '', initiative: '', baseline: '', units: [], rounds: [],
  challenge: '', verdict: '', evidence: '', exploration: null }, null, 2), { flag: 'wx', mode: 0o600 });
console.log(`code-garden:${id}\nLedger: ${ledger}`);
console.log('One unit per material case: {name,status,proof,result,gap,limitations,next} (strings, stable unique name). untested/failed stay open. verified/na require proof and empty gap; blocked/exhausted require proof and a gap. Terminal rows have empty next. Keep measured rounds, goal, baseline, challenge and evidence. Leave verdict empty until the hook requests a fresh exploration; rank at least 3 distinct in-scope directions and test at least the top 2 before closing. Brakes record Partial in the adjacent .stop.json.');
