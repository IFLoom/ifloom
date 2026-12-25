---
"@ifloom/engine": minor
---

Added: the content checker reports a name in a lock's `deny`, `except` or `effect` that matches nothing, such as `'jbs/*'` for `'jobs/*'`. Before, the lock never stopped anything and nothing said why. It also reports a value asked with the wrong arguments, in a condition, an amount or a `{{token}}`. `defineCalls` takes `values` for that, each with its arguments. A plugin or rules that pass `calls` must now declare their values too: `values: { stamps: { card: arg.string() } }`, or `{}` for a value that takes none.
