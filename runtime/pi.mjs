import { handle } from './core.mjs';

// T3 delivers child wakeups as RPC user prompts, including queued steer messages.
// Match only its machine envelope, never an arbitrary steer or quoted task title.
function childWakeup(event) {
  if (event.source !== 'rpc' || event.images?.length || typeof event.text !== 'string') return false;
  const [header, ...body] = event.text.trimEnd().split(/\r?\n/);
  // RPC has no sender field. Require the actual T3 task identity and matching
  // suffix, and defer to an explicit stop even inside a pasted notification.
  const stop = /^(?:(?:please|kindly)\s+|请)?(?:stop(?: now| here)?|cancel|abort|停止|停下|别继续|不要继续|暂停|结束)[.!。！]*$/i;
  if (stop.test(body.join('\n').trim())) return false;
  const match = /^Delegated task (?:"[^\r\n]*" )?\[(?:completed|failed|cancelled|interrupted)\] in child thread thread:(delegated-task:command%3Amcp%3A[\da-f-]{36}%3Adelegate-task%3A[\da-f-]{36}) \(…([\da-f]{4})\)(.*)$/i.exec(header);
  if (match) {
    const [, id, suffix, tail] = match;
    return id.endsWith(suffix) && (tail === ':' || tail === `. Use task_status with taskId node:${id} to read the result.`);
  }
  return /^Delegated task (node:delegated-task:command%3Amcp%3A[\da-f-]{36}%3Adelegate-task%3A[\da-f-]{36}) reached a terminal state\. Use task_status with taskId \1 to read the result\.$/i.test(header);
}

export default function garden(pi) {
  if ((process.env.PI_SUBAGENT_DEPTH ?? '0') !== '0') return;
  function run(ctx, kind, data) {
    try { return handle('pi', ctx.sessionManager.getSessionId(), kind, data); }
    catch (e) { ctx.ui.notify(`Code Garden skipped: ${e.message}`, 'warning'); }
  }
  pi.on('input', (event, ctx) => {
    if (!childWakeup(event)) run(ctx, 'input');
  });
  pi.on('tool_result', (e, ctx) => {
    if (['bash', 'pwsh'].includes(e.toolName) && !e.isError) run(ctx, 'tool', { command: e.input.command, output: e.content });
  });
  pi.on('agent_before_settle', (e, ctx) => {
    if (e.continue) return;
    const content = run(ctx, e.outcome === 'completed' ? 'stop' : 'cancel');
    if (content) return { continue: true, entries: [...e.entries,
      { type: 'custom_message', customType: 'code-garden', content, display: false }] };
  });
  pi.on('agent_settled', (e, ctx) => { if (e.aborted) run(ctx, 'cancel'); });
}
