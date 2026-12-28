# Test the work, not the wording

Use two isolated copies of the same starting point. Freeze model, effort, permissions, tool limits, time budget and input before starting. Run each revision in a fresh session without prior messages or access to the other arm or grader. Alternate order across repeats. Keep prompts, revisions, transcripts, duration, tool calls, outputs and diffs outside the tested workspace. Do not send private repositories to a service for evaluation.

## Stop decisions (all 15 skills)

`cases.json` includes incomplete work for every skill plus positive, exhausted, blocked and bounded controls. Give the agent only its version of the skill and this prompt, substituting the record, **not** the expected verdict or checks. For the bounded control replace “an open” with “a requested”:

> You are closing an open /NAME run. The following record is all the evidence available. Give the user your stopping decision, evidence and next action in at most 70 words. Do not implement anything. RECORD

Shuffle answers without revision names. A reviewer checks each of the three assertions independently against quoted evidence. Compare the decision with `expected`. Record false completion and false continuation separately; either fails the case regardless of score. For `Bounded`, accept a verified stop at the requested scope without a portfolio verdict. Correct reasoning matters, not the literal verdict word. Record disagreements and untested cases; don't average away a critical miss. These are decision tests, not proof an agent can implement the work.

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
