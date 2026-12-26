---
"@ifloom/plugin-journal": minor
---

Added: `@ifloom/plugin-journal`, which writes down what happened and when. Declare the entries in `data.journal.entries` and write one with `journal.write('hired', { who: '$' })`, for a diary, a front page or the notes under a chart. The save keeps the entry's arguments and its date and never its words, so a corrected line reaches the entries already written. `journal.wrote({ tag: 'news', within: 4 })` asks what was written lately, and `JournalList` shows it in the React UI.
