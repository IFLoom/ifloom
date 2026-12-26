---
"@ifloom/cli": patch
---

Fixed: a playtest's numbers for a turn are what the turn left, with what its last command and its end did. They were a command behind, so the last turn's result was never in them. `--from` with no name is refused, where it played from the start.
