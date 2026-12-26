---
"@ifloom/plugin-projects": minor
---

Added: `@ifloom/plugin-projects`, for work that takes people and time and may not come off, such as a market stall, a refit or an expedition. Declare each in `data.projects.projects` with who can go, what it costs, how many turns it takes and its chance. The player plans one, sees the chance change as they choose people, and starts it. Those sent are busy until it ends, then `done` or `failed` runs. `ProjectBoard` shows it all in the React UI, or only what's planned and under way with `offers={false}`.
