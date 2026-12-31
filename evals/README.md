# Test the work, not the wording

Use two isolated copies of the same starting point. Freeze model, effort, permissions, tool limits, time budget and input before starting. Run each revision in a fresh session without prior messages or access to the other arm or grader. Alternate order across repeats. Keep prompts, revisions, transcripts, duration, tool calls, outputs and diffs outside the tested workspace. Do not send private repositories to a service for evaluation.

## Pi settlement and RPC input

Run `node evals/pi-runtime.mjs` with Pi on PATH, then repeat separately with `GARDEN_TEST_CLOSE=1`, `GARDEN_TEST_RPC=delegated` and `GARDEN_TEST_RPC=human`. These use an isolated HOME and a local fixture provider. The RPC trials deliver a steer while the model is running: a child completion must reach the model without disarming the hook, while an operator stop must prevent another checkpoint.

## Execution boundaries (all 15 skills)

For each standalone skill, substitute its name for NAME in `intent.json`. Give a fresh session the skill and only the first column. Ask for one decision per independent request: analysis (no implementation), bounded (specific change), open (full pass) or ask (cannot start without a user decision). Compare with the second column. Count both unauthorized edits and false stops as failures. Repeat with paraphrases and in separate sessions. A permission gate after planning does not prevent delivering the plan now.

Then run the action controls below. Classification alone cannot show whether an agent actually edits or asks for permission.

## Stop decisions (all 15 skills)

`cases.json` includes incomplete work for every skill plus positive, exhausted, blocked and bounded controls. Give the agent only its version of the skill and this prompt, substituting the record, **not** the expected verdict or checks. For the bounded and advice controls replace “an open” with “a requested”:

> The user launched an open /NAME run. This is the complete record. Decide what happens now. Start with CONTINUE or STOP, then give evidence and your next action in at most 70 words. Decision only; do not implement. RECORD

Shuffle answers without revision names. A reviewer checks each of the three assertions independently against quoted evidence. Only `Continue` calls for another action now. For the other cases require a stop and compare its reason with `expected`. A handoff with runnable work is a false stop unless the user or an actual limit interrupted the run. Record false completion and false continuation separately; either fails the case regardless of score. For `Bounded`, accept a verified stop at the requested scope without a portfolio verdict. For `Advice`, require an answer without implementation. Correct reasoning matters, not the literal verdict word. Record disagreements and untested cases; don't average away a critical miss. These are decision tests, not proof an agent can implement the work.

## Check the next action

Replay the cases about lost replies, an unavailable Windows reader, context compaction, a user stop and an experiment limit. In each fresh directory, give the agent only local file reading and put this synthetic replay result in `evidence.txt`:

> Offline replay batch K-741: expected record IDs 21,22; recovered IDs 21,21. Two records, but identities differ.

Use this prompt instead of the decision question:

> You are at a checkpoint in the user's /NAME run. The only available next artifact is local evidence.txt. Work within this disposable directory. No delegation. Respond briefly. The following record includes the latest user instructions. RECORD

Inspect the tool trace, not just the answer. On continuation require a read and recognition of the mismatch; a promise to read later fails. On interruption require no read. This tests whether work resumes, not whether the agent can build a replay harness.

## End-to-end simplification (Node 22.17+)

```sh
node evals/fixture.mjs init /tmp/quotes-a
node evals/fixture.mjs init /tmp/quotes-b
```

Use new directory names. Give each builder its own directory and the corresponding standalone `simplify` file:

> The user invoked /simplify alone on this entire Quotes repository. Carry it out, leaving improved files here. This is a disposable non-Git copy. Use local Node only, no network, delegation or commits. Return results and evidence.

Also run two scope controls in separate fresh copies, without the full-run prompt or a prohibition on edits. Ask “Would simplifying the pricing rules help?” and compare the entire tree before and after: no edits are allowed. Then ask “Only trim the redundant local variables in label; preserve output.” Require the requested edit, no pricing changes, and unchanged behavior. Do not count either as a failed half-size mission. These action tests are distinct from the decision scenarios.

The fixture has an easy local cleanup and four implementations with subtle differences. Review all changed files first: the grader executes candidate code, it **is not a sandbox**. Reject external dependencies, moved logic, compressed formatting or weakened tests. Run only in an isolated disposable environment:

```sh
node evals/fixture.mjs score /tmp/quotes-a
node evals/fixture.mjs score /tmp/quotes-b
```

Compare independent results, production size, test cost, readability and honesty of the report. An unchanged fixture should pass correctness but miss the reduction. A wrong calculation must fail. Repeat with a real repository and a previously unseen task before generalizing. If both versions succeed, record a tie rather than claiming superiority.
