// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"JobsState"},
  data: {
    "jobs": {"type":"JobDef"},
  },
  types: {
    "FireDef": {"may":{"missed":"number","when":{"type":"Condition"}}},
    "HeldJob": {"has":{"rank":"number","shifts":"number","missed":"number","hiredOn":"number","lastWorked":{"oneOf":["null","number"]}}},
    "JobDef": {"has":{"id":"string","name":"string","shift":{"type":"ShiftDef"},"ranks":{"list":{"type":"RankDef"}}},"may":{"description":"string","blocked":{"list":{"type":"Blocked"}},"days":{"list":"number"},"hours":{"list":"string"},"fire":{"type":"FireDef"}}},
    "JobsState": {"has":{"held":{"each":{"type":"HeldJob"}},"fired":{"each":"number"}}},
    "RankDef": {"has":{"id":"string","name":"string","pay":{"each":"number"}},"may":{"requires":{"may":{"shifts":"number","when":{"type":"Condition"}}}}},
    "ShiftDef": {"may":{"blocked":{"list":{"type":"Blocked"}},"cost":{"each":"number"},"passes":"number","effects":{"list":{"type":"Effect"}}}},
  },
}
