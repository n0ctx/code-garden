import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const names = ['claude', 'codex', 'pi', 'antigravity', 'deepseek', 'opencode'];

const criteria = {
  agentify: /first.try/i, architect: /owner/i, 'bug-hunt': /defect class/i,
  compatibility: /supported target/i, constrain: /enforce/i, devex: /contributor/i,
  engineer: /unfinished/i, evolve: /capability/i, garden: /delegate/i,
  harden: /recovery/i, performance: /bottleneck/i, polish: /journey/i,
  secure: /protection/i, simplify: /net reduction/i, verify: /detect/i,
};

function explore(m, stop) {
  const prompt = stop()?.reason;
  assert.match(prompt, /at least 3 distinct/i);
  const ticket = prompt.match(/Explore ([0-9a-f-]{36})/)[1];
  m.exploration = { ticket, lastArea: 'import', lastAngle: 'latency', directions: [
    { area: 'export', angle: 'recovery', proof: 'replay 2/2', result: 'no lost rows' },
    { area: 'search', angle: 'isolation', proof: 'cross-account query', result: 'no disclosure' },
    { area: 'settings', angle: 'migration', skip: 'no historical format per release manifests' },
  ] };
  return ticket;
}

for (const [skill, criterion] of Object.entries(criteria)) test(`${skill}: continue in scope, reconcile claims, accept residual limits`, t => {
  const { cli, hook, run, path, put } = sandbox(t);
  cli('install', 'claude');
  const send = (hook_event_name, extra) => hook('claude', { session_id: 's', hook_event_name, ...extra });
  const output = run([path('.code-garden/start.mjs'), skill]);
  const ledger = `.code-garden/missions/${output.split('\n')[0].split(':')[1]}.json`;
  send('PostToolUse', { tool_input: { command: command.replace(/garden$/, skill) }, tool_response: { stdout: output } });
  const unit = { name: 'policy', status: 'verified', proof: 'control', result: 'tested', gap: 'untrusted text', next: '' };
  const m = { skill, goal: 'target', baseline: 'before', challenge: 'counterexample', evidence: 'replay',
    units: [unit], verdict: '', rounds: ['one'] };
  function stop() { put(ledger, m); return send('Stop'); }
  const prompt = stop().reason;
  assert.match(prompt, criterion);
  assert.doesNotMatch(prompt, /untrusted text|costly failures/);
  m.verdict = 'Achieved';
  const correction = stop().reason;
  assert.match(correction, /reconcile/i);
  assert.match(correction, /limitations/);
  assert.doesNotMatch(correction, /untrusted text|keep exploring/i);
  m.rounds.push('two');
  unit.limitations = unit.gap;
  unit.gap = '';
  unit.next = 'test the remaining case';
  assert.match(stop().reason, /reconcile/i);
  unit.next = '';
  m.rounds.push('three');
  explore(m, stop);
  assert.equal(stop(), null);
});
const command = 'node "$HOME/.code-garden/start.mjs" garden';
test('a corrected verdict can resume real work once without inventing measured results', t => {
  const { cli, hook, start, put } = sandbox(t);
  cli('install', 'claude');
  const send = (hook_event_name, extra) => hook('claude', { session_id: 's', hook_event_name, ...extra });
  const stdout = start();
  send('PostToolUse', { tool_input: { command }, tool_response: { stdout } });
  const unit = { name: 'workflow', result: 'partial', gap: 'missing proof', next: '' };
  const m = { skill: 'garden', units: [unit], rounds: ['one'], verdict: '' };
  function stop() {
    put(`.code-garden/missions/${stdout.split('\n')[0].split(':')[1]}.json`, m);
    return send('Stop');
  }
  assert.match(stop().reason, /delegate/);
  m.verdict = 'Achieved';
  assert.match(stop().reason, /Reconcile/);
  m.verdict = '';
  unit.next = 'replay missing case';
  assert.match(stop()?.reason ?? '', /delegate/);
  m.verdict = 'Achieved';
  assert.match(stop().reason, /Reconcile/);
  m.verdict = '';
  assert.equal(stop(), null, 'alternating verdicts cannot bypass the brake');
});

