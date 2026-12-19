---
"@ifloom/plugin-achievements": patch
---

Added: a New Game+ carries the achievements earned before, and the `achievements/carried` condition (`achievements.carried('regular')`) holds for each one, so a second run can give a perk for what the first earned. The save keeps them in `AchievementsState.carried`.
