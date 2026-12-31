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
function closed(m, units) {
  if (!Array.isArray(m.rounds) || !m.rounds.some(filled)) return false;
  if (![m.goal, m.baseline, m.challenge, m.evidence].every(filled) || !units.length) return false;
  if (!units.every(u => filled(u?.name) && filled(u.result) && typeof u.gap === 'string' &&
      (u.limitations === undefined || typeof u.limitations === 'string') &&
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
    state.resumeGranted = false;
  } else if (state.reconciling && !state.resumeGranted && m?.skill === state.skill &&
      m.verdict === '' && units.some(u => filled(u?.next))) {
    // Correcting a claim is not a measured result. Allow one handoff back to work.
    state.stalled = 0;
    state.resumeGranted = true;
  } else if (state.attempts) state.stalled++;
  if (state.stalled >= 2 || state.attempts >= 12) return end();
  state.seen = [...new Set([...state.seen, ...results])];
  state.attempts++;
  // Never copy ledger prose into the continuation.
  const context = `${prefix}${state.skill}. Respect user stops and limits. Reopen ${ledger}. Use the original scope and this skill’s success test.`;
  state.reconciling = filled(m?.verdict);
  const action = state.reconciling
    ? 'Reconcile the verdict with the ledger using existing evidence only. Do not start new work. Check the skill, goal, baseline, measured rounds, unit names and results, challenge, evidence and verdict. Use strings for gap, limitations and next. Move only non-blocking caveats to limitations and explain why. Achieved requires no gap; Blocked or Exhausted requires a genuine gap. All require empty next. Never erase unfinished work: if a feasible in-scope step remains, clear the verdict, record next and yield for continuation.'
    : `${focus[state.skill]} Compare remaining opportunities across the original mission. If material work remains, take the best safe in-scope step, verify, update the ledger and repeat. Otherwise record challenge, evidence and verdict and leave next empty. Keep non-blocking caveats in limitations, not gap.`;
  state.reason = `${context} ${action}`;
  save(path, state);
  return state.reason;
}
