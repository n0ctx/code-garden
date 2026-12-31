## What to deliver

Decide from the current request before applying any method below. Preserve explicit limits across restarts and handoffs. Loading a skill automatically is not an instruction to change anything. Use the first matching rule:

1. **Analysis only** if edits are forbidden or the user wants an answer, diagnosis, review, audit, plan, design, report or test result without asking for changes. Investigate and deliver evidence now. “Plan first, wait for approval” means deliver the plan and stop, not ask what to do. No project changes beyond an explicitly requested artifact, no implementation delegation or mission launch.
2. **Implementation** for a direct skill invocation alone, with a target or goal, or with a discovery instruction like “scan”, “find issues” or “全面扫描，找出问题”. Discovery under a named skill includes fixing unless the user specifies an analysis deliverable as above. Requests for changes also count, including “can you fix…?” and “review and fix”. Don't ask whether to report or execute. Investigate, fix confirmed problems and verify now. A plan or findings alone do not finish this work.

Implementation is **bounded** for a specific change or delegated assignment. Verify that outcome, report proof and gaps, then stop. Don't inherit repository-wide targets or start a ledger. Otherwise run the **open mission** across the named area (default: whole repository). An explicit metric replaces the default target, not the coverage requirement. Use one lead skill and one mission even when drawing on other skills.

Example: `/harden scan imports for problems` runs a full pass including fixes; `/harden audit imports` returns findings; `/harden audit imports and fix duplicate retries` fixes and tests retries and reports other findings.

Choose reversible details yourself. Ask only for a required approval or a missing decision or fact you cannot establish safely. Pause only affected work. If the goal already holds, show proof instead of manufacturing a change.
