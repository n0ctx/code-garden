import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const skills = 'agentify architect bug-hunt compatibility constrain devex engineer evolve garden harden performance polish secure simplify verify'.split(' ');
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
function closed(m, units) {
  if (!Array.isArray(m.rounds) || !m.rounds.some(filled)) return false;
  if (![m.goal, m.baseline, m.challenge, m.evidence].every(filled) || !units.length) return false;
  if (!units.every(u => filled(u?.name) && filled(u.result) && typeof u.gap === 'string' &&
      typeof u.next === 'string' && !filled(u.next))) return false;
  if (m.verdict === 'Achieved') return units.every(u => !filled(u.gap));
  return ['Blocked', 'Exhausted'].includes(m.verdict) && units.some(u => filled(u.gap));
}

export function launch(command) {
  const match = /^node\s+"?(?:\$HOME|%USERPROFILE%)[/\\]\.code-garden[/\\]start\.mjs"?\s+([a-z-]+)(?: ([0-9a-f-]{36}))?$/.exec(command?.trim?.() ?? '');
  if (match && skills.includes(match[1])) return { skill: match[1], id: match[2] };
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
    if (!id || read(file(id))?.skill !== run.skill) return;
    if (read(path)?.id === id) return;
    save(path, { id, skill: run.skill, scope, attempts: 0, seen: [], stalled: 0, time: Date.now() });
    return;
  }
  const state = read(path);
  if (!state) return;
  if (kind === 'input' && data.text === state.reason) return; // injected DSH/OpenCode prompt
  const end = () => { rmSync(path, { force: true }); };
  if (kind !== 'stop' || state.scope !== scope || Date.now() - state.time > 86400000 ||
      !/^[a-f0-9-]{36}$/.test(state.id) || !skills.includes(state.skill)) return end();
  const ledger = file(state.id);
  const m = read(ledger);
  const units = Array.isArray(m?.units) ? m.units : [];
  if (m?.skill === state.skill && closed(m, units)) return end();
  const results = Array.isArray(m?.rounds) ? m.rounds.filter(filled).map(s => hash(s.trim())) : [];
  if (results.some(x => !state.seen.includes(x))) {
    state.time = Date.now();
    state.stalled = 0;
  } else if (state.attempts) state.stalled++;
  if (state.stalled >= 2 || state.attempts >= 12) return end();
  state.seen = [...new Set([...state.seen, ...results])];
  state.attempts++;
  // Never copy ledger prose into the continuation.
  state.reason = `${prefix}${state.skill}. Find the next high-impact opportunity across the original scope. Look beyond the last change for recurring friction, costly failures or unmet needs. Reopen ${ledger} and compare likely benefits against time, complexity and risk. If a safe, high-value opportunity remains, act on the best one now, verify, update the ledger and repeat. Otherwise stop. Don't invent work, chase marginal gains or repeat checks without new evidence. Leave next empty, record challenge, evidence and verdict (Achieved, Exhausted or Blocked), and finish. Respect user stops and limits.`;
  save(path, state);
  return state.reason;
}
