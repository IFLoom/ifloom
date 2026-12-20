---
"@ifloom/engine": patch
---

Added: `order` on a `variants` block deals its members in the order the set lists them, rather than from a rotation: `'sequence'` stays on the last, so a first-meeting line gives way to the usual one, `'cycle'` starts again, and `'once'` deals each once and then nothing. The content checker reports any other order.
