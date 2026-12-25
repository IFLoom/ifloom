// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"ShopState"},
  types: {
    "ShopState": {"has":{"stock":{"each":{"each":{"type":"StockRecord"}}}}},
    "StockRecord": {"has":{"left":"number","at":"number"}},
  },
}
