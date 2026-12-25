// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"JobsState"},
  types: {
    "HeldJob": {"has":{"rank":"number","shifts":"number","missed":"number","hiredOn":"number","lastWorked":{"oneOf":["null","number"]}}},
    "JobsState": {"has":{"held":{"each":{"type":"HeldJob"}},"fired":{"each":"number"}}},
  },
}
