import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SessionOpts } from './session.ts'
import { type FakeElement, type FakePage, fakePage } from './fake-page.ts'

let played: SessionOpts
vi.mock('./session.ts', () => ({
  Session: class {
    constructor(_: unknown, o: SessionOpts) {
      played = o
    }
    destroy(): void {}
  },
}))

let page: FakePage

beforeEach(() => {
  page = fakePage()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

async function open(): Promise<void> {
  vi.resetModules()
  page.app.replaceChildren()
  const { tournament } = await import('./tournament.ts')
  tournament(page.app as unknown as HTMLElement)
}

const title = () => page.app.querySelector('h1')?.textContent
const button = (start: string): FakeElement => {
  const b = page.app.querySelectorAll('button').find((e) => e.textContent.startsWith(start))
  if (!b) throw new Error(`no button ${start}`)
  return b
}

it('goes on with the same tournament after the page was reloaded', async () => {
  await open()
  button('Start').press()
  const games = page.app.querySelectorAll('li').map((e) => e.textContent)
  button('Play').press()
  await vi.waitFor(() => expect(played).toBeDefined())
  played.onResult?.({ winner: 1 })
  played.onNext?.()
  expect(title()).toBe('Game 2 of 5')

  await open()
  expect(title()).toBe('Game 2 of 5')
  expect(page.app.querySelectorAll('li').map((e) => e.textContent)).toEqual(games)
  expect(page.app.querySelectorAll('.digits').map((e) => e.getAttribute('aria-label'))).toEqual([
    '0',
    '1',
  ])
})

it('goes back from a game to the standings, with its result if there is one', async () => {
  await open()
  button('Start').press()
  button('Play').press()
  await vi.waitFor(() => expect(title()).toBeUndefined())
  played.onBack?.()
  expect(title()).toBe('Game 1 of 5')

  button('Play').press()
  await vi.waitFor(() => expect(title()).toBeUndefined())
  played.onResult?.({ winner: 0 })
  played.onBack?.()
  expect(title()).toBe('Game 2 of 5')
})

it('starts afresh when the saved tournament makes no sense', async () => {
  page.storage.set('versus.cup', JSON.stringify({ games: ['chess', 'gone'], results: [0] }))
  await open()
  expect(title()).toBe('Tournament')
})
