---
"@ifloom/plugin-rivals": minor
---

Added: `@ifloom/plugin-rivals`, for entities that take a turn of their own, such as the café across the road. Put `rivals.rival({ moves: ['poach', 'refit'] })` in an entity's `traits`, and declare the moves in `data.rivals.moves`, each with a `score` for how much a rival wants it. As a turn ends each rival makes one, drawn by score or always the best. The player hears of the moves whose `visible` holds, and `RivalList` shows them in the React UI.
