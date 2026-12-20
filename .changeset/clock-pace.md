---
"@ifloom/browser": patch
"@ifloom/react": patch
---

Added: `startClock(runner, { pace })` runs the game's timers and minigames at a share of real time, `0.5` for half speed and `0` to stop them, read at each tick when it's a function. The React UI's `ui.settings.pace` names a ui choice setting of numbers it reads it from, so a game can offer a timer-speed setting for players who need longer. The showcase has one.
