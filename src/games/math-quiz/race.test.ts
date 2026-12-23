import { describe, expect, it } from 'vitest'
import { type GameContext, type Side, STEP } from '../../core/game.ts'
import { PlayerInput } from '../../core/input.ts'
import { Rng } from '../../core/rng.ts'
import createGame from './index.ts'
import type { State } from './race.ts'
import { optionCentre } from './render.ts'

/** Two humans on one phone, with fingers to script. */
function match() {
  const noop = () => undefined
  const sink = new Proxy({}, { get: () => noop })
  const players = [new PlayerInput(0), new PlayerInput(1)] as const
  const game = createGame()
  game.init({
    stage: sink,
    input: { player: (side: Side) => players[side] },
    fx: sink,
    audio: sink,
    rng: new Rng(7),
    mode: '2p',
    difficulty: 'normal',
    bots: [false, false],
    teams: false,
    names: ['Red', 'Blue'],
    local: 0,
    seed: 7,
  } as unknown as GameContext)
  const s = () => (game.snapshot() as { s: State }).s
  let id = 0
  const answer = (side: Side) => {
    const c = optionCentre(side, s().choices[side].indexOf(s().q.answer))
    players[side].press(++id, c.x, c.y)
  }
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      game.update(STEP)
      for (const p of players) p.endStep()
    }
  }
  return { s, answer, tick }
}

describe('a race to answer', () => {
  it('gives the point to nobody when both find it in the same step', () => {
    const { s, answer, tick } = match()
    tick()
    answer(0)
    answer(1)
    tick()
    expect(s().score).toEqual([0, 0])
    expect(s().done).toBe(true)
    expect(s().winner).toBeNull()
    // The next question comes, and the first to find it scores.
    tick(120)
    expect(s().done).toBe(false)
    answer(1)
    tick()
    answer(0)
    tick()
    expect(s().score).toEqual([0, 1])
  })
})
