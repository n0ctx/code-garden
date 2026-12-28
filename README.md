# Code Garden

Fifteen agent skills that improve a repository on their own. Each is a complete assignment: type its name and the agent finds what matters, changes it, proves it, and keeps going, with no further instructions. Anything you add narrows or redirects it.

- Don't know what the repository needs? Run `/garden`. It leads: for hours, unattended, it assesses the whole repository, hands the most valuable change to one of the other skills, judges the result, and reassesses.
- Know the direction? Run that skill, such as `/performance` or `/secure`.
- Have a concrete task? Just ask. `engineer` covers everyday coding.

| Skill | Built-in goal |
|---|---|
| garden | The lead: find what most limits the repository, hand it to a skill below, judge the result, repeat |
| engineer | Everyday requested work: write, change, debug, test, review. Alone: finish what is unfinished |
| bug-hunt | Find the bugs nobody has reported, make each kind impossible |
| simplify | Delete half the codebase without breaking anything |
| architect | Each future change touches one place; also architecture decisions and reviews |
| performance | 100x faster |
| harden | Survive `kill -9` anywhere and recover without a human |
| secure | An attacker holding the source gets nothing |
| compatibility | Every supported machine works on the first command, every old file still opens |
| constrain | Every past mistake becomes impossible to repeat |
| verify | An agent alone can prove everything works, with one command |
| agentify | The weakest model succeeds on the first try |
| polish | A newcomer never hesitates |
| evolve | Build what users could not go back from |
| devex | Fresh clone to verified change in minutes |

The goals are deliberately extreme. They stretch the search for a better structure; they are not acceptance numbers. The agent decides by itself on safe, reversible work and leaves breaking changes, irreversible data operations, new product directions, spending, and publishing to you. Changing nothing is an allowed result. Asking a question instead (`/harden could this lose jobs?`) gets an answer and leaves the files alone; a specific request is done and nothing beyond it.

Run a specialist by name alone and it compares opportunities across the repository, tests the strongest ideas, then reassesses after each change. Before stopping, it asks a fresh agent to look for a bigger missed opportunity, or repeats the search from another angle if working alone. This can take hours. For a bounded task, say what to change: `/simplify remove the duplicate CSV reader`.

## Install

For Claude Code, Codex, Cursor, and other agents, with the [skills CLI](https://github.com/vercel-labs/skills):

```bash
npx skills add n0ctx/code-garden --skill '*' -g          # the whole set
npx skills add n0ctx/code-garden --skill performance -g  # one skill
npx skills update                                        # later
```

Add `-a claude-code` to choose the agent. Without `-g`, the skills go into the current project.

As a Claude Code plugin (2.1.275+), which names the skills `/code-garden:garden` and so on:

```
/plugin install code-garden --marketplace n0ctx/code-garden
```

Without the plugin, `simplify` and `verify` replace Claude Code's built-in skills of the same names.

## Change a skill

Each skill is one `skills/<name>/SKILL.md` that works alone. `garden` uses the others when they are installed and their goals when they are not. The section the others share lives in `shared/gardening.md`. Edit it there, then copy it into them:

```bash
node scripts/validate.mjs --write
```

Run `node scripts/validate.mjs` before committing. It checks the frontmatter, the shared copies, and the table above. Raise `version` in `.claude-plugin/plugin.json` when plugin users should get the change.

## Related

[n0ctx/skills](https://github.com/n0ctx/skills) holds independent skills. Two are close to this set: `guard-ratchet` installs a complete, tamper-resistant quality gate, while `constrain` turns particular mistakes into the smallest check with the tools already there. `dag-engineering` plans and tracks a large known piece of work, while `garden` decides what is worth doing.

## License

[MIT](LICENSE)
