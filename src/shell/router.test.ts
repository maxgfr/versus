import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type FakePage, fakePage } from './fake-page.ts'

let page: FakePage

beforeEach(() => {
  vi.resetModules()
  page = fakePage()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('leaves the spinner and says so when a game cannot be loaded', async () => {
  const { go, route, startRouter } = await import('./router.ts')
  route(/^\/$/, (root) => root.append('home'))
  route(/^\/online\/ABCD$/, (root) => root.append('room'))
  route(/play\/chess$/, async (root) => {
    root.append('spinner')
    await Promise.reject(new TypeError('Failed to fetch dynamically imported module'))
  })
  startRouter(page.app as unknown as HTMLElement)
  go('/play/chess')
  await vi.waitFor(() => expect(location.hash).toBe('#/'))
  expect(page.app.textContent).toMatch(/^home.*could not be loaded/)
  // A game in an online room falls back to the room.
  go('/online/ABCD/play/chess')
  await vi.waitFor(() => expect(location.hash).toBe('#/online/ABCD'))
  expect(page.app.textContent).toMatch(/^room/)
})
