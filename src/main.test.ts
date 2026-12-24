import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SessionOpts } from './shell/session.ts'
import { type FakePage, fakePage } from './shell/fake-page.ts'

/** The code of a game arrives when the test says so. */
let arrive: () => void = () => {}
vi.mock('./registry.ts', async (original) => ({
  ...(await original<typeof import('./registry.ts')>()),
  loadGame: () => new Promise((done) => (arrive = () => done({ default: () => ({}) }))),
}))

const opened: SessionOpts[] = []
vi.mock('./shell/session.ts', () => ({
  Session: class {
    constructor(_: unknown, o: SessionOpts) {
      opened.push(o)
    }
    destroy(): void {}
  },
}))

let page: FakePage

beforeEach(async () => {
  vi.resetModules()
  opened.length = 0
  page = fakePage()
  Object.assign(page.document, { fonts: { add: () => {} } })
  Object.assign(location, { search: '' })
  vi.stubGlobal(
    'FontFace',
    class {
      load = async () => this
    },
  )
  await import('./main.ts')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const settled = () => new Promise((r) => setTimeout(r, 20))
const loading = () => page.app.querySelector('.loading')

it('does not open a game that was left while it was loading', async () => {
  const { go } = await import('./shell/router.ts')
  go('/play/chess')
  await vi.waitFor(() => expect(loading()).not.toBeNull())
  go('/')
  arrive()
  await settled()
  expect(opened).toHaveLength(0)
  go('/play/chess')
  await vi.waitFor(() => expect(loading()).not.toBeNull())
  arrive()
  await vi.waitFor(() => expect(opened).toHaveLength(1))
})
