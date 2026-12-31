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

Four skills test how much the product makes a newcomer figure out. A fresh weak model gets a goal, not a walkthrough. Use `polish` for a person using the interface, `agentify` for an agent calling tools, `devex` for a junior contributor and `verify` for a tester checking a claim. Compare first attempts before and after, including unfamiliar tasks. A model can expose confusing choices; it cannot tell you how people feel.

For `agentify`, developer trials guide fixes but never count as final acceptance. After the candidate is frozen, a fresh agent writes unseen tasks and checks. The same weak model tries both versions in separate sessions, with blind scoring against actual outcomes. Report gains and regressions together. If a fix follows, retire the batch and compare on new tasks against the original.

## What counts as finished

Invoking a skill starts implementation without a mode question. `/harden` covers the repository; `/harden imports` covers imports. A scan under the skill includes fixing and verifying confirmed problems. A goal changes the success test, not the breadth of the pass.

Ask for a review, diagnosis, plan or test result alone to get evidence without edits. “Review and fix” includes implementation. A specific request such as `/simplify remove the duplicate CSV reader` or a delegated task ends when that outcome is verified. Only open missions use the ledger and repository-scale goals. Approval gates pause only the affected work.

Open missions map the product independently of Git history and check paths outside recent changes. Older releases and recurring failures help identify what to test. A past bug that stays fixed counts as coverage, not a reason to keep editing that feature.

Open missions use five different ways of working:

| Mode | Skills | Evidence |
|---|---|---|
| Restructure | simplify, architect | Hard-case replacements, cumulative savings and costs in callers |
| Coverage | bug-hunt, secure, harden, compatibility, verify, constrain | Inventory of reachable cases, results and gaps |
| Experiment | performance, agentify | Controlled end-to-end comparisons and unseen cases |
| Journey | polish, devex | First use, routine work and recovery without coaching |
| Delivery | engineer, evolve, garden | Verified outcomes and remaining needs, carried across rounds |

Each mission defines its own success test. For example, reducing 100,000 lines to 99,900 is progress, not success on a half-size target. A reviewer running out of ideas does not prove the remaining code necessary. Never delete behavior, compress formatting or weaken tests to hit a number.

Expect a verdict with evidence: **Achieved** (passed), **Exhausted** (short, with demonstrated limits), **Partial** (interrupted by the user or a binding limit, with a next experiment), or **Blocked** (a named prerequisite prevents all further work). While a material gap can be addressed safely, the agent continues. Finishing the current initiative triggers reassessment, not completion. The agent checks its conclusion against the original assignment using the evidence already gathered. Runs can take hours; the working log keeps unfinished areas visible. The agent leaves breaking changes, irreversible data operations, dropping support, new directions, spending and publishing for approval.

## Install with automatic continuation (optional)

With Node 22+ run one command from a trusted checkout (`node cli.mjs install`) or use the GitHub package:

```sh
npx --yes github:n0ctx/code-garden install
npx --yes github:n0ctx/code-garden doctor
npx --yes github:n0ctx/code-garden update
npx --yes github:n0ctx/code-garden uninstall
```

`install` looks for CLI names on PATH or existing configuration directories (including dormant installations). Append host names to limit discovery, e.g. `install pi claude`. `update` defaults to previously selected hosts. `doctor` checks those hosts or previews discovery before the first install. Restart affected hosts, review permissions and approve the new Codex commands in `/hooks`. `doctor` compares files and registrations, not live execution. Uninstall removes the managed integrations for all hosts, preserving edited skills and private mission history. Back up your settings first. The installer preflights conflicts and accepts strict JSON, not JSONC. If a skills manager owns a different copy, update it first. Matching external skills are left under its control.

| Host | Integration | Limitations |
|---|---|---|
| `pi` | `agent_before_settle` extension (Pi 1.11) | Hidden reminder; try `node evals/pi-runtime.mjs` locally |
| `claude`, `codex` | command hooks for prompt, shell result and Stop | Host trust, tool matchers and continuation limits apply |
| `antigravity` | native `run_command` and Stop hooks | Only normal, fully idle `NO_TOOL_CALL` exits |
| `deepseek` | DSH home patch and bundled Claude hook bridge | Tested with 0.4.0-rc.1 headless. Requires a YAML patch list and the Claude bridge; if not found beside `dsh`, point `DSH_CLAUDE_BRIDGE` to its installed `lib/index.js` |
| `opencode` | v1 server plugin, normal idle → same-session prompt | Tested with 1.19.6 `serve`. Visible follow-up, not a veto. One-shot `opencode run` exits too early |

