import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const names = ['claude', 'codex', 'pi', 'antigravity', 'deepseek', 'opencode'];
const command = 'node "$HOME/.code-garden/start.mjs" garden';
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
      units: [{ name: 'journey', result: 'after', next: '', gap: verdict === 'Achieved' ? '' : 'requires credentials' }], rounds: [] };
    for (let i = 0; i < 3; i++) {
      m.rounds.push(`new evidence ${i}`);
      put(path, m);
      assert.match(stop().reason, /checkpoint/);
    }
    m.challenge = 'rechecked inventory';
    m.rounds.push('independent inventory replayed');
    put(path, m);
    const reason = stop().reason;
    const ticket = reason.match(/Stop review ([a-f0-9-]{36})/)[1];
    assert.match(reason, /fresh read-only reviewer/);
    m.review = { ticket, method: 'reviewer', decision: verdict, scope: 'all journeys',
      counterexample: 'omitted retries', evidence: 'replayed retry and success' };
    if (verdict === 'Blocked') {
      put(path, m);
      assert.match(stop().reason, /prerequisite/);
    }
    if (verdict === 'Blocked') Object.assign(m.review, { prerequisite: 'credentials', noAlternative: 'offline cases covered' });
    if (verdict === 'Exhausted') m.review.limit = 'all documented alternatives rejected by comparison';
    put(path, m);
    assert.equal(stop(), null);
  }
});

test('receipt collisions preserve prior files and roll back only this launch', t => {
  const { cli, run, path, put, get, start } = sandbox(t);
  cli('install', 'pi');
  const id = '00000000-1111-2222-3333-444444444444';
  const p = '.code-garden/missions/' + id + '.json';
  for (const suffix of ['.mission.md', '']) {
    put(p + suffix, 'existing');
    run([path('.code-garden/start.mjs'), 'garden', id], undefined, 1);
    assert.equal(get(p + suffix), 'existing');
    rmSync(path(p + suffix));
    assert(!existsSync(path(p)) && !existsSync(path(p + '.mission.md')));
  }
  assert.match(start(id), /code-garden:/);
});

test('a closed local project, relabeled gaps and a new permission claim require a scoped review', t => {
  const { cli, hook, start, put, path, get } = sandbox(t);
  cli('install', 'claude');
  const send = (hook_event_name, extra) => hook('claude', { hook_event_name, session_id: 'review', ...extra });
  const output = start();
  send('PostToolUse', { tool_input: { command }, tool_response: { stdout: output } });
  const p = '.code-garden/missions/' + output.split('\n')[0].split(':')[1] + '.json';
  const mission = readFileSync(path(p + '.mission.md'), 'utf8');
  assert.equal(mission, readFileSync('skills/garden/SKILL.md', 'utf8'));
  const m = { ...get(p), goal: 'whole repository', initiative: 'one import', baseline: 'before',
    challenge: 'patch review', evidence: 'local only', verdict: 'Achieved', rounds: ['tested'],
    units: [{ name: 'import', result: 'passed', gap: 'secret text', next: '' }] };
  const check = () => { put(p, m); return send('Stop'); };
  assert.doesNotMatch(check().reason, /secret text/);
  m.goal = m.initiative;
  m.units[0].scope_limit = m.units[0].gap;
  m.units[0].gap = '';
  m.rounds.push('new replay');
  const ticket = check().reason.match(/Stop review ([a-f0-9-]{36})/)[1];
  assert.equal(get(p + '.history.json')[0].units[0].gap, 'secret text');
  m.verdict = 'Blocked';
  m.rounds.push('killed during import');
  m.units[0].gap = 'startup recovery needs new code';
  m.review = { ticket, method: 'inventory', decision: 'Blocked', noReviewer: 'no tools',
    scope: 'import', counterexample: 'restart', evidence: 'reproduced' };
  const reason = check().reason;
  assert.doesNotMatch(reason, new RegExp(ticket));
  assert.match(reason, /reconciliation/);
  m.review.reconciliation = 'restart still outstanding';
  m.review.prerequisite = 'external test environment';
  m.review.noAlternative = 'all local paths exercised';
  m.review.ticket = reason.match(/Stop review ([a-f0-9-]{36})/)[1];
  assert.match(check().reason, /fresh evidence/);
  assert.equal(readFileSync(path(p + '.mission.md'), 'utf8'), mission);
  send('UserPromptSubmit', { prompt: 'stop' });
  assert.equal(check(), null);
});

test('OpenCode: idle after cancellation never resumes; normal duplicate events submit once', async t => {
  const { cli, home, path, start, put } = sandbox(t);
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
  const prompt = sent[0].body.parts[0].text;
  const p = '.code-garden/missions/' + prompt.match(/([a-f0-9-]{36})\.json/)[1] + '.json';
  const follow = async (id, text) => {
    await api['chat.message']({ sessionID: 's' }, { message: { id }, parts: [{ text }] });
    last.info.parentID = id;
    await idle();
  };
  const m = { skill: 'garden', goal: 'all', baseline: 'before', verdict: 'Achieved',
    challenge: 'all paths', evidence: 'replay', rounds: ['one'],
    units: [{ name: 'journey', result: 'done', gap: '', next: '' }] };
  put(p, m);
  await follow('follow1', prompt);
  assert.equal(sent.length, 2);
  const review = sent[1].body.parts[0].text;
  const ticket = review.match(/Stop review ([a-f0-9-]{36})/)[1];
  put(p, { ...m, review: { ticket, method: 'reviewer', decision: 'Achieved', scope: 'all',
    counterexample: 'restart', evidence: 'replayed' } });
  await follow('follow2', review);
  assert.equal(sent.length, 2);
});
