import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Game, GameContext, Result } from '../core/game.ts'
import type { Link } from '../core/net/link.ts'
import type { GameMeta } from '../registry.ts'
import { type FakeElement, type FakePage, fakePage } from './fake-page.ts'
import type { Session, SessionOpts } from './session.ts'

/** A game that only counts what the shell gives it. */
class Counter implements Game {
  result: Result | null = null
  steps = 0
  presses = 0
  ctx!: GameContext
  init(ctx: GameContext): void {
    this.ctx = ctx
  }
  update(): void {
    this.steps++
    this.presses += this.ctx.input.player(0).downs.length
  }
  render(): void {}
  snapshot(): unknown {
    return {}
  }
  restore(): void {}
  destroy(): void {}
}

const meta: GameMeta = {
  id: 'counter',
  name: 'Counter',
  family: 'reflex',
  glyph: '1',
  rules: 'Count.',
  online: true,
  upright: false,
  teams: false,
  ai: true,
}

let page: FakePage
let session: Session | null = null
let game: Counter

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  page = fakePage()
})

afterEach(() => {
  session?.destroy()
  session = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function open(o: Partial<SessionOpts> = {}): Promise<Session> {
  const mod = await import('./session.ts')
  session = new mod.Session(page.app as unknown as HTMLElement, {
    meta,
    factory: () => (game = new Counter()),
    mode: '2p',
    link: null,
    onExit: () => {},
    ...o,
  })
  return session
}

const button = (name: string): FakeElement => {
  const b = page.app
    .querySelectorAll('button')
    .find((e) => e.textContent === name || e.getAttribute('aria-label') === name)
  if (!b) throw new Error(`no button ${name}`)
  return b
}

function bothReady(): void {
  for (const b of page.app.querySelectorAll('.ready-btn')) b.press()
}

const count = () => page.app.querySelector('.count')?.textContent

it('waits for the players when the phone goes to the background during the countdown', async () => {
  await open()
  bothReady()
  await page.pass(700)
  expect(count()).toBe('22')
  page.hide(true)
  await page.pass(5000)
  page.hide(false)
  await page.pass(500)
  expect(game.steps).toBe(0)
  button('Resume').press()
  // The count starts over: nobody has a finger on the glass yet.
  await page.pass(200)
  expect(count()).toBe('33')
  expect(game.steps).toBe(0)
  await page.pass(3000)
  expect(game.steps).toBeGreaterThan(0)
})

it('does not count the taps made before GO', async () => {
  await open()
  bothReady()
  await page.pass(700)
  const canvas = page.app.querySelector('canvas') as FakeElement
  const touch = (type: string, pointerId: number) =>
    canvas.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), {
        pointerId,
        clientX: 200,
        clientY: 700,
      }),
    )
  for (let id = 1; id <= 6; id++) {
    touch('pointerdown', id)
    touch('pointerup', id)
  }
  // This finger stays down: it is pressing when the game starts.
  touch('pointerdown', 7)
  await page.pass(3000)
  expect(game.steps).toBeGreaterThan(0)
  expect(game.presses).toBe(1)
})

/** The link to the other phone: what was sent, and a way to receive. */
function fakeLink(role: 'host' | 'guest') {
  const handlers = new Map<string, (d: unknown) => void>()
  const sent: string[] = []
  const link = {
    code: 'ABCD',
    role,
    connected: true,
    relayed: false,
    send: (type: string) => void sent.push(type),
    on: (type: string, fn: (d: unknown) => void) => {
      handlers.set(type, fn)
      return () => handlers.delete(type)
    },
    watch: () => () => {},
  }
  return {
    link: link as unknown as Link,
    sent,
    receive: (type: string, d?: unknown) => handlers.get(type)?.(d),
  }
}

it('tells the friend when the Back button leaves an online game', async () => {
  const { link, sent } = fakeLink('guest')
  location.hash = '#/online/ABCD/play/counter'
  await open({ mode: 'online', link })
  expect(sent).not.toContain('quit')
  location.hash = '#/online/ABCD'
  page.window.dispatchEvent(new Event('popstate'))
  expect(sent.filter((t) => t === 'quit')).toHaveLength(1)
})

it('keeps the names saved on this phone out of an online game', async () => {
  const { link, receive } = fakeLink('host')
  const messages: unknown[] = []
  link.send = (...m) => void messages.push(m)
  const { store } = await import('../core/store.ts')
  store.settings.names = ['Zoe', 'Max']
  // What many games do: the host writes the text, and both phones show it.
  class Announcer extends Counter {
    override snapshot(): unknown {
      return { text: `${this.ctx.names[0]} takes the round` }
    }
  }
  await open({ mode: 'online', link, factory: () => (game = new Announcer()) })
  bothReady()
  receive('ready')
  await page.pass(3000)
  expect(JSON.stringify(messages)).toContain('Red takes the round')
  expect(JSON.stringify(messages)).not.toMatch(/Zoe|Max/)
})

