import { expect, it } from 'vitest'
import { type GameContext, STEP } from '../../core/game.ts'
import { Input } from '../../core/input.ts'
import { Fx } from '../../core/fx/fx.ts'
import { Rng } from '../../core/rng.ts'
import createGame from './index.ts'
import { INTRO_T, type World } from './rules.ts'

it('ignores a cancelled shot then kicks a straight swipe completed in one tick', () => {
  const stage = {} as GameContext['stage']
  const input = new Input(stage, '2p', 0)
  const game = createGame()
  game.init({
    stage,
    input,
    mode: '2p',
    local: 0,
    teams: false,
    bots: [false, false],
    difficulty: 'normal',
    seed: 1,
    rng: new Rng(1),
    names: ['Red', 'Blue'],
    fx: new Fx(),
    audio: { play: () => undefined, buzz: () => undefined } as unknown as GameContext['audio'],
  })
  const world = () => (game.snapshot() as { s: { w: World } }).s.w
  const tick = () => {
    game.update(STEP)
    input.endStep()
  }
  while (game.time < INTRO_T + STEP) tick()
  const red = input.player(0)
  red.press(1, 500, 1300)
  tick()
  red.cancel(1)
  tick()
  expect(world().phase).toBe('aim')
  red.press(2, 500, 1300)
  red.release(2, 550, 700)
  tick()
  expect(world().phase).toBe('shot')
  expect(world().ball.curl).toBe(0)
  expect(world().ball.vx).toBeGreaterThan(0)
})
