import { useRivals } from '@ifloom/plugin-rivals/react'

/** The streets a rival was on last turn, by name. */
export function SeenOn() {
  const moves = useRivals()?.last ?? []
  const streets = moves.flatMap((move) => move.on?.name ?? [])
  return streets.length ? <p>Seen on {streets.join(', ')}</p> : null
}