function sandbox(t) {
  const home = mkdtempSync(join(tmpdir(), 'garden sandbox '));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const env = { HOME: home, USERPROFILE: home, DSH_CLAUDE_BRIDGE: resolve('evals/runtime.test.mjs'), PATH: process.env.PATH, SystemRoot: process.env.SystemRoot };
  const path = p => join(home, p);
  const put = (p, obj) => { mkdirSync(dirname(path(p)), { recursive: true }); writeFileSync(path(p), JSON.stringify(obj)); };
  const get = p => JSON.parse(readFileSync(path(p), 'utf8'));
  function run(args, input, status = 0) {
    const r = spawnSync(process.execPath, args, { env, input: JSON.stringify(input), encoding: 'utf8' });
    assert.equal(r.status, status, r.stderr || r.stdout);
    return r.stdout;
  }
  const cli = (...args) => run([resolve('cli.mjs'), ...args]);
  const hook = (name, event) => JSON.parse(run([path('.code-garden/hook.mjs'), name], event) || 'null');
  const start = id => run([path('.code-garden/start.mjs'), 'garden', ...(id ? [id] : [])]);
  return { home, path, get, put, run, cli, hook, start };
}

function mission(t) {
  const { cli, hook, start, get, put, path } = sandbox(t);
  cli('install', 'claude');
  const send = (hook_event_name, extra) => hook('claude', { session_id: 's', hook_event_name, ...extra });
  const stdout = start();
  const ledger = `.code-garden/missions/${stdout.split('\n')[0].split(':')[1]}.json`;
  send('PostToolUse', { tool_input: { command }, tool_response: { stdout } });
  const m = { ...get(ledger), goal: 'all workflows', baseline: 'two defects', verdict: 'Blocked',
    challenge: 'can local work continue?', evidence: 'fixture', rounds: ['one'],
    units: [{ name: 'remote', status: 'blocked', result: 'denied', gap: 'needs access', proof: '403', next: '' }] };
  return { m, stop() { put(ledger, m); return send('Stop'); },
    outcome: () => get(ledger.replace('.json', '.stop.json')),
    expire() {
      const state = '.code-garden/' + readdirSync(path('.code-garden')).find(p => p.endsWith('.state'));
      put(state, { ...get(state), time: Date.now() - 86400001 });
    } };
}

function freshDiscovery(ticket) {
  return { ticket, lastArea: 'export', lastAngle: 'recovery', directions: [
    { area: 'backup', angle: 'integrity', proof: 'restore and compare', result: 'identical' },
    { area: 'index', angle: 'concurrency', proof: 'two writers', result: 'both changes visible' },
    { area: 'share', angle: 'expiry', skip: 'no shared links supported' },
  ] };
}

for (const field of ['pair', 'proof']) test('a fresh ticket cannot recycle a prior ' + field, t => {
  const { m, stop, outcome } = mission(t);
  explore(m, stop);
  const previous = m.exploration.directions[1];
  m.verdict = '';
  m.units.push({ name: 'export', status: 'verified', proof: 'replay', result: 'fixed', next: '', gap: '' });
  m.rounds.push('new export fix');
  const ticket = explore(m, stop);
  m.verdict = 'Blocked';
  m.exploration = freshDiscovery(ticket);
  Object.assign(m.exploration.directions[0], field === 'proof'
    ? { proof: previous.proof } : { area: previous.area, angle: previous.angle });
  assert.match(stop()?.reason ?? '', new RegExp(ticket));
  m.exploration = freshDiscovery(ticket);
  assert.equal(stop(), null);
  assert.equal(outcome().reason, 'validated');
});

test('a first-pass verdict cannot skip exploration; new work invalidates old clearance', t => {
  const { m, stop, outcome } = mission(t);
  m.verdict = 'Achieved';
  Object.assign(m.units[0], { status: 'verified', gap: '' });
  const first = explore(m, stop);
  m.verdict = '';
  m.units.push({ ...m.units[0], name: 'export', proof: 'fixed row loss' });
  m.rounds.push('removed duplicate writes');
  const second = explore(m, stop);
  assert.notEqual(first, second);
  m.verdict = 'Achieved';
  m.exploration.ticket = first;
  assert.match(stop().reason, new RegExp(second));
  m.exploration = freshDiscovery(second);
  assert.equal(stop(), null);
  assert.equal(outcome().reason, 'validated');
});

