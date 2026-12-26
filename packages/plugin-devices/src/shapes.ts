// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"DevicesState"},
  data: {
    "apps": {"type":"AppDef"},
    "devices": {"type":"DeviceDef"},
  },
  types: {
    "AppDef": {"has":{"id":"string","name":"string","icon":"string","on":"string","sections":{"list":{"type":"Section"}}},"may":{"when":{"type":"Condition"},"blocked":{"list":{"type":"Blocked"}},"badge":{"oneOf":[{"has":{"when":{"type":"Condition"}}},{"type":"Amount"}]}}},
    "DeviceDef": {"has":{"id":"string","name":"string"},"may":{"frame":"string","sidebar":"boolean","wallpaper":"string"}},
    "DevicesState": {"has":{"shown":{"each":{"oneOf":["null","string"]}}}},
    "Section": {"oneOf":[{"has":{"actions":{"list":{"type":"ActionDef"}}}},{"has":{"blocks":{"list":{"type":"Block"}}}},{"has":{"contacts":{"is":true}}},{"has":{"panel":"string"},"may":{"with":{"each":"any"}}},{"has":{"plugin":"string"},"may":{"with":{"each":"any"}}},{"has":{"things":{"has":{"of":"string"},"may":{"where":{"type":"Condition"}}}}}]},
  },
}
