import { useEffect, useRef, useState } from 'react'
import { buttonVariants } from '../components/ui/button.tsx'
import { useGame } from './context.tsx'
import { Icon } from './icon.tsx'
import { overridable, usePart } from './overrides.tsx'
import { Picture } from './picture.tsx'
import { useWords } from './words.ts'
import type { NoticeView } from '@ifloom/engine'

function NoticeImpl({ notice }: { notice: NoticeView }) {
  const { send } = useGame()
  const words = useWords()
  const card = usePart('notice', 'flex items-start gap-3 rounded-lg border bg-card p-3 shadow-card')
  const image = usePart('notice-image', 'size-10 rounded object-cover')
  const title = usePart('notice-title', 'text-sm font-medium')
  const text = usePart('notice-text', 'text-sm text-muted-foreground')
  const dismiss = usePart('notice-dismiss', buttonVariants({ variant: 'ghost', size: 'icon' }))
  return (
    <div {...card} data-notice={notice.id}>
      {notice.image ? <Picture {...image} src={notice.image} alt="" /> : null}
      <div className="flex-1">
        <p {...title}>{notice.title}</p>
        {notice.text ? <p {...text}>{notice.text}</p> : null}
      </div>
      <button {...dismiss} aria-label={words('dismiss')} onClick={() => send({ type: 'dismiss', id: notice.id })}>
        <Icon name="close" />
      </button>
    </div>
  )
}

/** Renders one notice from `view.notices` as the `notice` part, with its picture, title, text and a button that dismisses it. */
export const Notice = overridable('Notice', NoticeImpl)

/** What tells one notice from another, or from a later one raised under the same id. */
const keyOf = (notice: NoticeView) => JSON.stringify([notice.id, notice.turn, notice.title, notice.text])

/**
 * The unseen notices less those that have had their time on screen. They go one at a time, the newest first, each
 * `timeout` after it came to the top. None goes while the list is pointed at or has the keyboard's focus.
 */
function useTimedNotices(timeout: number | undefined) {
  const { view } = useGame()
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set())
  // Raised to give the top notice its whole time again, once it's let go of.
  const [round, setRound] = useState(0)
  const over = useRef(false)
  const focused = useRef(false)
  const notices = timeout ? view.notices.unseen.filter((notice) => !gone.has(keyOf(notice))) : view.notices.unseen
  const top = notices.length ? keyOf(notices[0]) : undefined
  const count = notices.length
  useEffect(() => {
    // A button that goes with its notice takes the focus and the pointer with it, and neither says it left.
    focused.current = false
    if (!count) over.current = false
    if (!timeout || top === undefined) return
    const timer = setTimeout(() => {
      if (!over.current && !focused.current) setGone((before) => new Set(before).add(top))
    }, timeout)
    return () => clearTimeout(timer)
  }, [timeout, top, count, round])
  const letGo = (held: typeof over) => () => {
    held.current = false
    setRound((n) => n + 1)
  }
  const hold = timeout
    ? {
        onPointerEnter: () => void (over.current = true),
        onPointerLeave: letGo(over),
        onFocus: () => void (focused.current = true),
        onBlur: letGo(focused),
      }
    : {}
  return { notices, hold }
}

function NoticesImpl({ className, limit = 3, timeout }: NoticesProps) {
  const { notices, hold } = useTimedNotices(timeout)
  const words = useWords()
  const [expanded, setExpanded] = useState(false)
  // On a phone the stack collapses to the newest notice, and a button shows the rest.
  const list = usePart('notices', 'flex flex-col gap-2 max-md:[&[data-collapsed]>[data-notice]~[data-notice]]:hidden', className)
  const more = usePart('notices-more', `${buttonVariants({ variant: 'outline', size: 'sm' })} self-end md:hidden`)
  const unseen = notices.slice(0, limit)
  if (!unseen.length) return null
  const hidden = unseen.length - 1
  return (
    <div {...list} {...hold} role="status" data-collapsed={hidden && !expanded ? '' : undefined}>
      {unseen.map((notice) => (
        <Notice key={notice.id} notice={notice} />
      ))}
      {hidden ? (
        <button type="button" {...more} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? words('noticesFewer') : words('noticesMore', { n: hidden })}
        </button>
      ) : null}
    </div>
  )
}

/** Settings for `Notices`. Each is optional. */
export type NoticesProps = {
  /** Classes for the `notices` part. */
  className?: string
  /** The most notices shown at once. 3 if left out. */
  limit?: number
  /**
   * The time the newest notice stays on the page, in milliseconds, before the next has its turn. A notice stays until
   * the player closes it if left out or 0.
   *
   * A notice being pointed at or holding the keyboard's focus stays. One that has gone from the page is still unseen,
   * so `NoticeStrip` counts it.
   */
  timeout?: number
}

/**
 * Renders the unseen notices from `view.notices.unseen`, up to `limit`, as the `notices` part. The default layout puts
 * it in the overlay.
 *
 * On a narrow screen only the first shows, with a `notices-more` button ("+2 more") that shows the rest.
 */
export const Notices = overridable('Notices', NoticesImpl)
