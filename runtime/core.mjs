import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

// Keep checkpoint instructions independent of agent-written ledger text.
const focus = {
  agentify: 'Improve first-try success for a weak agent on unfamiliar tasks with fewer calls and guesses.',
  architect: 'Find a recurring change that needs coordination. Give each fact one owner and replay the change across callers.',
  'bug-hunt': 'Reproduce an undiscovered failure and rule out its defect class across reachable paths.',
  compatibility: 'Check an uncovered supported target, version or data format through its real entry point.',
  constrain: 'Enforce a rule that prevents a recurring mistake while allowing legitimate near misses.',
  devex: 'Shorten a fresh contributor’s path to a verified change or the routine feedback loop.',
  engineer: 'Finish confirmed unfinished work at its real entry point, including affected callers.',
  evolve: 'Prove a missing capability addresses an observed user need and measure the improvement.',
  garden: 'Reassess what most limits the repository, delegate the best outcome to the right skill and verify it.',
  harden: 'Test recovery from failure, interruption or overload and reconcile durable effects after restart.',
  performance: 'Measure the end-to-end bottleneck and test progress toward the original speed or resource target.',
  polish: 'Observe where users hesitate or fail in a real journey and retest without coaching.',
  secure: 'Check an in-scope protection at a trust boundary with authorized and unauthorized controls.',
  simplify: 'Measure net reduction across implementation and callers while preserving behavior.',
  verify: 'Show that a real check detects a missed defect for the right reason and passes after restoration.',
};
export const skills = Object.keys(focus);
const root = join(homedir(), '.code-garden');
const dir = join(root, 'missions');
export function file(id) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return join(dir, `${id}.json`);
}
const hash = x => createHash('sha256').update(x).digest('hex');
const filled = s => typeof s === 'string' && !!s.trim();
const prefix = 'Code Garden checkpoint: ';
function read(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}
function save(path, data) {
  const tmp = `${path}.${randomUUID()}`;
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  renameSync(tmp, path);
}
// A unit is one material case, not an entire project. Compare stable names
// across checkpoints. Never put names, reasons or evidence into hook prompts.
const terminal = new Set(['verified', 'blocked', 'exhausted', 'na']);
function assess(m, state) {
  const units = Array.isArray(m?.units) ? m.units : [];
  const names = new Set(), progress = [], statuses = new Set();
  let open = 0, invalid = 0;
  for (const u of units) {
    if (!filled(u?.name)) { invalid++; continue; }
    const name = hash(u.name.trim());
    if (names.has(name)) { invalid++; continue; }
    names.add(name);
    const { status, gap, next } = u;
    if (status === 'untested') { open++; continue; }
    if (status === 'failed') open++;
    else if (!terminal.has(status)) { invalid++; continue; }
    const needsGap = status !== 'verified' && status !== 'na';
    if (!filled(u.proof) || !filled(u.result) || typeof gap !== 'string' || typeof next !== 'string' ||
        (u.limitations !== undefined && typeof u.limitations !== 'string') ||
        needsGap !== filled(gap)) {
      invalid++;
      continue;
    }
    statuses.add(status);
    progress.push(name + ':' + status);
    if (terminal.has(status) && filled(next)) invalid++;
  }
  const inventory = new Set(state.inventory ?? []);
  const missing = [...inventory].filter(key => !names.has(key)).length;
  for (const key of names) inventory.add(key);
  state.inventory = [...inventory];
  const expected = statuses.has('exhausted') ? 'Exhausted' : statuses.has('blocked') ? 'Blocked' : 'Achieved';
  const complete = m?.skill === state.skill && Array.isArray(m.rounds) && m.rounds.some(filled) &&
    [m.goal, m.baseline, m.challenge, m.evidence].every(filled) &&
    !missing && !invalid && !open && [...statuses].some(status => status !== 'na');
  return { progress, open, invalid, missing, expected: complete ? expected : null };
}

