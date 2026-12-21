import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import type { Side } from '../../core/game.ts'
import { PuzzleRace, newRace, type RaceBase, toWorld } from '../../engines/puzzle/index.ts'
import { seconds, type Point, type Pair } from '../../engines/duel.ts'
import { generate, lit, rotate } from './rules.ts'
export const match = seconds(90)
interface State extends RaceBase {
  boards: Pair<number[]>
  next: Pair<number>
  powered: Pair<number[]>
}
function cell(i: number, h: number) {
  const size = h === 900 ? 166 : 210
  return { size, x: 500 + ((i % 4) - 1.5) * size, y: h / 2 + 47 + (Math.floor(i / 4) - 1.5) * size }
}
class Circuit extends PuzzleRace<State> {
  protected recordId = 'circuit-rush'
  private solution: number[] = []
  protected setup(): State {
    const { board, solution } = generate(this.ctx.rng)
    this.solution = solution
    return {
      race: newRace(),
      boards: [board, board.slice()],
      powered: [lit(board), lit(board)],
      next: [0, 0],
    }
  }
  protected progressOf(side: Side) {
    return this.s.powered[side].length / 16
  }
  protected override step(dt: number) {
    // Finish both panels before deciding a same-frame tie or timeout.
    const cap = this.ctx.target || match.default
    super.step(dt)
    const [a, b] = this.s.powered.map((p) => p.length) as Pair<number>
    if (!this.solo && a === 16 && b === 16) this.finish('draw')
    else if (a === 16 || b === 16) this.complete(a === 16 ? 0 : 1)
    else if (this.time >= cap)
      this.finish(this.solo ? 0 : a === b ? 'draw' : a > b ? 0 : 1, { note: 'Time up' })
  }
  protected stepSide(side: Side, _dt: number, taps: Point[]) {
    const s = this.s,
      b = s.boards[side],
      f = this.frames[side]
    let hits = taps.map((p) =>
      b.findIndex((_, i) => {
        const { x, y, size } = cell(i, f.h)
        return Math.abs(x - p.x) < size / 2 && Math.abs(y - p.y) < size / 2
      }),
    )
    if (this.isBot(side)) {
      if (this.time < s.next[side]) return
      s.next[side] = this.time + this.ctx.rng.range(0.3, 0.65)
      hits = [b.findIndex((m, i) => m !== this.solution[i])]
    }
    for (const i of hits) {
      if (i < 0) continue
      b[i] = rotate(b[i]!)
      const n = lit(b)
      this.ctx.audio.play(n.length > s.powered[side].length ? 'zap' : 'click')
      s.powered[side] = n
      const p = cell(i, f.h),
        at = toWorld(f, p.x, p.y)
      this.ctx.fx.ring(at.x, at.y, C.yellow, 74)
      if (n.length === 16) break
    }
  }
  protected renderPanel(g: Draw, side: Side, _w: number, h: number) {
    const s = this.s
    s.boards[side].forEach((m, i) => {
      const { x, y, size } = cell(i, h)
      const on = s.powered[side].includes(i)
      const c = on ? C.yellow : C.mute
      g.tile(
        x - size / 2 + 4,
        y - size / 2 + 4,
        size - 8,
        size - 8,
        20,
        on ? SIDE[side].dark : C.ink3,
        8,
      )
      for (let d = 0; d < 4; d++)
        if (m & (1 << d)) {
          const angle = (d * Math.PI) / 2
          g.line(x, y, x + (Math.sin(angle) * size) / 2, y - (Math.cos(angle) * size) / 2, c, 21)
        }
      g.disc(x, y, 31, C.ink)
      g.ball(x, y, 22, c)
      if (!i) g.emoji('⚡', x, y, 67)
    })
    g.text(
      s.powered[side].length +
        '/16    ·    ' +
        Math.max(0, Math.ceil((this.ctx.target || match.default) - this.time)) +
        's',
      500,
      h === 900 ? 862 : 1500,
      { size: 42, color: C.yellow },
    )
  }
}
export default () => new Circuit()
