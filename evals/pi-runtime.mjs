// Exercise Pi's installed extension loader and settlement loop without a live account.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readdirSync, readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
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
  if (requests.length >= 3 && process.env.GARDEN_TEST_CLOSE) {
    const ledger = JSON.stringify(messages.at(-1)).match(/Reopen (.+?\.json)\./)[1];
    const legacy = requests.length === 3;
    const ticket = JSON.stringify(messages.at(-1)).match(/Explore ([0-9a-f-]{36})/)?.[1];
    const found = requests.length >= 5;
    writeFileSync(ledger, JSON.stringify({ skill: 'garden', goal: 'fixture', baseline: '0',
      units: [{ name: 'fixture', status: 'verified', proof: 'fixture replay', result: '1', gap: legacy ? 'external caveat' : '',
        limitations: legacy ? '' : 'external caveat outside target', next: '' }, ...(found ? [{ name: 'second path', status: 'verified', proof: 'retry', result: 'fixed', gap: '', next: '' }] : [])],
      rounds: found ? ['0 → 1', 'fixed second path'] : ['0 → 1'],
      exploration: requests.length === 6 ? { ticket, lastArea: 'second path', lastAngle: 'retry', area: 'storage', angle: 'restart', proof: 'reload', result: 'intact' } : null,
      challenge: 'replayed fixture', evidence: '1', verdict: requests.length === 5 ? '' : 'Achieved' }));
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
  assert.equal(requests.length, process.env.GARDEN_TEST_CLOSE ? 6 : 4, 'bounded reminders or evidence-backed close');
  assert.match(JSON.stringify(requests[2].at(-1)), /Code Garden checkpoint: garden.*delegate/);
  if (process.env.GARDEN_TEST_CLOSE) {
    assert.match(JSON.stringify(requests[3].at(-1)), /Reconcile the verdict/);
    for (const i of [4, 5]) assert.match(JSON.stringify(requests[i].at(-1)), /Explore [0-9a-f-]{36}/);
  }
  const missions = join(home, '.code-garden/missions');
  const receipt = readdirSync(missions).find(p => p.endsWith('.stop.json'));
  const { verdict, reason } = JSON.parse(readFileSync(join(missions, receipt)));
  assert.deepEqual([verdict, reason], process.env.GARDEN_TEST_CLOSE ? ['Achieved', 'validated'] : ['Partial', 'stalled']);
  console.log(`Pi: ${requests.length - 2} reminders, then ${process.env.GARDEN_TEST_CLOSE ? 'evidence-backed stop' : 'no-progress brake'}.`);
} finally {
  server.close();
  rmSync(home, { recursive: true, force: true });
}
