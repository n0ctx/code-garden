import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';

// Isolate the runtime module's home and imports, even inside another Pi run.
async function fixture(t, depth = '0') {
  const home = mkdtempSync(join(tmpdir(), 'garden event '));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const dir = join(home, '.code-garden');
  cpSync('runtime', dir, { recursive: true });
  const prior = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, PI_SUBAGENT_DEPTH: process.env.PI_SUBAGENT_DEPTH };
  const events = {};
  let core;
  try {
    Object.assign(process.env, { HOME: home, USERPROFILE: home, PI_SUBAGENT_DEPTH: depth });
    const plugin = await import(pathToFileURL(join(dir, 'pi.mjs')));
    core = await import(pathToFileURL(join(dir, 'core.mjs')));
    plugin.default({ on: (name, fn) => { events[name] = fn; } });
  } finally {
    for (const [key, value] of Object.entries(prior)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
  const ctx = { sessionManager: { getSessionId: () => 'parent' } };
  const id = randomUUID();
  const ledger = core.file(id);
  writeFileSync(ledger, JSON.stringify({ skill: 'agentify', verdict: 'Partial', units: [] }));
  const command = 'node "$HOME/.code-garden/start.mjs" agentify';
  const tool = (cmd = command, extra) => events.tool_result?.({ toolName: 'bash', input: { command: cmd }, content: [{ text: `code-garden:${id}` }], ...extra }, ctx);
  const input = (text, extra) => events.input?.({ source: 'rpc', text, ...extra }, ctx);
  const settle = extra => events.agent_before_settle?.({ outcome: 'completed', entries: [], ...extra }, ctx);
  const receipt = () => JSON.parse(readFileSync(ledger.replace('.json', '.stop.json')));
  return { dir, tool, input, settle, receipt, events, ctx, command };
}

const wake = 'Delegated task "CLI dev" [completed] in child thread thread:delegated-task:command%3Amcp%3A00000000-0000-4000-8000-111111111111%3Adelegate-task%3A00000000-0000-4000-8000-11111111abcd (…abcd):\nDone.';

test('Pi keeps the same checkpoint through a burst of queued child results and other extensions', async t => {
  const { tool, input, settle, receipt } = await fixture(t);
  tool();
  for (let i = 0; i < 22; i++) input(wake, { streamingBehavior: 'steer' });
  for (const status of ['failed', 'cancelled', 'interrupted']) input(wake.replace('completed', status).replace('"CLI dev" ', ''));
  const id = wake.match(/thread:(\S+)/)[1];
  input(wake.split('…abcd)')[0] + `…abcd). Use task_status with taskId node:${id} to read the result.`);
  input(`Delegated task node:${id} reached a terminal state. Use task_status with taskId node:${id} to read the result.`);
  assert.equal(settle({ continue: true }), undefined);
  const response = settle({ entries: [{ type: 'custom', customType: 'prior' }] });
  assert.equal(response.continue, true);
  assert.equal(response.entries[0].customType, 'prior');
  assert.match(response.entries[1].content, /checkpoint: agentify/);
  input(wake);
  assert.equal(settle().continue, true);
  assert.equal(settle(), undefined);
  assert.equal(receipt().reason, 'stalled');
});

for (const [name, text, extra] of [
  ['human steer', 'Stop now', { streamingBehavior: 'steer' }],
  ['follow-up', 'Change the scope', { streamingBehavior: 'followUp' }],
  ['missing child identity', 'Delegated task [completed] (…abcd):\nStop now.'],
  ['mismatched suffix', wake.replace('…abcd', '…aaaa')],
  ['explicit stop after header', wake.replace('Done.', 'Stop now.')],
  ['polite request', wake.replace('Done.', 'Please stop now.')],
  ['polite cancellation', wake.replace('Done.', 'Kindly cancel.')],
  ['explicit Chinese stop after header', wake.replace('Done.', '停止。')],
  ['quoted notification', 'Explain this: ' + wake],
  ['interactive paste', wake, { source: 'interactive' }],
  ['attachment', wake, { images: [{}] }],
  ['new RPC prompt', 'Delegated task [completed] — stop here'],
]) test(`Pi disarms on ${name} and ignores a replayed receipt`, async t => {
  const { tool, input, settle, receipt } = await fixture(t);
  tool();
  input(text, extra);
  tool();
  assert.equal(settle(), undefined);
  assert.equal(receipt().reason, 'new-input');
});

test('aborts and nested Pi agents never resume', async t => {
  const { tool, events, ctx, settle, receipt } = await fixture(t);
  tool();
  events.agent_settled({ aborted: true }, ctx);
  assert.equal(settle(), undefined);
  assert.equal(receipt().reason, 'cancelled');
  const child = await fixture(t, '1');
  assert.deepEqual(child.events, {});
});

test('standalone home path spellings bind, but compound, mismatched and failed commands do not', async t => {
  const { dir, tool, command, settle } = await fixture(t);
  for (const cmd of ['echo ' + command, command + ' && true', command + ' ' + randomUUID(), 'node /tmp/start.mjs agentify']) {
    tool(cmd);
    assert.equal(settle(), undefined);
  }
  tool(command, { isError: true });
  assert.equal(settle(), undefined);
  for (const path of ['~/.code-garden/start.mjs', `"${join(dir, 'start.mjs')}"`, '"${HOME}/.code-garden/start.mjs"', '"$env:USERPROFILE\\.code-garden\\start.mjs"']) {
    const fresh = path.startsWith(`"${dir}`) ? { tool, settle } : await fixture(t);
    fresh.tool(`node ${path} agentify`);
    assert.equal(fresh.settle()?.continue, true, path);
  }
});
