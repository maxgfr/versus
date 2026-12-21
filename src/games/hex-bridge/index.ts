import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import { other, type Side, type MatchSpec } from '../../core/game.ts'
import { Duel, duel, type DuelState } from '../../engines/duel.ts'
import { connection, choose, center, type Board } from './rules.ts'
export const match: MatchSpec = { unit: 'wins', default: 1, min: 1, max: 5 }
interface State extends DuelState {
  board: Board
  path: number[]
  starter: Side
}
class Hex extends Duel<State> {
  readonly spec = match
  protected setup(): State {
    const starter = this.ctx.rng.pick([0, 1] as const)
    return { ...duel(starter), starter, board: Array(25).fill(null), path: [] }
  }
  protected step() {
    const s = this.s
    if (this.time < s.readyAt) return
    if (s.path.length) {
      s.starter = other(s.starter)
      s.turn = s.starter
      s.board.fill(null)
      s.path = []
      s.readyAt = this.time + 0.45
      return
    }
    const side = s.turn
    let i = -1
    if (this.isBot(side)) {
      if (this.time < s.readyAt + 0.55) return
      i = choose(s.board, side, this.skill, this.ctx.rng)
    } else {
      const p = this.tableTap()
      if (!p) return
      i = s.board.findIndex((_, j) => Math.hypot(center(j).x - p.x, center(j).y - p.y) <= 63)
    }
    if (s.board[i] !== null) return
    s.board[i] = side
    const { x, y } = center(i)
    this.hit(side, x, y)
    s.path = connection(s.board, side)
    if (!s.path.length) {
      this.advanceTurn(0.15)
      return
    }
    s.score[side]++
    s.readyAt = this.time + 1.6
    if (s.score[side] >= this.target) this.finishScore()
  }
  render(g: Draw) {
    this.table(g)
    const { board, path } = this.s
    for (const [a, b, x, y, color] of [
      [0, 4, 0, -78, C.red],
      [20, 24, 0, 78, C.red],
      [0, 20, -79, 0, C.blue],
      [4, 24, 79, 0, C.blue],
    ] as const) {
      g.line(center(a).x + x, center(a).y + y, center(b).x + x, center(b).y + y, color, 16)
    }
    board.forEach((v, i) => {
      const { x, y } = center(i)
      const pts = Array.from({ length: 6 }, (_, k) => [
        x + 68 * Math.sin((k * Math.PI) / 3),
        y + 68 * Math.cos((k * Math.PI) / 3),
      ]).flat()
      g.poly(pts, v === null ? C.ink4 : SIDE[v].main, path.includes(i) ? C.yellow : C.ink, 6)
      if (v !== null) g.sideMark(v, x, y, 27, C.white)
    })
    for (const side of [0, 1] as const)
      g.sideText(
        side,
        path.length ? 'Connected!' : side ? 'Join the blue edges' : 'Join the red edges',
        500,
        side ? 380 : 1420,
        { size: 50, color: SIDE[side].light },
      )
  }
}
export default () => new Hex()
