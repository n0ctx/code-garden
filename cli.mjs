#!/usr/bin/env node
import { createRequire } from 'node:module';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join, delimiter, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual as equal } from 'node:util';
import { skills } from './runtime/core.mjs';

const home = homedir(), root = join(home, '.code-garden');
const src = dirname(fileURLToPath(import.meta.url));
const host = (env, fallback) => resolve(process.env[env] || join(home, fallback));
const agents = join(home, '.agents');
const hosts = {
  pi: [host('PI_CODING_AGENT_DIR', '.pi/agent'), 'pi'],
  claude: [host('CLAUDE_CONFIG_DIR', '.claude'), 'claude'],
  codex: [host('CODEX_HOME', '.codex'), 'codex'],
  antigravity: [join(home, '.gemini/config'), 'agy'],
  opencode: [join(host('XDG_CONFIG_HOME', '.config'), 'opencode'), 'opencode'],
  deepseek: [host('DSH_HOME', '.dsh'), 'dsh'],
};
const [action, ...selected] = process.argv.slice(2);
const removing = action === 'uninstall', checking = action === 'doctor';
if (!['install', 'update', 'doctor', 'uninstall'].includes(action) || selected.some(n => !Object.hasOwn(hosts, n)) || (removing && selected.length)) {
  console.error(`Usage: code-garden {install|update|doctor} [${Object.keys(hosts).join(' ')}] | uninstall`);
  process.exit(2);
}
const read = path => existsSync(path) ? readFileSync(path, 'utf8') : undefined;
const json = data => JSON.stringify(data, null, 2) + '\n';
const digest = value => createHash('sha256').update(value).digest('hex');
const manifest = join(root, 'install.json');
const pending = join(root, 'install.pending.json');
const recovery = read(pending);
const previous = JSON.parse(read(manifest) ?? '{"files":{},"configs":{},"hosts":{}}');
const state = recovery ? JSON.parse(recovery) : previous;
if (recovery) {
  for (const [p, hash] of Object.entries(previous.files)) {
    if (existsSync(p) && digest(read(p)) === hash) state.files[p] = hash;
  }
  for (const [p, original] of Object.entries(previous.configs)) {
    if (original !== undefined && existsSync(p) && state.configs[p]?.checksum !== digest(read(p))) state.configs[p] = original;
  }
}
for (const config of Object.values(state.configs)) delete config.checksum;
const changes = new Map();
function stage(path, text) {
  if (read(path) === text) return;
  if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error(`Refusing to replace symlink: ${path}`);
  changes.set(path, { before: read(path), text });
}
function own(path, text) {
  if (text === undefined) throw Error(`Missing packaged source for ${path}`);
  if (changes.get(path)?.text === text) return;
  const old = read(path);
  if (old !== undefined && state.preserved?.includes(path) && !state.files[path]) {
    console.warn(`Externally maintained after uninstall: ${path}`);
    return;
  }
  if (old !== undefined && !state.files[path]) {
    if (old === text) return; // externally managed, including Magpie
    throw Error(`Not managed by Code Garden: ${path}. Update or move it first.`);
  }
  if (old !== undefined && state.files[path] !== digest(old) && !(recovery && old === text)) throw Error(`Locally modified: ${path}`);
  stage(path, text);
  state.files[path] = digest(text);
}
function executable(bin) {
  const suffixes = process.platform === 'win32' ? ['.cmd', '.exe', '.bat'] : [''];
  return (process.env.PATH ?? '').split(delimiter).filter(d => d && resolve(d) === d)
    .flatMap(d => suffixes.map(s => join(d, bin + s))).find(existsSync);
}
function detected([dir, bin]) {
  // DSH leaves ~/.dsh behind even after a single ephemeral headless run.
  // Only opt in automatically if its bridge can actually be loaded.
  if (bin === 'dsh') {
    if (!existsSync(dir) && !executable(bin) && !process.env.DSH_CLAUDE_BRIDGE) return false;
    try { bridge(); return true; }
    catch { console.warn('Skipped DSH: no installed Claude hook bridge. Use install deepseek for details.'); return false; }
  }
  return existsSync(dir) || !!executable(bin);
}
function bridge() {
  const bin = executable('dsh');
  const paths = [process.env.DSH_CLAUDE_BRIDGE, bin && realpathSync(bin), join(hosts.deepseek[0], 'package.json')];
  for (const p of paths.filter(Boolean)) {
    try {
      const file = p === process.env.DSH_CLAUDE_BRIDGE ? realpathSync(p) : createRequire(p).resolve('@deepseek-ai/dsh-hooks-claude-code');
      return pathToFileURL(file).href;
    } catch { /* Try the next installation root. */ }
  }
  throw Error('Cannot locate the DSH Claude bridge. Set DSH_CLAUDE_BRIDGE to the installed bridge entry file or select other hosts.');
}
function quote(s) {
  if (process.platform === 'win32') {
    if (/["%\r\n]/.test(s)) throw Error('Unsupported Windows command path');
    return `"${s}"`;
  }
  return `'${s.replaceAll("'", "'\\''")}'`;
}
function hooks(name) {
  const node = executable('node');
  const command = `${quote(node && realpathSync(node) === process.execPath ? node : process.execPath)} ${quote(join(root, 'hook.mjs'))} ${name}`;
  const entry = { type: 'command', command, timeout: 5 };
  const group = { hooks: [entry] };
  if (name === 'antigravity') return { 'code-garden': {
    PreToolUse: [{ matcher: 'run_command', ...group }], PostToolUse: [{ matcher: 'run_command', ...group }], Stop: [entry],
  } };
  return { UserPromptSubmit: [group], PostToolUse: [{ matcher: name === 'deepseek' ? 'bash|pwsh' : 'Bash', ...group }], Stop: [group] };
}
function config(path, name) {
  const raw = read(path), old = state.configs[path];
  const wanted = hooks(name);
  const doc = JSON.parse(raw ?? '{}');
  const object = x => x && typeof x === 'object' && !Array.isArray(x);
  if (!object(doc) || ('hooks' in doc && name !== 'antigravity' && !object(doc.hooks))) throw Error(`Invalid hook config: ${path}`);
  const target = name === 'antigravity' ? doc : (doc.hooks ??= {});
  if (removing) {
    const owned = name === 'antigravity' ? old.groups['code-garden'] : old.groups;
    const commands = new Set(Object.values(owned).flat().flatMap(g => g.hooks ?? [g]).map(h => h.command));
    const section = name === 'antigravity' ? target['code-garden'] : target;
    for (const key of Object.keys(owned)) {
      if (!Array.isArray(section?.[key])) continue;
      const keep = section[key].flatMap(g => {
        if (!Array.isArray(g.hooks)) return commands.has(g.command) ? [] : [g];
        const entries = g.hooks.filter(h => !commands.has(h.command));
        if (entries.length === g.hooks.length) return [g];
        return entries.length ? [{ ...g, hooks: entries }] : [];
      });
      if (keep.length) section[key] = keep; else delete section[key];
    }
    if (name === 'antigravity' && section && !Object.keys(section).length) delete target['code-garden'];
  } else for (const [event, groups] of Object.entries(wanted)) {
    if (name === 'antigravity') {
      if (event in target && !equal(target[event], old?.groups[event])) throw Error(`Conflicting ${event} in ${path}`);
      target[event] = groups;
    } else {
      const list = target[event] ?? [];
      if (!Array.isArray(list)) throw Error(`Invalid ${event} in ${path}`);
      const index = list.findIndex(g => equal(g, old?.groups[event]?.[0]));
      if (index >= 0) list.splice(index, 1);
      if (list.some(g => g?.hooks?.some(h => h.command?.includes('.code-garden') && h.command.includes('hook.mjs')))) throw Error(`Changed or duplicate Code Garden hook: ${path}`);
      list.splice(index < 0 ? list.length : index, 0, ...groups);
      if (list.length) target[event] = list; else delete target[event];
    }
  }
  if (removing && !Object.keys(target).length && name !== 'antigravity') delete doc.hooks;
  if (!removing) state.configs[path] = { name, groups: wanted, created: old?.created ?? raw === undefined };
  if (raw && equal(doc, JSON.parse(raw))) return;
  stage(path, removing && !Object.keys(doc).length && old.created ? undefined : json(doc));
}
function patch(path) {
  const raw = read(path) ?? '';
  const old = state.configs[path];
  if (old && !raw.includes(old.block) && raw.includes('id: code-garden')) throw Error(`Modified patch: ${path}`);
  const base = old ? raw.replace(old.block, '') : raw;
  if (base.includes('id: code-garden') || (base.trim() && !/^\s*(?:#.*\n\s*)*-/m.test(base))) throw Error(`Expected a YAML patch list: ${path}`);
  const block = removing ? '' : `${base && !base.endsWith('\n') ? '\n' : ''}- insert:\n    - id: code-garden\n      name: ${JSON.stringify(bridge())}\n      config:\n        configPath: ${JSON.stringify(join(root, 'deepseek.json'))}\n`;
  if (!removing) state.configs[path] = { name: 'deepseek', block, created: old?.created ?? !existsSync(path) };
  stage(path, removing ? (!base && old.created ? undefined : base) : base + block);
}
function setup(name) {
  const dir = hosts[name][0];
  const skillsDir = ['antigravity', 'opencode', 'deepseek'].includes(name) ? agents : dir;
  for (const skill of skills) {
    const part = `skills/${skill}/SKILL.md`;
    own(join(skillsDir, part), read(join(src, part)));
  }
  if (name === 'opencode' || name === 'pi') {
    const folder = name === 'pi' ? 'extensions' : 'plugins';
    const file = name === 'pi' ? 'code-garden.ts' : 'code-garden.js';
    own(join(dir, folder, file), `export { default } from ${JSON.stringify(pathToFileURL(join(root, name + '.mjs')).href)};\n`);
  } else if (name === 'deepseek') {
    own(join(root, 'deepseek.json'), json({ hooks: hooks(name) }));
    patch(join(dir, 'cordis.patch.yml'));
  } else config(join(dir, name === 'claude' ? 'settings.json' : 'hooks.json'), name);
  state.hosts[name] = dir;
}
function plan() {
  if (removing) {
    for (const [p, item] of Object.entries(state.configs)) {
      if (existsSync(p)) item.name === 'deepseek' ? patch(p) : config(p, item.name);
    }
    const preserved = new Set(state.preserved ?? []);
    for (const [p, hash] of Object.entries(state.files)) {
      if (!existsSync(p)) continue;
      if (digest(read(p)) === hash) stage(p, undefined);
      else {
        if (p.endsWith('/SKILL.md') || p.endsWith('\\SKILL.md')) preserved.add(p);
        console.warn(`Preserved modified file: ${p}`);
      }
    }
    stage(manifest, preserved.size ? json({ files: {}, configs: {}, hosts: {}, preserved: [...preserved] }) : undefined);
    return;
  }
  const installed = Object.keys(state.hosts);
  const candidates = action === 'update' || (checking && installed.length) ? installed :
    Object.keys(hosts).filter(n => state.hosts[n] || detected(hosts[n]));
  const names = selected.length ? selected : candidates.filter(n => {
    if (n !== 'deepseek' || !state.hosts[n] || detected(hosts[n])) return true;
    console.warn('Previously registered DSH is unavailable; leaving its registration untouched.');
    if (checking) process.exitCode = 1;
    return false;
  });
  if (!names.length) throw Error('No harness detected. Specify a host name.');
  for (const f of ['core', 'hook', 'start', 'opencode', 'pi']) own(join(root, `${f}.mjs`), read(join(src, `runtime/${f}.mjs`)));
  const contracts = Object.fromEntries(skills.map(skill => [skill, read(join(src, 'skills', skill, 'SKILL.md'))]));
  own(join(root, 'contracts.json'), json(contracts));
  for (const name of names) {
    if (state.hosts[name] && state.hosts[name] !== hosts[name][0]) throw Error(`Changed ${name} directory. Uninstall first.`);
    setup(name);
  }
  stage(manifest, json(state));
  console.log(`Code Garden 2.1.0 | 15 skills | ${names.join(', ')}`);
  if (names.includes('codex')) console.log('Codex: review new commands in /hooks. Registration does not imply trust.');
}
function put(path, value) {
  if (value === undefined) return rmSync(path, { force: true });
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temp = path + '.' + randomUUID();
  writeFileSync(temp, value, { flag: 'wx', mode: 0o600 });
  renameSync(temp, path);
}
try {
  plan();
  if (checking) {
    for (const p of changes.keys()) console.error('Missing or outdated:', p);
    if (changes.size || process.exitCode) process.exitCode = 1;
    else console.log('Files and registrations match. This does not verify host permissions or live sessions.');
  } else {
    const done = [];
    if (!removing) mkdirSync(join(root, 'missions'), { recursive: true, mode: 0o700 });
    if (!removing && changes.size) {
      const journal = structuredClone(state);
      for (const [p, config] of Object.entries(journal.configs)) {
        config.checksum = digest(changes.get(p)?.text ?? read(p) ?? '');
      }
      put(pending, json(journal));
    }
    try {
      for (const [p, { before, text }] of changes) {
        if (read(p) !== before) throw Error(`Concurrent edit: ${p}`);
        put(p, text);
        done.push(p);
      }
    } catch (e) {
      for (const p of done.reverse()) if (read(p) === changes.get(p).text) put(p, changes.get(p).before);
      if (!recovery) rmSync(pending, { force: true });
      throw e;
    }
    rmSync(pending, { force: true });
    console.log(`${changes.size} files changed. Restart affected hosts. Mission ledgers are retained.`);
  }
} catch (e) { console.error(e.message); process.exitCode = 1; }
