# Working rules for this repository

## One change, one path first (Carverhill, Dec 16 2026, 10:30 PM ET)

Test any new prompt, design, or behavioural change one at a time, behind a preview toggle, on one target use case (the worst-offending or most representative flow). Run repeated A vs. B trials against the current baseline. Scale the change out to other use cases, and run the full suite, only after it clearly beats the baseline on pass rate and issue count.

Never bundle a behavioural or prompt experiment into a multi-bug fix release. Isolated bug fixes can still ship together when they don't touch the same behaviour.
