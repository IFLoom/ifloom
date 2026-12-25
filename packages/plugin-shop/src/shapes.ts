// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"ShopState"},
  traits: {
    "shop/sellable": {"type":"Sellable"},
    "shop/vendor": {"type":"Vendor"},
  },
  types: {
    "DiscountDef": {"has":{"off":"number"},"may":{"count":"number"}},
    "GoodDef": {"has":{"entity":"string"},"may":{"price":{"each":"number"},"stock":{"type":"Stock"},"restock":{"type":"Restock"},"when":{"type":"Condition"},"deliver":{"oneOf":["string",{"is":false}]},"onBuy":{"list":{"type":"Effect"}},"onSell":{"list":{"type":"Effect"}}}},
    "Restock": {"oneOf":[{"is":"day"},{"is":"turn"}]},
    "Sellable": {"has":{"price":{"each":"number"}}},
    "ShopState": {"has":{"stock":{"each":{"each":{"type":"StockRecord"}}}}},
    "Stock": {"oneOf":["number",{"is":"once"},{"is":"unlimited"}]},
    "StockRecord": {"has":{"left":"number","at":"number"}},
    "Vendor": {"has":{"goods":{"list":{"type":"GoodDef"}}},"may":{"blocked":{"list":{"type":"Blocked"}},"buysBack":"number","discounts":{"type":"DiscountDef"},"onBuy":{"list":{"type":"Effect"}},"onSell":{"list":{"type":"Effect"}}}},
  },
}
