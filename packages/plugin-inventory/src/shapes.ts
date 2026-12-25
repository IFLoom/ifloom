// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"InventoryState"},
  data: {
    "kinds": {"has":{"id":"string"}},
  },
  traits: {
    "inventory/at": {"type":"Placement"},
    "inventory/usable": {"type":"Usable"},
  },
  types: {
    "Holder": {"oneOf":["string",{"is":"player"},{"is":"you"}]},
    "InventoryState": {"has":{"held":{"each":{"each":"number"}}}},
    "Placement": {"oneOf":[{"may":{"player":"number","you":"number"},"each":"number"},{"type":"Holder"}]},
    "Usable": {"has":{"label":"string","effects":{"list":{"type":"Effect"}}},"may":{"keep":"boolean"}},
  },
}
