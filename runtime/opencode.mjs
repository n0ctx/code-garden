import { handle, launch } from './core.mjs';

// OpenCode v1 plugin API. Idle alone includes cancellations. Confirm a normal
// assistant finish and the same user turn before posting a follow-up.
export default async function garden({ client }) {
  const active = new Map();
  const pending = new Set();
  function cancel(id) {
    active.delete(id);
    handle('opencode', id, 'cancel');
  }
  return {
    'chat.message': async ({ sessionID: id }, { message, parts }) => {
      const current = active.get(id);
      if (!current) return;
      if (current.reason && parts.length === 1 && parts[0].text === current.reason) {
        active.set(id, { user: message.id });
      } else cancel(id);
    },
    'tool.execute.after': async ({ sessionID: id, args }, output) => {
      if (!launch(args?.command)) return;
      const path = { id };
      const session = (await client.session.get({ path })).data;
      if (!session || session.parentID) return;
      const messages = (await client.session.messages({ path })).data;
      const user = messages?.findLast(m => m.info.role === 'user')?.info.id;
      if (!user) return;
      if (handle('opencode', id, 'tool', { command: args.command, output: output.output })) {
        active.set(id, { user });
      }
    },
    event: async ({ event }) => {
      const id = event.properties?.sessionID;
      const current = active.get(id);
      if (!current) return;
      if (['session.error', 'session.execution.interrupted', 'session.execution.failed'].includes(event.type)) return cancel(id);
      if (!['session.idle', 'session.execution.succeeded'].includes(event.type) || pending.has(id) || current.reason) return;
      pending.add(id);
      try {
        const path = { id };
        const last = (await client.session.messages({ path, query: { limit: 1 } })).data?.at(-1)?.info;
        if (active.get(id) !== current) return;
        if (last?.role !== 'assistant' || last.error || last.finish !== 'stop' || last.parentID !== current.user) return cancel(id);
        const reason = handle('opencode', id, 'stop');
        if (!reason) return cancel(id);
        current.reason = reason;
        const response = await client.session.promptAsync({ path, body: { agent: last.agent,
          model: { providerID: last.providerID, modelID: last.modelID }, parts: [{ type: 'text', text: reason }] } });
        if (response.error) cancel(id);
      } catch { cancel(id); }
      finally { pending.delete(id); }
    },
  };
}
