/**
 * Minigames in the React UI: `useMinigame` for the one being played, and
 * `MinigameCard`, the basic card that draws it.
 */
import { useEffect } from 'react'
import { startMinigameKeys } from '@ifloom/browser'
import type { Command, MinigameInput, MinigameView, Runner } from '@ifloom/engine'
import { buttonVariants } from '../components/ui/button.tsx'
import { useGame } from './context.tsx'
import { overridable, usePart } from './overrides.tsx'
import { cn } from '../lib/utils.ts'
import { useWords } from './words.ts'

/** The running minigame and its `send`, which `useMinigame` returns. */
export type MinigameControls = {
  /** The running minigame, `view.minigame`, or `null` when none runs. */
  minigame: MinigameView | null
  /** Presses one of the minigame's inputs by id, and returns the runner's result so a caller can show a refusal. */
  send: (input: string) => ReturnType<Runner['apply']>
}

/**
 * Returns the running minigame and a `send` for its inputs from the running game, re-rendering with each new view.
 * With `keys: true` it also maps the keyboard to the inputs, as `MinigameCard` does.
 *
 * The minigame's timer runs on the game's clock, which `GameProvider` starts.
 */
export function useMinigame({ keys = false }: { keys?: boolean } = {}): MinigameControls {
  const { view, runner } = useGame()
  const minigame = view.minigame
  const send = (input: string) => runner.apply({ type: 'minigame', input } satisfies Command)
  const playing = minigame !== null
  // Before the game's hotkeys, which skip a key this takes.
  useEffect(() => (keys && playing ? startMinigameKeys(runner) : undefined), [keys, playing, runner])
  return { minigame, send }
}

/** One input's button, with the reason under its words while it's refused. */
function InputButton({ input, onPress }: { input: MinigameInput; onPress: () => void }) {
  const button = usePart(
    'minigame-input',
    cn(buttonVariants({ variant: input.disabled ? 'outline' : 'secondary' }), input.disabled && 'h-auto flex-col gap-0.5 py-2'),
  )
  const reason = usePart('choice-reason', 'text-xs font-normal text-muted-foreground')
  return (
    <button type="button" {...button} disabled={Boolean(input.disabled)} data-input={input.id} onClick={onPress}>
      {input.label}
      {input.disabled ? <span {...reason}>{input.disabled}</span> : null}
    </button>
  )
}

function MinigameCardImpl({ className }: { className?: string }) {
  const { minigame, send } = useMinigame({ keys: true })
  const words = useWords()
  const panel = usePart('minigame', 'flex flex-col gap-4', className)
  const title = usePart('minigame-title', 'font-heading text-scene-title font-semibold')
  const stateText = usePart('minigame-state', 'text-lg leading-prose')
  const timer = usePart(
    'minigame-timer',
    'h-2 overflow-hidden rounded-full bg-muted [&>span]:block [&>span]:h-full [&>span]:origin-left [&>span]:bg-primary [&>span]:transition-transform [&>span]:duration-100 [&>span]:ease-linear',
  )
  const inputs = usePart('minigame-inputs', 'flex flex-wrap gap-2')
  if (!minigame) return null
  const { timeLeft, timeTotal } = minigame
  const share = timeLeft !== null && timeTotal ? Math.max(0, Math.min(1, timeLeft / timeTotal)) : null
  return (
    <section {...panel} data-minigame={minigame.id} data-state={minigame.state} data-tone={minigame.ui?.tone}>
      {minigame.title ? <h2 {...title}>{minigame.title}</h2> : null}
      {minigame.label ? (
        <p {...stateText} aria-live="polite">
          {minigame.label}
        </p>
      ) : null}
      {share !== null ? (
        <div {...timer} role="progressbar" aria-label={words('timeLeft')} aria-valuemin={0} aria-valuemax={timeTotal!} aria-valuenow={timeLeft!}>
          <span style={{ transform: `scaleX(${share})` }} />
        </div>
      ) : null}
      {minigame.inputs.length ? (
        <div {...inputs}>
          {/* Each input's words come with it, from the game's `minigame.<input>` strings. */}
          {minigame.inputs.map((input) => (
            <InputButton key={input.id} input={input} onPress={() => send(input.id)} />
          ))}
        </div>
      ) : null}
    </section>
  )
}

/**
 * Renders the running minigame from `view.minigame` as the `minigame` part, with its title, its words, its timer's
 * bar and a button for each live input. `Scene` renders it in place of the scene.
 *
 * An input its `blocked` refuses is greyed out with its reason.
 *
 * The keyboard presses inputs too, by the minigame's `keys`, else the arrow keys and space.
 */
export const MinigameCard = overridable('MinigameCard', MinigameCardImpl)
