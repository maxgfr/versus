import { expect, it } from 'vitest'
import { type GameContext, STEP, type Difficulty } from '../core/game.ts'
import { Rng } from '../core/rng.ts'
import { Input } from '../core/input.ts'
import { Fx } from '../core/fx/fx.ts'
import { loadGame } from '../registry.ts'

const games = [
  'hex-bridge',
  'risk-roll',
  'spot-the-change',
  'ice-curling',
  'bank-shot',
  'fuse-frenzy',
  'crown-chase',
  'sky-glider',
  'balance-drop',
  'circuit-rush',
]
function context(seed: number, difficulty: Difficulty, target: number): GameContext {
  const stage = { rot: 0 } as GameContext['stage']
  const noop = () => undefined
  return {
    stage,
    seed,
    target,
    difficulty,
    mode: '1p',
    local: 0,
    bots: [true, true],
    teams: false,
    names: ['Red', 'Blue'],
    input: new Input(stage, '1p', 0),
    rng: new Rng(seed),
    fx: new Fx(),
    audio: { play: noop, buzz: noop } as unknown as GameContext['audio'],
  }
}
for (const id of games) {
  it(
    id + ' reaches a result on both short and long matches and restores it on the guest',
    async () => {
      const mod = await loadGame(id)
      for (const difficulty of ['easy', 'normal', 'hard'] as const) {
        const spec = mod.match!
        const target =
          difficulty === 'easy' ? spec.min : difficulty === 'hard' ? spec.max : spec.default
        const ctx = context(7 + target, difficulty, target)
        const game = mod.default()
        game.init(ctx)
        for (let step = 0; !game.result && step < 60 * 360; step++) {
          game.update(STEP)
          ctx.input.endStep()
          ctx.fx.update(STEP)
        }
        expect(game.result).not.toBeNull()
        const guest = mod.default()
        guest.init({
          ...context(ctx.seed, difficulty, target),
          local: 1,
          mode: 'online',
          bots: [false, false],
        })
        const snap = JSON.parse(JSON.stringify(game.snapshot()))
        guest.restore(snap)
        expect(guest.result).toEqual(game.result)
        expect(guest.snapshot()).toEqual(snap)
        guest.destroy()
        game.destroy()
      }
    },
  )
}
