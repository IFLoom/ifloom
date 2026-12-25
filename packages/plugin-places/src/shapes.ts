// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"PlacesState"},
  traits: {
    "places/lies": {"type":"Lies"},
    "places/location": {"type":"Place"},
  },
  types: {
    "Arrival": {"has":{"effects":{"list":{"type":"Effect"}}},"may":{"when":{"type":"Condition"}}},
    "Lies": {"oneOf":["string",{"has":{"at":"string"},"may":{"count":"number","when":{"type":"Condition"},"onFind":{"list":{"type":"Effect"}},"onPickUp":{"list":{"type":"Effect"}}}}]},
    "Place": {"has":{"exits":{"list":"string"},"body":{"list":{"type":"Block"}}},"may":{"parent":"string","picture":{"type":"PictureDef"},"blocked":{"list":{"type":"Blocked"}},"actions":{"list":{"type":"ButtonDef"}},"audio":{"each":{"oneOf":["null","string"]}},"ui":{"each":"any"},"arrive":{"type":"Arrival"}}},
    "PlacesState": {"has":{"at":{"oneOf":["null","string"]},"floor":{"each":{"each":"number"}},"found":{"list":"string"}}},
  },
}
