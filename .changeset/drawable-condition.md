---
"@ifloom/engine": patch
---

Added: the `drawable` condition, `{ drawable: 'cafe' }`, holds while a `{ scene: { from: 'cafe' } }` draw would find a scene, so an action that draws from a set can be offered, or refused with `blocked`, only while something is left to draw.
