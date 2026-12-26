// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"ProjectsState"},
  data: {
    "projects": {"type":"ProjectDef"},
  },
  types: {
    "ProjectDef": {"has":{"id":"string","name":"string","turns":{"type":"Amount"}},"may":{"description":"string","image":"string","on":{"oneOf":["string",{"type":"Select"}]},"who":{"type":"ProjectPeople"},"when":{"type":"Condition"},"blocked":{"list":{"type":"Blocked"}},"cost":{"type":"ActionCost"},"chance":{"type":"Amount"},"starts":{"list":{"type":"Effect"}},"done":{"list":{"type":"Effect"}},"failed":{"list":{"type":"Effect"}}}},
    "ProjectPeople": {"may":{"of":"string","tag":"string","trait":"string","linked":{"oneOf":[{"has":{"link":"string","of":"string"}},{"has":{"link":"string","toward":"string"}}]},"where":{"type":"Condition"},"as":"string","highest":{"type":"Amount"},"lowest":{"type":"Amount"},"take":{"type":"Amount"},"min":{"type":"Amount"},"max":{"type":"Amount"}}},
    "ProjectsState": {"has":{"plan":{"oneOf":["null",{"has":{"project":"string","who":{"list":"string"}},"may":{"on":"string"}}]},"running":{"list":{"type":"RunningProject"}},"started":"number","ended":{"list":{"has":{"project":"string","done":"number","failed":"number"},"may":{"on":"string"}}}},"may":{"asked":{"list":"string"}}},
    "RunningProject": {"has":{"n":"number","project":"string","who":{"list":"string"},"turns":"number","left":"number","chance":{"oneOf":["null","number"]}},"may":{"on":"string"}},
  },
}
