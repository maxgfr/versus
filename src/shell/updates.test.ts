import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type FakePage, fakePage } from './fake-page.ts'

interface Options {
  onNeedRefresh(): void
  onNeedReload?(): void
}
const update = vi.fn(async () => {})
let sw: Options
let registered = false
vi.mock('virtual:pwa-register', () => ({
  registerSW: (o: Options) => {
    sw = o
    registered = true
    return update
  },
}))

let page: FakePage

beforeEach(async () => {
  vi.resetModules()
  update.mockClear()
  registered = false
  page = fakePage()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** The app on screen `path`, with its update check running. */
async function start(path: string) {
  const router = await import('./router.ts')
  router.route(/.*/, () => {})
  router.startRouter(page.app as unknown as HTMLElement)
  router.go(path)
  const { startUpdates } = await import('./updates.ts')
  startUpdates()
  await vi.waitFor(() => expect(registered).toBe(true))
  return router
}

it('installs a new version as soon as the players leave their game', async () => {
  const { go } = await start('/play/chess')
  sw.onNeedRefresh()
  expect(update).not.toHaveBeenCalled()
  go('/')
  expect(update).toHaveBeenCalledTimes(1)
})

it('never reloads the page under a tournament', async () => {
  const { go } = await start('/tournament')
  sw.onNeedRefresh()
  expect(update).not.toHaveBeenCalled()
  go('/')
  expect(update).toHaveBeenCalledTimes(1)
})

it('lets a game finish when another tab installs the new version', async () => {
  const { go } = await start('/play/chess')
  sw.onNeedRefresh()
  // Without this callback, the library reloads the page by itself.
  expect(sw.onNeedReload).toBeTypeOf('function')
  sw.onNeedReload?.()
  expect(location.reload).not.toHaveBeenCalled()
  go('/')
  expect(location.reload).toHaveBeenCalledTimes(1)
  expect(update).not.toHaveBeenCalled()
})