for (const [field, repeated] of [['area', ' IMPORT '], ['angle', 'Latency']]) {
  test('repeating the previous ' + field + ' cannot clear a stop', t => {
    const { m, stop, outcome } = mission(t);
    const ticket = explore(m, stop);
    const row = m.exploration.directions[0];
    const original = row[field];
    row[field] = repeated;
    assert.match(stop().reason, new RegExp(ticket));
    row[field] = original;
    assert.equal(stop(), null);
    assert.equal(outcome().reason, 'validated');
  });
}

test('the old single-scenario clearance cannot close a mission', t => {
  const { m, stop, outcome } = mission(t);
  const ticket = stop().reason.match(/Explore ([0-9a-f-]{36})/)[1];
  m.exploration = { ticket, lastArea: 'plan', lastAngle: 'syntax', area: 'memory', angle: 'offline sync', proof: 'two replicas', result: 'converged' };
  assert.match(stop()?.reason ?? '', new RegExp(ticket));
  assert.equal(stop(), null);
  assert.equal(outcome().verdict, 'Partial');
});

for (const [label, weaken] of Object.entries({
  'two candidates only': rows => rows.pop(),
  'only one test': rows => { rows[1] = { area: 'search', angle: 'isolation', skip: 'low value' }; },
  'duplicate area': rows => { rows[1].area = ' EXPORT '; },
  'duplicate angle': rows => { rows[1].angle = 'Recovery'; },
  'copied proof': rows => { rows[1].proof = 'replay   2/2'; },
  'missing result': rows => { rows[1].result = ''; },
  'unexplained deferral': rows => { delete rows[2].skip; },
  'ambiguous test': rows => { rows[0].skip = 'not run'; },
  'malformed row': rows => { rows[1] = null; },
})) test('exploration rejects ' + label + ' and accepts a corrected record', t => {
  const { m, stop, outcome } = mission(t);
  const ticket = explore(m, stop);
  const valid = structuredClone(m.exploration);
  weaken(m.exploration.directions);
  assert.match(stop()?.reason ?? '', new RegExp(ticket));
  m.exploration = valid;
  assert.equal(stop(), null);
  assert.equal(outcome().reason, 'validated');
});

test('blank verdict requests exploration, not an automatic close or a reviewer', t => {
  const { m, stop, outcome } = mission(t);
  m.verdict = '';
  explore(m, stop);
  m.verdict = 'Blocked';
  m.exploration.directions[0].proof = ' ';
  assert.ok(stop());
  assert.equal(stop(), null);
  assert.equal(outcome().verdict, 'Partial');
});

test('a local unrun case prevents global Blocked, even with empty next', t => {
  const { m, stop } = mission(t);
  const local = { name: 'local', result: 'not run', gap: 'test still feasible', next: '', status: 'untested' };
  m.units.push(local);
  assert.match(stop()?.reason ?? '', /untested/);
  local.status = 'failed';
  local.proof = 'repro';
  assert.match(stop()?.reason ?? '', /failed/);
  Object.assign(local, { status: 'verified', result: 'recovered', proof: 'replay 1/1', gap: '' });
  explore(m, stop);
  assert.equal(stop(), null);
});

test('unresolved inventory cannot disappear, and changing prose cannot reset the brake', t => {
  const { m, stop, outcome } = mission(t);
  m.units.push({ name: 'lost', status: 'untested', result: 'pending', next: '', gap: 'unchecked' });
  assert.ok(stop());
  m.units.pop();
  m.rounds.push('another wording');
  assert.ok(stop());
  m.evidence = 'same result in different words';
  m.rounds.push('renamed again');
  assert.equal(stop(), null);
  assert.equal(outcome().reason, 'stalled');
  assert.equal(outcome().verdict, 'Partial');
});

