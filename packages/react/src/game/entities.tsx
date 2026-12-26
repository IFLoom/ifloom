import type { EntityView } from '@ifloom/engine'
import { useGame } from './context.tsx'
import { ChoiceButton } from './choices.tsx'
import { overridable, usePart } from './overrides.tsx'
import { Picture } from './picture.tsx'

/** An entity's links, a line for each sort: who's at the other end, with the stats on the link in brackets. */
function EntityLinks({ entity }: { entity: EntityView }) {
  const links = usePart('entity-links', 'block text-xs font-normal text-muted-foreground')
  const linkedStat = usePart('entity-link-stat', 'tabular-nums')
  return entity.links
    .filter((link) => link.entries.length)
    .map((link) => (
      <span key={link.id} {...links} data-link={link.id}>
        {link.label}:{' '}
        {link.entries.map((far, index) => (
          <span key={far.ref} data-toward={far.ref}>
            {index ? ', ' : null}
            {far.name}
            {far.stats.length ? <span {...linkedStat}> ({far.stats.map((stat) => `${stat.label.toLowerCase()} ${stat.text}`).join(', ')})</span> : null}
          </span>
        ))}
      </span>
    ))
}

/** The buttons for an entity's actions, or nothing when it has none now. */
function EntityActions({ entity }: { entity: EntityView }) {
  const actions = usePart('entity-actions', 'flex flex-wrap gap-1.5 py-1')
  if (!entity.actions.length) return null
  return (
    <div {...actions}>
      {entity.actions.map((action) => (
        <ChoiceButton key={action.id} choice={action} className="w-auto" />
      ))}
    </div>
  )
}

function EntityCardImpl({ entity, className }: { entity: EntityView; className?: string }) {
  const card = usePart('entity-card', 'flex flex-col gap-1 rounded-xl border bg-card p-3 text-sm text-card-foreground', className)
  const name = usePart('entity-name', 'font-heading font-semibold')
  const image = usePart('entity-image', 'mr-2 inline-block size-8 rounded object-cover align-middle')
  const description = usePart('entity-desc', 'block text-xs font-normal text-muted-foreground')
  const stats = usePart('entity-stats', 'flex flex-wrap gap-x-4 gap-y-1')
  const label = usePart('stat-label', 'inline text-muted-foreground')
  const value = usePart('entity-value', 'ml-1.5 inline font-medium tabular-nums')
  return (
    <section {...card} data-entity={entity.ref} aria-label={entity.name}>
      <h3 {...name}>
        {entity.image ? <Picture {...image} src={entity.image} alt="" /> : null}
        {entity.name}
      </h3>
      {entity.description ? <span {...description}>{entity.description}</span> : null}
      {entity.stats.length ? (
        <dl {...stats}>
          {entity.stats.map((stat) => (
            <div key={stat.key}>
              <dt {...label}>{stat.label}</dt>
              <dd {...value}>{stat.text}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <EntityLinks entity={entity} />
      <EntityActions entity={entity} />
    </section>
  )
}

/**
 * Renders one entity from `view.entities` as a card, with its picture, description, stats, links and a button for each
 * of its actions.
 */
export const EntityCard = overridable('EntityCard', EntityCardImpl)

function EntityTableImpl({ kinds, className }: { kinds?: string[]; className?: string }) {
  const { view } = useGame()
  const list = usePart('entities', 'flex flex-col gap-4 text-sm', className)
  const heading = usePart('entity-heading', 'font-heading font-semibold')
  const table = usePart('entity-table', 'w-full border-collapse')
  const columnsRow = usePart('entity-columns', 'text-left text-xs text-muted-foreground')
  const nameColumn = usePart('entity-column', 'py-1 pr-3 font-normal')
  const column = usePart('entity-column', 'py-1 pl-3 text-right font-normal')
  const row = usePart('entity-row', 'border-t')
  const name = usePart('entity-name', 'py-1 pr-3 font-medium')
  const image = usePart('entity-image', 'mr-2 inline-block size-8 rounded object-cover align-middle')
  const description = usePart('entity-desc', 'block text-xs font-normal text-muted-foreground')
  const value = usePart('entity-value', 'py-1 pl-3 text-right tabular-nums')
  const shown = view.entities.filter((kind) => (!kinds || kinds.includes(kind.id)) && kind.entries.length)
  if (!shown.length) return null
  return (
    <div {...list}>
      {shown.map((kind) => {
        // The columns are every stat any of them shows, in the order they first appear.
        const columns = [...new Map(kind.entries.flatMap((entry) => entry.stats.map((stat) => [stat.key, stat.label] as const)))]
        return (
          <section key={kind.id} className="flex flex-col gap-2" data-kind={kind.id}>
            <h3 {...heading}>{kind.plural}</h3>
            <table {...table}>
              <thead>
                <tr {...columnsRow}>
                  <th {...nameColumn} />
                  {columns.map(([key, label]) => (
                    <th key={key} {...column}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {kind.entries.map((entry) => (
                  <tr key={entry.id} {...row} data-entity={entry.ref}>
                    <td {...name}>
                      {entry.image ? <Picture {...image} src={entry.image} alt="" /> : null}
                      {entry.name}
                      {entry.description ? <span {...description}>{entry.description}</span> : null}
                      <EntityLinks entity={entry} />
                      <EntityActions entity={entry} />
                    </td>
                    {columns.map(([key]) => (
                      <td key={key} {...value}>
                        {entry.stats.find((stat) => stat.key === key)?.text ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
    </div>
  )
}

/**
 * Renders the listed entities in `view.entities` as a table per kind, one row each, with the entity's picture,
 * description, links, stats and actions. It renders nothing when every kind is empty.
 *
 * `kinds` limits it to the kinds given by id, and every listed kind shows if left out.
 */
export const EntityTable = overridable('EntityTable', EntityTableImpl)
