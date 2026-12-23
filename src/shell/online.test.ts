import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type FakeElement, type FakePage, fakePage } from './fake-page.ts'

/** The other phone, as this one's link sees it. */
class FakeLink {
  static last: FakeLink
  connected = true
  handlers = new Map<string, Set<(d: unknown) => void>>()
  sent: string[] = []
  constructor(
    readonly code: string,
    readonly role: string,
  ) {
    FakeLink.last = this
  }
  on(type: string, fn: (d: unknown) => void) {
    const set = this.handlers.get(type) ?? new Set()
    this.handlers.set(type, set.add(fn))
    return () => set.delete(fn)
  }
  watch() {
    return () => {}
  }
  send(type: string) {
    this.sent.push(type)
  }
  leave() {}
  receive(type: string, d?: unknown) {
    for (const fn of this.handlers.get(type) ?? []) fn(d)
  }
}
vi.mock('../core/net/link.ts', () => ({ Link: FakeLink, newCode: () => 'ABCD' }))

let page: FakePage

beforeEach(async () => {
  vi.resetModules()
  page = fakePage()
  const router = await import('./router.ts')
  const online = await import('./online.ts')
  router.route(/^\/online\/([A-Z]{4})$/, (root, code) => online.roomScreen(root, code ?? ''))
  router.route(/^\/online$/, (root) => online.lobby(root))
  router.route(/.*/, () => {})
  router.startRouter(page.app as unknown as HTMLElement)
  online.room('ABCD', 'host')
  router.go('/online/ABCD')
})

afterEach(() => {
  page.app.replaceChildren()
  vi.unstubAllGlobals()
})

const toast = () => page.app.querySelector('.toast')?.textContent
const button = (name: string): FakeElement => {
  const b = page.app.querySelectorAll('button').find((e) => e.textContent === name)
  if (!b) throw new Error(`no button ${name}`)
  return b
}

it('offers the way back into the room after leaving it', async () => {
  button('Leave').press()
  button('Leave room').press()
  await vi.waitFor(() => expect(location.hash).toBe('#/online'))
  await vi.waitFor(() => expect(toast()).toContain('You left room ABCD.'))
  button('Rejoin').press()
  expect(location.hash).toBe('#/online/ABCD')
})

it('says which game the friend picked', () => {
  FakeLink.last.receive('pick', { id: 'chess' })
  expect(location.hash).toBe('#/online/ABCD/play/chess')
  expect(toast()).toBe('Your friend picked Chess.')
})
