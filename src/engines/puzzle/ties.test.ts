import { describe, expect, it } from 'vitest'
import numberMatch, { type State as NumberState } from '../../games/number-match/index.ts'
import nutsAndBolts, { type State as NutsState } from '../../games/nuts-and-bolts/index.ts'
import solitaire, { type State as SolitaireState } from '../../games/solitaire/index.ts'
import tapMatch, { type State as TapState } from '../../games/tap-match/index.ts'
import { type Game, type GameContext, STEP } from '../../core/game.ts'
import { Rng } from '../../core/rng.ts'

const SIDES = [0, 1] as const

/** Both sides are the same computer at the same pace: what one does, the other does in the same step. */
function start<S>(create: () => Game, target?: number): { game: Game; s: () => S } {
  const sink = new Proxy({}, { get: () => () => undefined })
  const game = create()
  game.init({
    stage: sink,
    input: { player: () => ({ downs: [], ups: [], held: new Map() }) },
    fx: sink,
    audio: sink,
    rng: new Rng(5),
    mode: '2p',
    difficulty: 'hard',
    bots: [true, true],
    teams: false,
    names: ['Red', 'Blue'],
    local: 0,
    seed: 17,
    target,
  } as unknown as GameContext)
  return { game, s: () => (game.snapshot() as { s: S }).s }
}

/** Plays on for `seconds`, or until the match is decided. */
function play(game: Game, seconds: number): void {
  for (let t = 0; t < seconds && !game.result; t += STEP) game.update(STEP)
}

describe('two puzzles solved in the same step', () => {
  it('draw the match in Number Match', () => {
    const { game, s } = start<NumberState>(numberMatch)
    for (const side of SIDES) s().boards[side].vals = [5, 5]
    play(game, 20)
    expect(game.result?.winner).toBe('draw')
  })

  it('draw the match in Solitaire', () => {
    const { game, s } = start<SolitaireState>(solitaire)
    // One king left to go home on either side.
    for (const side of SIDES)
      Object.assign(s().boards[side], {
        tab: [[51], [], [], [], [], [], []],
        down: [0, 0, 0, 0, 0, 0, 0],
        stock: [],
        waste: [],
        found: [13, 13, 13, 12],
      })
    play(game, 20)
    expect(game.result?.winner).toBe('draw')
  })

  it('draw the match in Nuts and Bolts', () => {
    const { game, s } = start<NutsState>(nutsAndBolts)
    for (const side of SIDES) s().boards[side].solvedAt = 0
    play(game, 20)
    expect(game.result?.winner).toBe('draw')
  })

  it('draw the match in Tap Match', () => {
    const { game, s } = start<TapState>(tapMatch)
    for (const side of SIDES) s().boards[side].solvedAt = 0
    play(game, 20)
    expect(game.result?.winner).toBe('draw')
  })

  it('give a round of a longer match to nobody, and the next one follows', () => {
    const nuts = start<NutsState>(nutsAndBolts, 2)
    for (const side of SIDES) nuts.s().boards[side].solvedAt = 0
    for (let t = 0; t < 20 && nuts.s().round < 1; t += STEP) nuts.game.update(STEP)
    expect(nuts.s().round).toBe(1)
    expect(nuts.s().wins).toEqual([0, 0])
    const tap = start<TapState>(tapMatch, 2)
    for (const side of SIDES) tap.s().boards[side].solvedAt = 0
    for (let t = 0; t < 20 && tap.s().round < 1; t += STEP) tap.game.update(STEP)
    expect(tap.s().round).toBe(1)
    expect(tap.s().wins).toEqual([0, 0])
  })
})

it('two trays of Tap Match that fill up in the same step are a draw, not a win for blue', () => {
  const { game, s } = start<TapState>(tapMatch)
  // Six different tiles in the tray and none of them on the stack: the next one fills it.
  for (const side of SIDES)
    Object.assign(s().boards[side], {
      botT: 0,
      tray: [90, 91, 92, 93, 94, 95].map((k) => ({ k, at: 0, fx: 0, fy: 0, ps: -1, mv: -10 })),
    })
  play(game, 20)
  expect(game.result?.winner).toBe('draw')
})
