/** What the player can change on the settings page. */
import type { Content } from '@ifloom/engine'

export const settings: Content = {
  // What the player can change on the settings page. `hints` is part of the
  // game (the high street reads it); `textSize` and `pace` only change how the
  // page looks and how fast its clock runs, as `ui.settings` below says.
  settings: [
    { id: 'hints', label: 'Show hints', type: 'toggle', default: true },
    {
      id: 'textSize',
      label: 'Text size',
      type: 'choice',
      affects: 'ui',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'large', label: 'Large' },
      ],
      default: 'normal',
    },
    // How fast quick feet's arrows and the phone's timers run, for a player who needs longer.
    {
      id: 'pace',
      label: 'Timer speed',
      type: 'choice',
      affects: 'ui',
      options: [
        { value: '1', label: 'Normal' },
        { value: '0.5', label: 'Half speed' },
        { value: '0', label: 'No time limit' },
      ],
      default: '1',
    },
  ],
  // The React UI copies `textSize` to <html data-text-size>, which its styles size the page by, and runs the clock at `pace`.
  ui: { settings: { textSize: 'textSize', pace: 'pace' } },
}
