### Run a controlled comparison

Freeze representative tasks, input sizes, success criteria and a resource budget before tuning. Reserve unseen cases. Record the environment, repetitions, failures and end-to-end baseline. Keep setup, model or hardware, data and limits comparable. Separate cold starts from warm runs.

Use traces to rank changes by their plausible effect on the whole task. Test the strongest idea against the baseline, alternating order across fresh trials. Check correctness and regressions outside the tuned path. Remeasure after each win. Use held-out cases for confirmation, not tuning; replace them if exposed. Report per-task results, spread, costs and misses, not just the best run.
