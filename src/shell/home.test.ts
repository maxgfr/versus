import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type FakeElement, fakePage } from './fake-page.ts'

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** How many cards move when one family gives way to all the games. */
async function moving(reducedMotion: boolean): Promise<number> {
  const page = fakePage({ reducedMotion })
  const { home } = await import('./home.ts')
  home(page.app as unknown as HTMLElement)
  const pick = (name: string) => {
    const chips = page.app.querySelectorAll('.chip')
    ;(chips.find((c) => c.textContent.startsWith(name)) as FakeElement).press()
    return page.app.querySelectorAll('.card')
  }
  const dice = pick('Dice').length
  const cards = pick('All')
  expect(cards.length).toBeGreaterThan(dice)
  return cards.filter((c) => c.animations.length > 0).length
}

it('moves the cards into place only for players who did not ask for less motion', async () => {
  expect(await moving(false)).toBeGreaterThan(0)
  vi.resetModules()
  expect(await moving(true)).toBe(0)
})
