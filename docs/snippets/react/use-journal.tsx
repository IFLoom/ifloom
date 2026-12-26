import { useJournal } from '@ifloom/plugin-journal/react'
import { useGame } from '@ifloom/react'

/** This turn's entries, the weightiest first. */
export function FrontPage() {
  const { view } = useGame()
  const today = (useJournal()?.entries ?? []).filter((entry) => entry.turn === view.turn)
  return (
    <article>
      {today
        .sort((a, b) => b.weight - a.weight)
        .map((entry) => (
          <p key={entry.key}>{entry.text}</p>
        ))}
    </article>
  )
}
