---
"@ifloom/engine": patch
"@ifloom/react": patch
"@ifloom/cli": patch
---

Added: three things a minigame's states can say. A state in a transition's `to` takes a `when`, so a draw leaves out the ones that don't hold, and `otherwise` names where it goes when none does. An `on` entry takes `blocked`, as a choice does, so an input shows greyed out with its reason (`disabled` on the input in `view.minigame.inputs`). A state takes `ui` hints, in `view.minigame.ui`, typed by `MinigameUi`; the React UI reads `tone` there.
