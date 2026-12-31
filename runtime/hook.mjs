import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { handle, launch } from './core.mjs';

export function dispatch(host, e) {
  const agy = host === 'antigravity';
  const id = agy ? e.conversationId : e.session_id;
  if (agy ? e.rootConversationId && e.rootConversationId !== id : e.agent_id) return;
  const scope = agy ? e.lastUserInput : e.turn_id;
  switch (agy ? e.hookEventName : e.hook_event_name) {
    case 'UserPromptSubmit': return handle(host, id, 'input', { text: e.prompt });
    // Some agy versions omit the result. Give this call its own receipt
    // before execution rather than guessing from the most recent ledger.
    case 'PreToolUse': {
      const cmd = e.toolCall?.args?.CommandLine;
      const run = agy && launch(cmd);
      if (run && !run.id) return { decision: 'allow', overwrite: { CommandLine: `${cmd.trim()} ${randomUUID()}` } };
      return;
    }
    case 'PostToolUse': if (!e.error) handle(host, id, 'tool', {
      command: agy ? e.toolCall?.args?.CommandLine : e.tool_input?.command,
      output: agy ? e.result : e.tool_response, scope,
    });
    return;
    case 'Stop': {
      if (!e.error && agy && e.terminationReason === 'NO_TOOL_CALL' && e.fullyIdle === false) return;
      if (e.error || (agy && (e.terminationReason !== 'NO_TOOL_CALL' || !e.fullyIdle))) {
        return handle(host, id, 'cancel');
      }
      const reason = handle(host, id, 'stop', { scope });
      if (reason) return { decision: agy ? 'continue' : 'block', reason };
    }
  }
}
if (['claude', 'codex', 'deepseek', 'antigravity'].includes(process.argv[2])) {
  try {
    const reply = dispatch(process.argv[2], JSON.parse(readFileSync(0, 'utf8')));
    if (reply) console.log(JSON.stringify(reply));
  } catch (e) { console.error('Code Garden skipped:', e.code ?? e.name); }
}
