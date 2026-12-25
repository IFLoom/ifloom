// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"UnlocksState"},
  types: {
    "CheatUse": {"has":{"cheat":"string","turn":"number"}},
    "UnlocksState": {"has":{"unlocked":{"list":"string"},"cheated":{"list":{"type":"CheatUse"}}}},
  },
}
