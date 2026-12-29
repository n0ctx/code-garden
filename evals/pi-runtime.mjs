// Exercise Pi's installed extension loader and settlement loop without a live account.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const home = mkdtempSync(join(tmpdir(), 'garden-pi-'));
const dir = join(home, '.pi/agent');
const command = 'node "$HOME/.code-garden/start.mjs" garden';
const requests = [];
const server = createServer(async (req, res) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const { messages } = JSON.parse(raw);
  requests.push(messages);
  const first = requests.length === 1;
  if (requests.length === 3 && process.env.GARDEN_TEST_CLOSE) {
    const ledger = JSON.stringify(messages.at(-1)).match(/Reopen (.+?\.json) and compare/)[1];
    writeFileSync(ledger, JSON.stringify({ skill: 'garden', goal: 'fixture', baseline: '0',
      units: [{ name: 'fixture', result: '1', gap: '', next: '' }], rounds: ['0 → 1'],
      challenge: 'replayed fixture', evidence: '1', verdict: 'Achieved' }));
  }
  if (requests.length === 4 && process.env.GARDEN_TEST_CLOSE) {
    const prompt = JSON.stringify(messages.at(-1));
    const ledger = prompt.match(/Reopen (.+?\.json) and compare/)[1];
    const ticket = prompt.match(/Stop review ([a-f0-9-]{36})/)[1];
    const m = JSON.parse(readFileSync(ledger, 'utf8'));
    m.review = { ticket, method: 'inventory', noReviewer: 'fixture', decision: 'Achieved',
      scope: 'fixture', counterexample: 'missing coverage', evidence: 'inventory reconciled' };
    writeFileSync(ledger, JSON.stringify(m));
  }
  const delta = first ? { role: 'assistant', tool_calls: [{ index: 0, id: 'call_1', type: 'function',
    function: { name: 'bash', arguments: JSON.stringify({ command }) } }] } : { role: 'assistant', content: 'Round complete.' };
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  for (const choice of [{ delta, finish_reason: null }, { delta: {}, finish_reason: first ? 'tool_calls' : 'stop' }]) {
    res.write(`data: ${JSON.stringify({ id: 'mock', model: 'fixture', object: 'chat.completion.chunk', choices: [{ index: 0, ...choice }] })}\n\n`);
  }
  res.end('data: [DONE]\n\n');
});
async function run(bin, args) {
  const child = spawn(bin, args, { cwd: home, timeout: 30000, stdio: ['ignore', 'inherit', 'inherit'],
    env: { PATH: process.env.PATH, HOME: home, USERPROFILE: home, PI_CODING_AGENT_DIR: dir, PI_SKIP_VERSION_CHECK: '1' } });
  assert.equal((await once(child, 'close'))[0], 0);
}
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  await run(process.execPath, [resolve('cli.mjs'), 'install', 'pi']);
  const baseUrl = `http://127.0.0.1:${server.address().port}/v1`;
  writeFileSync(join(dir, 'models.json'), JSON.stringify({ providers: { fixture: { baseUrl,
    api: 'openai-completions', apiKey: 'dummy', models: [{ id: 'fixture', name: 'fixture' }] } } }));
  await run('pi', ['--no-session', '--model', 'fixture/fixture', '-p', 'Run the fixture']);
  assert.equal(requests.length, 4, 'bounded reminders or evidence-backed close');
  assert.match(JSON.stringify(requests[2].at(-1)), /Code Garden checkpoint/);
  console.log(`Pi: ${requests.length - 2} reminders, then ${process.env.GARDEN_TEST_CLOSE ? 'evidence-backed stop' : 'no-progress brake'}.`);
} finally {
  server.close();
  rmSync(home, { recursive: true, force: true });
}