Only a top-level open mission binds a private ledger to a session. Run the start command by itself: the host must observe both that tool call and its receipt, not just a later test command. A ledger alone is not proof of binding. Ordinary chat, scoped fixes and delegated work need no hook. A user stop takes priority. No reviewer or additional model is called by the check.

Keep the original `goal`, `baseline` and current `initiative` separate. Each material case has a stable unique name in `units`. For example:

```json
{"name":"send / lost receipt","status":"failed","proof":"retry.test:42","result":"2 sends","gap":"expected 1","limitations":"","next":"replay with a stable key"}
```

`untested` and `failed` always remain open, even with an empty next step. A terminal row needs a result, proof and empty `next`. A `verified` or inapplicable (`na`) row has no gap; `blocked` and `exhausted` rows require a gap. One unresolved local test prevents global Blocked. All applicable rows verified means Achieved; only blocked gaps means Blocked; an exhausted gap with no open work means Exhausted. At least one applicable case is required. Old rows need status and proof before closing; historical ledgers are not rewritten.

Keep measured `rounds`, `challenge` and `evidence`. Leave `verdict` blank at the first proposed stop. The same agent ranks at least three in-topic directions by impact and risk, then tests at least the top two and every other material lead. Each direction needs its own area and perspective, excluding the last initiative. Retesting one feature with different inputs does not count. Do useful work immediately, update the inventory and rounds, and leave the verdict blank for another fresh pass. Retain the current ticket and tested rows until the next checkpoint. The hook fingerprints submitted area/angle pairs and proofs when work changes, rejecting reuse in later rounds.

To close, set the final verdict and `exploration` with the current ticket, `lastArea`, `lastAngle` and ranked `directions`. Each tested row needs `area`, `angle`, distinct `proof` and an observed `result`. For a lower-ranked immaterial direction, replace proof and result with `skip` explaining why. If the scope is too narrow, report the shortfall rather than inventing tests. The hook enforces the minimum counts and rejects duplicate labels and proof, but cannot verify semantic independence or the truth of observations. Without hooks, apply the same rule manually.

The hook remembers names seen at checkpoints and counts a new evidenced case/status pair once, not edits to prose or rearranged rounds. It checks structure, not truth or cases never recorded. It never copies ledger prose into prompts. A corrected verdict gets one chance to resume with a concrete next step. Two consecutive retries without progress, 12 continuations, or 24 hours without progress release the guard. The adjacent `<id>.stop.json` records the accepted verdict or Partial with reason `stalled`, `cycle` (repeated reversal), `budget` or `expired`; it supersedes claims in the working ledger. Fresh input, cancellation or changed turn identity disarms the hook and records Partial (`new-input`, `cancelled` or `scope-changed`). Pi treats T3's structured RPC child completion messages as wakeups, not new assignments. Native background notifications are custom messages, not user inputs. Pi RPC does not identify the sender separately. Unfamiliar formats count as new input; an exact paste of a T3 completion envelope can look like a child wakeup. Send a stop as its own message or abort the run. Hosts can display intermediate answers before hooks run.

If a sandbox cannot write outside the repository, grant only the ledger directory when starting the host (e.g. `codex --add-dir "$HOME/.code-garden/missions"`), not the executable directory. The runtime and ledgers live under `~/.code-garden/`; remove retained `missions/` yourself when no longer needed. No service or API key is required. Additional turns consume your usual model quota. Skills-only installs never silently change host settings or enable hooks; a fresh session may be required after opting in.

## Install skills only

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

Each `skills/<name>/SKILL.md` works alone. Edit its professional guidance and final evidence section in place. Edit common safeguards in `shared/gardening.md` and the five methods in `shared/<mode>.md`. Edit the four newcomer trials’ common protocol in `shared/cold.md`. The mapping in `scripts/validate.mjs` determines which blocks each skill carries. Garden still delegates; it applies the delivery method to the portfolio.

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
