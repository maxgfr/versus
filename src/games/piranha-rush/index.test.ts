import { describe, expect, it } from 'vitest'
import { type GameContext, type Side, STEP } from '../../core/game.ts'
import { PlayerInput } from '../../core/input.ts'
import { C } from '../../core/render/palette.ts'
import { Rng } from '../../core/rng.ts'
import type { Stage } from '../../core/stage.ts'
import createGame, { match } from './index.ts'

/** Computer vs computer: no touches; sound and sparks are no-ops. */
function botContext(target?: number): GameContext {
  const noop = () => undefined
  return {
    stage: {} as Stage,
    input: { player: (side: Side) => new PlayerInput(side) } as unknown as GameContext['input'],
    fx: new Proxy({}, { get: () => noop }) as GameContext['fx'],
    audio: new Proxy({}, { get: () => noop }) as GameContext['audio'],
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

function play(target?: number) {
  const game = createGame()
  game.init(botContext(target))
  while (game.result === null && game.time < 300) game.update(STEP)
  return game
}

describe('piranha-rush: match length', () => {
  it('the match is timed in seconds and the spec default is 60 seconds', () => {
    expect(match).toEqual({ unit: 'seconds', default: 60, min: 20, max: 120, step: 10 })
  })

  it('the whistle blows at the chosen length, with a result', () => {
    const game = play(match.min)
    expect(game.result).not.toBeNull()
    expect(game.time).toBeGreaterThanOrEqual(match.min)
    expect(game.time).toBeLessThan(match.min + 3)
    expect(game.result?.score).toBeDefined()
  })
})

describe('piranha-rush: a bite', () => {
  it('splashes water and never anything red', () => {
    const bursts: string[] = []
    const noop = () => undefined
    const fx = new Proxy(
      {},
      {
        get: (_, name) =>
          name === 'burst' ? (_x: number, _y: number, c: string) => bursts.push(c) : noop,
      },
    ) as GameContext['fx']
    // Two computers on easy: somebody is caught before long.
    const game = createGame()
    game.init({ ...botContext(match.max), fx, difficulty: 'easy' })
    const bitten = () =>
      (game.snapshot() as { s: { bitAt: [number, number] } }).s.bitAt.some((t) => t > 0)
    while (!bitten() && game.result === null) game.update(STEP)
    expect(bitten()).toBe(true)
    expect(bursts).toContain(C.water)
    expect(bursts).not.toContain(C.red)
  })
})
