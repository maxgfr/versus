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

const handlers = new Map<string, Set<(d: unknown) => void>>()
/** A friend is always there. */
vi.mock('./core/net/link.ts', () => ({
  Link: class {
    connected = true
    constructor(
      readonly code: string,
      readonly role: string,
    ) {}
    on(type: string, fn: (d: unknown) => void) {
      const set = handlers.get(type) ?? new Set()
      handlers.set(type, set.add(fn))
      return () => set.delete(fn)
    }
    watch = () => () => {}
    send(): void {}
    leave(): void {}
  },
}))

let page: FakePage

beforeEach(async () => {
  vi.resetModules()
  opened.length = 0
  handlers.clear()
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

it('opens an online game with the last round the host sent while it was loading', async () => {
  const { room } = await import('./shell/online.ts')
  const { go } = await import('./shell/router.ts')
  room('ABCD', 'guest')
  go('/online/ABCD')
  const receive = (d: unknown) => handlers.get('round')?.forEach((fn) => fn(d))
  receive({ id: 'chess', seed: 1, difficulty: 'normal', target: 1, options: {} })
  await vi.waitFor(() => expect(loading()).not.toBeNull())
  receive({ id: 'chess', seed: 2, difficulty: 'hard', target: 3, options: {} })
  arrive()
  await vi.waitFor(() => expect(opened).toHaveLength(1))
  expect(opened[0]).toMatchObject({ seed: 2, difficulty: 'hard', target: 3 })
})
