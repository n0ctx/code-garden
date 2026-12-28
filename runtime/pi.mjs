import { handle } from './core.mjs';

export default function garden(pi) {
  if ((process.env.PI_SUBAGENT_DEPTH ?? '0') !== '0') return;
  function run(ctx, kind, data) {
    try { return handle('pi', ctx.sessionManager.getSessionId(), kind, data); }
    catch (e) { ctx.ui.notify(`Code Garden skipped: ${e.message}`, 'warning'); }
  }
  pi.on('input', (_, ctx) => { run(ctx, 'input'); });
  pi.on('tool_result', (e, ctx) => {
    if (e.toolName === 'bash' && !e.isError) run(ctx, 'tool', { command: e.input.command, output: e.content });
  });
  pi.on('agent_before_settle', (e, ctx) => {
    if (e.continue) return;
    const content = run(ctx, e.outcome === 'completed' ? 'stop' : 'cancel');
    if (content) return { continue: true, entries: [...e.entries,
      { type: 'custom_message', customType: 'code-garden', content, display: false }] };
  });
  pi.on('agent_settled', (e, ctx) => { if (e.aborted) run(ctx, 'cancel'); });
}