/** The game at its own address, one step after the home screen. */
async function openAtItsAddress(
  o: Partial<SessionOpts> = {},
): Promise<{ back: () => void; exits: () => number }> {
  const { route, startRouter } = await import('./router.ts')
  let exits = 0
  route(/^\/$/, (root) => root.append('home'))
  route(/^\/play\/counter$/, async () => {
    const s = await open({ onExit: () => exits++, ...o })
    return () => {
      s.destroy()
      session = null
    }
  })
  location.hash = '#/play/counter'
  startRouter(page.app as unknown as HTMLElement)
  await page.pass(100)
  return {
    back: () => {
      location.hash = '#/'
      page.window.dispatchEvent(new Event('popstate'))
      page.window.dispatchEvent(new Event('hashchange'))
    },
    exits: () => exits,
  }
}

it('asks before the Back button leaves a game in progress', async () => {
  const { back, exits } = await openAtItsAddress()
  bothReady()
  await page.pass(3000)
  const steps = game.steps
  expect(steps).toBeGreaterThan(0)
  back()
  expect(location.hash).toBe('#/play/counter')
  expect(page.app.querySelector('.pause-card')?.textContent).toContain('Quit this game?')
  // Asked again, it still waits for an answer.
  back()
  expect(location.hash).toBe('#/play/counter')
  await page.pass(200)
  expect(game.steps).toBe(steps)
  button('Resume').press()
  await page.pass(200)
  expect(game.steps).toBeGreaterThan(steps)
  back()
  button('Quit game').press()
  expect(exits()).toBe(1)
})

it('leaves at once with the Back button when no game is in progress', async () => {
  const { back } = await openAtItsAddress()
  back()
  await page.pass(100)
  expect(location.hash).toBe('#/')
  expect(page.app.textContent).toBe('home')
})

it('shows the standings with the Back button, before and after a tournament game', async () => {
  let shown = 0
  const { back } = await openAtItsAddress({ onBack: () => shown++ })
  back()
  expect(shown).toBe(1)
  expect(location.hash).toBe('#/play/counter')
  bothReady()
  await page.pass(3000)
  back()
  expect(shown).toBe(1)
  button('Resume').press()
  game.result = { winner: 0 }
  await page.pass(3000)
  back()
  expect(shown).toBe(2)
  expect(location.hash).toBe('#/play/counter')
})

it('leaves at once with the Back button from the result screen', async () => {
  const { back } = await openAtItsAddress()
  bothReady()
  await page.pass(3000)
  game.result = { winner: 0 }
  await page.pass(100)
  back()
  await page.pass(100)
  expect(location.hash).toBe('#/')
  expect(page.app.textContent).toBe('home')
})

it('pauses and resumes with Escape, the keyboard kept in the pause panel', async () => {
  await open()
  bothReady()
  await page.pass(3000)
  page.key('Escape')
  const card = page.app.querySelector('.pause-card')
  expect(card).not.toBeNull()
  expect(page.document.activeElement).toBe(card)
  expect(button('Pause').inert).toBe(true)
  page.key('Escape')
  expect(page.app.querySelector('.pause-card')).toBeNull()
  expect(button('Pause').inert).toBe(false)
  const steps = game.steps
  await page.pass(200)
  expect(game.steps).toBeGreaterThan(steps)
})

it('keeps the screen on while a game is played, and only then', async () => {
  let held = 0
  const request = vi.fn(async () => {
    held++
    const sentinel = {
      released: false,
      release: async () => {
        if (!sentinel.released) held--
        sentinel.released = true
      },
    }
    return sentinel
  })
  vi.stubGlobal('navigator', { wakeLock: { request } })
  await open()
  await page.pass(100)
  expect(held).toBe(0)
  bothReady()
  await page.pass(3000)
  expect(held).toBe(1)
  button('Pause').press()
  await page.pass(100)
  expect(held).toBe(0)
  button('Resume').press()
  await page.pass(100)
  expect(held).toBe(1)
  game.result = { winner: 0 }
  await page.pass(100)
  expect(held).toBe(0)
})

it('offers a match length alone only in the games that play it', async () => {
  const stepper = () => page.app.querySelector('.stepper')
  const solo = { ...meta, ai: false }
  const wins = { unit: 'wins' as const, default: 1, min: 1, max: 5 }
  await open({ meta: solo, mode: '1p', match: wins })
  expect(stepper()).not.toBeNull()
  session?.destroy()
  await open({ meta: solo, mode: '1p', match: { ...wins, solo: false } })
  expect(stepper()).toBeNull()
  session?.destroy()
  await open({ meta: solo, match: { ...wins, solo: false } })
  expect(stepper()).not.toBeNull()
  const { loadGame } = await import('../registry.ts')
  for (const id of ['solitaire', 'sliding-puzzle', 'maze-paint', 'nuts-and-bolts', 'tap-match'])
    expect((await loadGame(id)).match?.solo).toBe(false)
})
