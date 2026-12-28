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

## What counts as finished

A question or review changes nothing. A specific request such as `/simplify remove the duplicate CSV reader` ends when that outcome is verified. A skill invoked alone runs across the repository. Adding a repository name or success target does not turn it into a one-fix task.

Open missions use five different ways of working:

| Mode | Skills | Evidence |
|---|---|---|
| Restructure | simplify, architect | Hard-case replacements, cumulative savings and costs in callers |
| Coverage | bug-hunt, secure, harden, compatibility, verify, constrain | Inventory of reachable cases, results and gaps |
| Experiment | performance, agentify | Controlled end-to-end comparisons and unseen cases |
| Journey | polish, devex | First use, routine work and recovery without coaching |
| Delivery | engineer, evolve, garden | Verified outcomes and remaining needs, carried across rounds |

Each mission defines its own success test. For example, reducing 100,000 lines to 99,900 is progress, not success on a half-size target. A reviewer running out of ideas does not prove the remaining code necessary. Never delete behavior, compress formatting or weaken tests to hit a number.

Expect a verdict with evidence: **Achieved** (passed), **Exhausted** (short, with demonstrated limits), **Partial** (interrupted by the user or a binding limit, with a next experiment), or **Blocked** (a named prerequisite prevents all further work). While a material gap can be addressed safely, the agent continues. A separate review challenges coverage and the decision to stop. Runs can take hours; the working log keeps unfinished areas visible. The agent leaves breaking changes, irreversible data operations, dropping support, new directions, spending and publishing for approval.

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

Each `skills/<name>/SKILL.md` works alone. Edit its professional guidance and final evidence section in place. Edit common safeguards in `shared/gardening.md` and the five methods in `shared/<mode>.md`. The mapping in `scripts/validate.mjs` determines which pair each skill carries. Garden still delegates; it applies the delivery method to the portfolio.

```bash
node scripts/validate.mjs --write
node scripts/validate.mjs
node --test
```

The validator checks packaging and shared text, not agent behavior. Run the [paired evaluations](evals/README.md) before judging a change. Raise `version` in `.claude-plugin/plugin.json` when plugin users should get the change.

## Related

[n0ctx/skills](https://github.com/n0ctx/skills) holds independent skills. Two are close to this set: `guard-ratchet` installs a complete, tamper-resistant quality gate, while `constrain` turns particular mistakes into the smallest check with the tools already there. `dag-engineering` plans and tracks a large known piece of work, while `garden` decides what is worth doing.

## License

[MIT](LICENSE)
