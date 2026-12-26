// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"JournalState"},
  data: {
    "entries": {"type":"JournalEntryDef"},
    "tags": {"type":"JournalTagDef"},
  },
  types: {
    "JournalEntryDef": {"has":{"id":"string","text":"string"},"may":{"title":"string","args":{"list":"string"},"tag":"string","weight":"number","image":"string"}},
    "JournalState": {"has":{"written":{"list":{"type":"WrittenEntry"}},"dropped":{"each":"number"}}},
    "JournalTagDef": {"has":{"id":"string","name":"string"},"may":{"keep":"number"}},
    "WrittenEntry": {"has":{"n":"number","entry":"string","turn":"number"},"may":{"day":"number","period":"string","with":{"each":{"oneOf":["number","string"]}},"names":{"each":"string"}}},
  },
}
