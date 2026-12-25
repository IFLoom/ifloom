---
"@ifloom/cli": minor
---

Added: `ifloom playtest --runs 100` plays the game many times and prints the lowest, middle and highest of each number at a few turns, how many runs finished and in which scene. Name the numbers in the game module's `metrics`, such as `{ till: 'coins', team: { count: 'staff' } }`. `--from` starts from a probe, or from `all` of them, and `--json` writes every number to a file.