// Bind a same-session exploration to one proposal. Reformatting JSON is not new work.
function proposalKey(m) {
  const { exploration, verdict, ...proposal } = m;
  return hash(JSON.stringify(proposal, (_, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value));
}

const minDirections = 3;
const minChecks = 2;
const key = s => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');

// Keep only fingerprints, never ledger prose. An interrupted discovery can
// report just the directions already investigated before it found work.
function retireDiscovery(state, check) {
  if (!state.ticket || check?.ticket !== state.ticket || !Array.isArray(check.directions)) return;
  const used = new Set(state.retired ?? []);
  for (const row of check.directions) {
    if (filled(row?.proof)) used.add(hash(key(row.proof)));
    if (filled(row?.area) && filled(row.angle)) used.add(hash(JSON.stringify([key(row.area), key(row.angle)])));
  }
  state.retired = [...used];
}

function cleared(check, ticket, retired) {
  if (check?.ticket !== ticket || !filled(check.lastArea) || !filled(check.lastAngle) ||
      !Array.isArray(check.directions) || check.directions.length < minDirections) return false;
  const areas = new Set([key(check.lastArea)]);
  const angles = new Set([key(check.lastAngle)]);
  const used = new Set(retired);
  const proofs = new Set();
  for (const [rank, row] of check.directions.entries()) {
    if (!filled(row?.area) || !filled(row.angle)) return false;
    const area = key(row.area), angle = key(row.angle);
    if (areas.has(area) || angles.has(angle) || used.has(hash(JSON.stringify([area, angle])))) return false;
    areas.add(area);
    angles.add(angle);
    if (filled(row.skip)) {
      if (rank < minChecks || filled(row.proof) || filled(row.result)) return false;
      continue;
    }
    if (!filled(row.proof) || !filled(row.result) || proofs.has(key(row.proof)) || used.has(hash(key(row.proof)))) return false;
    proofs.add(key(row.proof));
  }
  return true;
}

function explorePrompt(ticket, expected) {
  return `Explore ${ticket}. Same agent, no reviewer. Exclude the last initiative, its paths, tests and perspective. Rank at least ${minDirections} distinct in-topic directions by current impact and risk. Each needs a different area AND angle. Run fresh independent checks on at least the top ${minChecks}, plus any other material lead. One scenario, input variants or reuse of earlier rounds' directions or proof cannot close. Record exploration as {ticket:"${ticket}",lastArea,lastAngle,directions:[...]} with ranked rows {area,angle,proof,result} for distinct checks and observations. If you find worthwhile work, keep the rows tested so far, clear verdict, add the work to units, do and verify it now, update rounds and leave verdict empty for a fresh round. Otherwise change ONLY exploration and verdict (to ${expected}). For lower-ranked immaterial leads only, use {area,angle,skip} explaining why. Use nonempty strings. If scope cannot support this breadth, report the exact shortfall; never fabricate evidence or expand scope.`;
}

export function launch(command) {
  if (typeof command !== 'string') return;
  const match = /^node[ \t]+("[^"\r\n]+"|'[^'\r\n]+'|[^\s"']+)[ \t]+([a-z-]+)(?:[ \t]+([0-9a-f-]{36}))?$/.exec(command.trim());
  if (!match || !skills.includes(match[2])) return;
  const script = match[1].replace(/^["']|["']$/g, '').replaceAll('\\', '/');
  if (script !== join(root, 'start.mjs').replaceAll('\\', '/') &&
      !/^(?:~|\$HOME|\$\{HOME\}|%USERPROFILE%|\$env:USERPROFILE)\/\.code-garden\/start\.mjs$/i.test(script)) return;
  return { skill: match[2], id: match[3] };
}

// Only an explicit start command and its fresh receipt may bind a ledger. Never
// infer intent from a mention of a skill in user text, tool output or a diff.
export function handle(host, session, kind, data = {}) {
  if (!filled(session)) return;
  const path = join(root, hash(`${host}:${session}`) + '.state');
  const scope = hash(String(data.scope ?? ''));
  if (kind === 'tool') {
    const run = launch(data.command);
    if (!run) return;
    const id = /code-garden:([a-f0-9-]{36})\b/.exec(JSON.stringify(data.output))?.[1] ??
      (host === 'antigravity' ? run.id : undefined);
    if (!id || (run.id && run.id !== id) || read(file(id))?.skill !== run.skill ||
        read(file(id).replace(/\.json$/, '.stop.json'))) return;
    if (read(path)?.id === id) return true;
    save(path, { id, skill: run.skill, scope, attempts: 0, seen: [], stalled: 0, time: Date.now() });
    return true;
  }
  const state = read(path);
  if (!state) return;
  if (kind === 'input' && state.reason && data.text === state.reason) return; // injected checkpoint
  const end = () => { rmSync(path, { force: true }); };
  if (!/^[a-f0-9-]{36}$/.test(state.id) || !skills.includes(state.skill)) return end();
  const ledger = file(state.id);
  // A brake releases the host, not the claim. Preserve the evidence and
  // distinguish interruption from a validated verdict, even after a restart.
  const finish = (verdict, reason) => {
    try {
      save(ledger.replace(/\.json$/, '.stop.json'), { verdict, reason, attempts: state.attempts, time: Date.now() });
    } finally { end(); }
  };
  if (kind !== 'stop') return finish('Partial', kind === 'input' ? 'new-input' : 'cancelled');
  if (state.scope !== scope) return finish('Partial', 'scope-changed');
  const m = read(ledger);
  const { progress, open, invalid, missing, expected } = assess(m, state);
  const ready = expected && (m.verdict === '' || m.verdict === expected);
  const proposal = ready ? proposalKey(m) : undefined;
  if (state.proposal !== proposal) retireDiscovery(state, m?.exploration);
  if (ready) {
    if (state.proposal !== proposal || !state.ticket) {
      state.proposal = proposal;
      state.ticket = randomUUID();
    } else {
      if (m.verdict === expected && cleared(m.exploration, state.ticket, state.retired)) {
        return finish(expected, 'validated');
      }
    }
  } else {
    delete state.proposal;
    delete state.ticket;
  }
  if (Date.now() - state.time > 86400000) return finish('Partial', 'expired');
  if (state.attempts >= 12) return finish('Partial', 'budget');
  const seen = new Set(state.seen);
  // Reaching a complete proposal earns one discovery turn, not unlimited prose retries.
  const advanced = progress.some(key => !seen.has(key));
  if (advanced) state.discoveryGranted = false;
  const grant = ready && !state.discoveryGranted;
  if (grant) state.discoveryGranted = true;
  if (advanced || grant) {
    state.time = Date.now();
    state.stalled = 0;
    state.resumeGranted = false;
  } else if (state.reconciling && !state.resumeGranted && m?.skill === state.skill &&
      m.verdict === '' && Array.isArray(m.units) && m.units.some(u => filled(u?.next))) {
    state.stalled = 0;
    state.resumeGranted = true;
  } else if (state.attempts) state.stalled++;
  const snapshot = hash(JSON.stringify(progress.sort()));
  if (state.stalled >= 2) {
    const loop = snapshot === state.previous && snapshot !== state.latest;
    return finish('Partial', loop ? 'cycle' : 'stalled');
  }
  state.previous = state.latest;
  state.latest = snapshot;
  state.seen = [...new Set([...seen, ...progress])];
  state.attempts++;
  const context = `${prefix}${state.skill}. Respect user stops and limits. Reopen ${ledger}. Use the original scope and this skill’s success test.`;
  state.reconciling = !ready && filled(m?.verdict) && !open;
  const issue = expected ? `Supported verdict: ${expected}.` :
    `Open (untested/failed): ${open}; missing prior names: ${missing}; incomplete or contradictory rows: ${invalid}. Keep stable names. Each unit needs status, proof, result, gap and next.`;
  const action = state.reconciling
    ? 'Reconcile the verdict against the original request. Check goal, baseline, rounds, challenge, evidence and all units. A self-chosen test batch is not a user stop or a mission limit. Keep only non-blocking caveats in limitations. If work remains, clear the verdict, record next and resume.'
    : `${focus[state.skill]} Continue the best feasible work even if another case is blocked. Clear premature verdicts. Recheck scope before stopping.`;
  state.reason = ready ? `${context} ${explorePrompt(state.ticket, expected)}` : `${context} ${issue} ${action}`;
  save(path, state);
  return state.reason;
}
