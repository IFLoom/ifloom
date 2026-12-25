/**
 * What a button is once it's rendered: the shapes `screen` makes, and that the beats, the entities' view and the plugins
 * carry. Types only, so a feature can name them.
 */
import type { ChoiceUi, Ui } from './features/ui.ts'
import type { Command } from './types.ts'

/**
 * The cost of a choice or action, shown on its button before the player presses it. It lists costs only, since a payout
 * printed on a choice tells the player which one is right.
 */
export type Price = {
  /** The stats the price spends, in the order the button lists them, each with its amount and its words in `text`. */
  stats?: { id: string; amount: number; text: string }[]
  /** The plugins' words for what else it costs, such as "until evening". */
  notes?: string[]
  /**
   * The whole price as one line for the player, such as `2 coins · until evening`. It joins each stat's `text`, then the
   * notes, with the `priceSeparator` string.
   */
  text: string
}

/**
 * A choice or action ready to render as a button, in `view.scene.choices`, `view.actions` or a plugin's view. A UI sends
 * its `command` when the player presses it.
 */
export type RenderedChoice = {
  /** The choice's or action's id. */
  id: string
  /** The button's label, with tokens filled. */
  label: string
  /** The button's price for this state, with its words in `text`. Left out when it's free. */
  price?: Price
  /** The reason the player can't press the button now, in the player's words. Left out when they can. */
  disabled?: string
  /** The choice's or action's tags, for a UI to style or filter it by. */
  tags?: string[]
  /** The warning that the choice or action can't be undone, for a UI to show on its button. */
  irreversible?: string
  /** The choice's or action's `ui` hints, unchanged from content. Left out with none, and typed by `ChoiceUi`. */
  ui?: Ui<ChoiceUi>
  /**
   * The reason a plugin's guard gives for refusing the button softly, such as running past dawn. The player can press
   * it, but the reducer refuses it, so a UI shows the warning instead.
   */
  warning?: string
  /** The command a UI sends when the player presses the button, as `runner.apply(choice.command)`. */
  command: Command
  /**
   * The id of the decision a scene's choice is offered at, so a UI can style it apart from the choices that end a scene.
   *
   * It's left out for an ending choice and an action.
   */
  decision?: string
}
