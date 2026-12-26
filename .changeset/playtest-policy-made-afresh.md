---
"@ifloom/cli": minor
---

Changed: a game module's `policy` is now a function that makes the policy, called afresh for each run: write `policy: () => brave` where you had `policy: brave`, and `policy: explorer` where you had `policy: explorer()`.