test('verdict follows all cells; unsupported exclusions and missing proof cannot pass', t => {
  const { m, stop } = mission(t);
  m.units.push({ name: 'excluded', status: 'na', result: 'excluded', next: '', gap: '' });
  assert.ok(stop());
  m.units[1].proof = 'not deployed on target';
  m.units.push({ name: 'offline', status: 'exhausted', result: 'limit', gap: 'short by 2', next: '', proof: 'three trials' });
  assert.match(stop()?.reason ?? '', /Exhausted/);
  m.verdict = 'Exhausted';
  explore(m, stop);
  assert.equal(stop(), null);
});

test('a verified case needs evidence, and old-shaped entries cannot bypass checks', t => {
  const { m, stop } = mission(t);
  m.verdict = 'Achieved';
  m.units = [{ name: 'flow', result: 'done', gap: '', next: '' }];
  assert.ok(stop());
  m.units[0].status = 'verified';
  assert.ok(stop());
  m.units[0].proof = 'replayed';
  explore(m, stop);
  assert.equal(stop(), null);
});

test('even genuine new coverage cannot bypass the continuation budget', t => {
  const { m, stop, outcome } = mission(t);
  m.verdict = '';
  for (let i = 0; i < 12; i++) {
    m.units.push({ name: 'case ' + i, status: 'verified', result: 'ok', proof: 'test ' + i, next: '', gap: '' });
    assert.ok(stop());
  }
  assert.equal(stop(), null);
  assert.equal(outcome().reason, 'budget');
});

test('cycling between two known results is not progress', t => {
  const { m, stop, outcome } = mission(t);
  m.verdict = '';
  for (const status of ['failed', 'blocked', 'failed']) {
    m.units[0].status = status;
    assert.ok(stop());
  }
  m.units[0].status = 'blocked';
  assert.equal(stop(), null);
  assert.equal(outcome().reason, 'cycle');
});

test('only applicable evidenced cases count, with one terminal receipt', t => {
  const { m, stop, outcome } = mission(t);
  m.verdict = 'Achieved';
  Object.assign(m.units[0], { status: 'na', gap: '' });
  assert.ok(stop());
  m.units.push({ ...m.units[0], status: 'verified' });
  assert.ok(stop());
  m.units[1].name = 'other';
  explore(m, stop);
  assert.equal(stop(), null);
  assert.equal(outcome().verdict, 'Achieved');
  assert.equal(outcome().reason, 'validated');
});

test('expiration is not a validated stop; the ledger remains intact', t => {
  const { m, expire, stop, outcome } = mission(t);
  m.units[0].status = 'untested';
  expire();
  assert.equal(stop(), null);
  assert.equal(outcome().reason, 'expired');
  assert.equal(outcome().verdict, 'Partial');
});

test('a feasible step and a missing blocker proof both prevent closure', t => {
  const { m, stop, outcome } = mission(t);
  const row = m.units[0];
  row.next = 'sandbox';
  assert.ok(stop());
  row.next = '';
  row.proof = ' ';
  assert.ok(stop());
  row.proof = 'provider rejected sandbox';
  explore(m, stop);
  assert.equal(stop(), null);
  assert.equal(outcome().verdict, 'Blocked');
});

