import { describe, expect, it } from 'vitest'
import { type GameContext, STEP } from '../../core/game.ts'
import { PlayerInput } from '../../core/input.ts'
import { Rng } from '../../core/rng.ts'
import { store } from '../../core/store.ts'
import createGame, { match } from './index.ts'

/** Computer vs computer: no touches, and sound and sparks are no-ops. */
function botContext(target?: number): GameContext {
  const noop = () => undefined
  return {
    stage: {} as GameContext['stage'],
    input: { player: () => ({ downs: [] }) } as unknown as GameContext['input'],
    fx: new Proxy({}, { get: () => noop }) as GameContext['fx'],
    audio: { play: noop, unlock: noop, buzz: noop } as unknown as GameContext['audio'],
    rng: new Rng(7),
    mode: '1p',
    difficulty: 'normal',
    bots: [true, true],
    teams: false,
    names: ['Red', 'Blue'],
    local: 0,
    seed: 7,
    target,
  }
}

/** Plays a whole match between two bots and returns the game. */
function play(target?: number) {
  const game = createGame()
  game.init(botContext(target))
  while (game.result === null && game.time < 900) game.update(STEP)
  return game
}

describe('fruit merge: match length', () => {
  it('a short match ends on its own clock (plus the result delay)', () => {
    const game = play(30)
    expect(game.result).not.toBeNull()
    expect(game.time).toBeLessThanOrEqual(30 + 2 + 2 * STEP)
  })

  it('defaults to the spec length', () => {
    expect(match.default).toBe(120)
  })
})

describe('fruit merge: input', () => {
  /** Red human against a blue bot, with a real input to press and release. */
  function humanGame() {
    const red = new PlayerInput(0)
    const blue = new PlayerInput(1)
    const ctx = botContext()
    ctx.bots = [false, true]
    ctx.input = { player: (s: number) => (s === 0 ? red : blue) } as unknown as GameContext['input']
    const game = createGame() as unknown as {
      init(c: GameContext): void
      update(dt: number): void
      s: { wells: { jar: { bodies: { x: number; vx: number; vy: number }[] } }[] }
    }
    game.init(ctx)
    const tick = () => {
      game.update(STEP)
      red.endStep()
    }
    return { game, red, tick }
  }

  it('a release during the reload is dropped once the claw is ready, not lost', () => {
    const { game, red, tick } = humanGame()
    // Red's half: local y = world y - 900. Tap twice in quick succession.
    for (const id of [1, 2]) {
      red.press(id, 400, 900 + 500)
      tick()
      red.release(id)
      tick()
    }
    const bodies = () => game.s.wells[0]?.jar.bodies ?? []
    expect(bodies()).toHaveLength(1)
    for (let i = 0; i < 20; i++) tick()
    expect(bodies()).toHaveLength(2)
  })

  it('a fast sideways flick throws the fruit; a slow release drops it straight', () => {
    const { game, red, tick } = humanGame()
    red.press(1, 300, 1400)
    tick()
    red.move(1, 305, 1400)
    tick()
    red.release(1)
    tick()
    const slow = game.s.wells[0]?.jar.bodies[0]
    expect(slow?.vx).toBe(0)
    for (let i = 0; i < 20; i++) tick()
    red.press(2, 300, 1400)
    tick()
    for (let i = 1; i <= 4; i++) {
      red.move(2, 300 + i * 60, 1400 + i * 30)
      tick()
    }
    red.release(2)
    tick()
    const fast = game.s.wells[0]?.jar.bodies[1]
    expect(fast?.vx).toBeGreaterThan(300)
    expect(fast?.vy).toBeGreaterThan(0)
  })
})

describe('fruit merge: solo record', () => {
  /** Drops fruit alone, all over the jar, until the clock ends. */
  function solo(target: number) {
    const red = new PlayerInput(0)
    const ctx = botContext(target)
    ctx.bots = [false, false]
    ctx.input = { player: () => red } as unknown as GameContext['input']
    const game = createGame()
    game.init(ctx)
    for (let n = 0; game.result === null && game.time < 400; n++) {
      if (n % 30 === 0) red.press(n, 200 + ((n * 7) % 600), 900)
      if (n % 30 === 2) red.release(n - 2)
      game.update(STEP)
      red.endStep()
    }
    return game.result
  }

  it('only counts games of the usual length: more time makes more points', () => {
    delete store.records['fruit-merge']
    const points = (note = '') => Number(/\d+/.exec(note)?.[0])
    expect(points(solo(match.max)?.note)).toBeGreaterThan(0)
    expect(store.records['fruit-merge']).toBeUndefined()
    const usual = points(solo(match.default)?.note)
    expect(usual).toBeGreaterThan(0)
    expect(store.records['fruit-merge']).toBe(usual)
  })
})
