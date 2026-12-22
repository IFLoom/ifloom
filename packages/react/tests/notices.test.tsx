// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRunner, loadGame, startingState } from '@ifloom/engine'
import { GameShell, Notices, Scene } from '../src/index.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function show(timeout?: number) {
  const { game } = loadGame([{ name: 'post', actions: ['Post', 'Milk', 'Rain'].map((title) => ({ id: title, effects: [{ notify: title }] })) }], {
    id: 'post',
    title: 'Post',
  })
  const runner = createRunner(game, startingState(game))
  const Layout = () => (
    <>
      <Scene />
      <Notices timeout={timeout} />
    </>
  )
  render(<GameShell runner={runner} layout={Layout} />)
  return { runner, raise: (id: string) => act(() => void runner.apply({ type: 'action', id })) }
}

const shown = () => [...document.querySelectorAll('[data-part="notice-title"]')].map((title) => title.textContent)
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('Notices with a timeout', () => {
  it('keeps a notice until it is closed with none', () => {
    const { raise } = show()
    raise('Post')
    wait(600_000)
    expect(shown()).toEqual(['Post'])
  })

  it('takes them off the page one at a time, the newest first, and leaves the state alone', () => {
    const { runner, raise } = show(5000)
    raise('Post')
    raise('Milk')
    expect(shown()).toEqual(['Milk', 'Post'])
    wait(5000)
    expect(shown()).toEqual(['Post'])
    wait(5000)
    expect(shown()).toEqual([])
    expect(runner.view().notices.unseen).toHaveLength(2)
    raise('Rain')
    expect(shown()).toEqual(['Rain'])
  })

  it('holds while the list is pointed at or focused, then gives the notice its whole time again', () => {
    const { raise } = show(5000)
    raise('Post')
    const list = document.querySelector('[data-part="notices"]')!
    fireEvent.pointerEnter(list)
    wait(60_000)
    expect(shown()).toEqual(['Post'])
    fireEvent.pointerLeave(list)
    wait(4000)
    expect(shown()).toEqual(['Post'])
    act(() => screen.getByRole('button', { name: 'Dismiss' }).focus())
    wait(60_000)
    expect(shown()).toEqual(['Post'])
    act(() => screen.getByRole('button', { name: 'Dismiss' }).blur())
    wait(5000)
    expect(shown()).toEqual([])
  })

  it('goes on to the next when one is closed, with nothing left holding it', () => {
    const { raise } = show(5000)
    raise('Post')
    raise('Milk')
    const close = screen.getAllByRole('button', { name: 'Dismiss' })[0]
    act(() => close.focus())
    act(() => void fireEvent.click(close))
    expect(shown()).toEqual(['Post'])
    wait(5000)
    expect(shown()).toEqual([])
  })
})
