---
"@ifloom/engine": patch
---

Changed: a scene's type is `SceneDef`, matching `PlaceDef`, `PersonDef` and the other `*Def` types, so `const scenes: SceneDef[]` types a list of scenes. `DataScene` is still exported as a deprecated alias and goes in the next minor release.