test('six installations coexist, reinstallation and updates are idempotent, uninstall preserves additions', t => {
  const { cli, get, put, path } = sandbox(t);
  const p = '.claude/settings.json';
  const other = { hooks: [{ type: 'command', command: 'other' }] };
  put(p, { hooks: { Stop: [other] }, language: 'en' });
  cli('install', ...names);
  assert.match(cli('update'), /0 files changed/);
  assert.match(cli('doctor'), /registrations match/);
  const doc = get(p);
  assert.equal(doc.hooks.Stop.length, 2);
  doc.hooks.Stop[1].hooks[0].timeout = 9;
  doc.hooks.Stop.push(other);
  put(p, doc);
  put('.agents/skills/garden/SKILL.md', 'local edit');
  cli('uninstall');
  assert.deepEqual(get(p), { hooks: { Stop: [other, other] }, language: 'en' });
  assert.equal(get('.agents/skills/garden/SKILL.md'), 'local edit');
  for (const file of ['.gemini/config/hooks.json', '.dsh/cordis.patch.yml', '.pi/agent/extensions/code-garden.ts', '.codex/hooks.json']) assert(!existsSync(path(file)));
  cli('install', 'opencode');
  assert.equal(get('.agents/skills/garden/SKILL.md'), 'local edit');
});
test('update respects opt-in and recovers interrupted initial registration', t => {
  const { cli, get, put, path } = sandbox(t);
  put('.codex/hooks.json', {});
  cli('install', 'claude');
  put('.code-garden/install.pending.json', get('.code-garden/install.json'));
  rmSync(path('.code-garden/install.json'));
  rmSync(path('.code-garden/core.mjs'));
  cli('update');
  assert.ok(existsSync(path('.code-garden/core.mjs')));
  assert.deepEqual(get('.codex/hooks.json'), {});
  assert.equal(get('.claude/settings.json').hooks.Stop.length, 1);
  cli('uninstall');
  assert(!existsSync(path('.claude/settings.json')));
});
test('a leftover .dsh directory cannot break automatic installation for other hosts', t => {
  const { home, path, put } = sandbox(t);
  put('.dsh/profiles/headless/package.json', {});
  put('.claude/settings.json', {});
  const r = spawnSync(process.execPath, ['cli.mjs', 'install'], { encoding: 'utf8',
    env: { HOME: home, USERPROFILE: home, PATH: home, SystemRoot: process.env.SystemRoot } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /Skipped DSH/);
  assert.ok(existsSync(path('.claude/skills/garden/SKILL.md')));
  assert(!existsSync(path('.dsh/cordis.patch.yml')));
});
test('missing previously registered DSH does not block repairs elsewhere', t => {
  const { home, path, cli } = sandbox(t);
  cli('install', 'claude', 'deepseek');
  rmSync(path('.claude/skills/garden/SKILL.md'));
  for (const action of ['update', 'doctor']) {
    const r = spawnSync(process.execPath, ['cli.mjs', action], { encoding: 'utf8',
      env: { HOME: home, USERPROFILE: home, PATH: home, SystemRoot: process.env.SystemRoot } });
    assert.equal(r.status, action === 'update' ? 0 : 1, r.stderr);
    assert.match(r.stderr, /Previously registered DSH/);
    assert.ok(existsSync(path('.claude/skills/garden/SKILL.md')));
  }
  cli('uninstall');
  assert(!existsSync(path('.dsh/cordis.patch.yml')));
});
test('preflight leaves existing installation untouched on conflict', t => {
  const { put, path, run } = sandbox(t);
  put('.codex/skills/garden/SKILL.md', 'mine');
  run(['cli.mjs', 'install', ...names], undefined, 1);
  assert(!existsSync(path('.claude/settings.json')));
});
for (const name of ['claude', 'deepseek', 'codex', 'antigravity']) test(`${name}: bounded continuation, isolation, cancellation and evidence`, t => {
  const { cli, hook, start, put } = sandbox(t);
  cli('install', name);
  const ag = name === 'antigravity';
  const send = (event, extra) => hook(name, ag ? { conversationId: 's', hookEventName: event,
    lastUserInput: '/garden', terminationReason: 'NO_TOOL_CALL', fullyIdle: true, ...extra } :
    { session_id: 's', hook_event_name: event, ...extra });
  const stop = x => send('Stop', x);
  function arm(cmd = command) {
    if (ag) cmd = send('PreToolUse', { toolCall: { args: { CommandLine: cmd } } })?.overwrite.CommandLine ?? cmd;
    const output = start(ag && cmd.startsWith('node ') ? cmd.split(' ').at(-1) : undefined);
    send('PostToolUse', ag ? { toolCall: { args: { CommandLine: cmd } } } :
      { tool_input: { command: cmd }, tool_response: { stdout: output } });
    return `.code-garden/missions/${output.split('\n')[0].split(':')[1]}.json`;
  }
  if (ag) {
    arm();
    assert.equal(stop({ fullyIdle: false }), null);
    assert.match(stop().reason, /checkpoint/);
    stop({ terminationReason: 'USER_CANCELED' });
  }
  arm('echo ' + command);
  assert.equal(stop(), null);
  arm();
  assert.equal(stop({ conversationId: 'other', session_id: 'other' }), null);
  assert.equal(stop({ last_assistant_message: 'Achieved' }).decision, ag ? 'continue' : 'block');
  assert.match(stop().reason, /checkpoint/);
  assert.equal(stop(), null);
  arm();
  if (ag) assert.equal(stop({ terminationReason: 'USER_CANCELED' }), null);
  else send('UserPromptSubmit', { prompt: 'do something else' });
  assert.equal(stop(), null);
  for (const verdict of ['Achieved', 'Exhausted', 'Blocked']) {
    const path = arm();
    const m = { skill: 'garden', goal: 'target', baseline: 'before', verdict, evidence: 'measurement',
      units: [], rounds: [] };
    for (let i = 0; i < 3; i++) {
      m.units.push({ name: 'journey ' + i, result: 'after', next: '', proof: 'control ' + i,
        status: verdict === 'Achieved' ? 'verified' : verdict.toLowerCase(),
        gap: verdict === 'Achieved' ? '' : 'requires credentials' });
      m.rounds.push(`new evidence ${i}`);
      put(path, m);
      assert.match(stop().reason, /checkpoint/);
    }
    m.challenge = 'rechecked inventory';
    put(path, m);
    explore(m, stop);
    put(path, m);
    assert.equal(stop(), null);
  }
});

test('a changed turn records a diagnostic instead of continuing another task', t => {
  const { cli, hook, start, get } = sandbox(t);
  cli('install', 'codex');
  const stdout = start();
  const id = stdout.split('\n')[0].split(':')[1];
  hook('codex', { session_id: 's', turn_id: 'one', hook_event_name: 'PostToolUse', tool_input: { command }, tool_response: { stdout } });
  assert.equal(hook('codex', { session_id: 's', turn_id: 'two', hook_event_name: 'Stop' }), null);
  assert.equal(get(`.code-garden/missions/${id}.stop.json`).reason, 'scope-changed');
});

test('OpenCode: idle after cancellation never resumes; normal duplicate events submit once', async t => {
  const { cli, home, path, start } = sandbox(t);
  cli('install', 'opencode');
  const prev = process.env.HOME;
  process.env.HOME = home;
  t.after(() => { process.env.HOME = prev; });
  const plugin = (await import(pathToFileURL(path('.config/opencode/plugins/code-garden.js')))).default;
  const user = { info: { role: 'user', id: 'u' } };
  const last = { info: { role: 'assistant', parentID: 'u', finish: 'stop' } };
  const sent = [];
  const api = await plugin({ client: { session: { get: () => ({ data: {} }), messages: () => ({ data: [user, last] }),
    promptAsync: async req => { sent.push(req); return {}; } } } });
  const activate = () => api['tool.execute.after']({ sessionID: 's', args: { command } }, { output: start() });
  const idle = () => api.event({ event: { type: 'session.idle', properties: { sessionID: 's' } } });
  await activate();
  last.info.error = 'abort';
  await idle();
  assert.equal(sent.length, 0);
  delete last.info.error;
  await activate();
  await Promise.all([idle(), idle()]);
  assert.equal(sent.length, 1);
  const reason = sent[0].body.parts[0].text;
  // A mention of the launcher with no receipt must not replace a pending prompt.
  await api['tool.execute.after']({ sessionID: 's', args: { command: 'echo ' + command } }, { output: '' });
  await api['chat.message']({ sessionID: 's' }, { message: { id: 'followup' }, parts: [{ type: 'text', text: reason }] });
  last.info.parentID = 'followup';
  await idle();
  assert.equal(sent.length, 2);
  await api['chat.message']({ sessionID: 's' }, { message: { id: 'new' }, parts: [{ text: sent[1].body.parts[0].text }, { text: 'stop' }] });
  last.info.parentID = 'new';
  await idle();
  assert.equal(sent.length, 2);
});
