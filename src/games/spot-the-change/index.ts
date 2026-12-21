import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import type { Side } from '../../core/game.ts'
import { Challenge, type Sprint } from '../../engines/challenge.ts'
import { duel, rounds } from '../../engines/duel.ts'
import { cell, dealCards } from './rules.ts'
export const match = rounds(5)
type State = Sprint & ReturnType<typeof dealCards>
class Change extends Challenge<State> {
  readonly spec = match
  readonly reveal = 2.5
  readonly limit = 8
  protected setup(): State {
    this.setupPanels()
    return {
      ...duel(),
      ...dealCards(this.ctx.rng),
      start: 0,
      next: [0, 0],
      locked: [false, false],
      won: null,
    }
  }
  deal() {
    Object.assign(this.s, dealCards(this.ctx.rng))
  }
  answer(side: Side) {
    const s = this.s
    let i = -1
    if (this.isBot(side)) {
      if (s.next[side] < s.start + this.reveal) {
        s.next[side] = this.time + this.ctx.rng.range(1.4, 2.4) * (1.1 - 0.31 * this.skill)
        return false
      }
      if (this.time < s.next[side]) return false
      i = this.ctx.rng.chance(0.43 + 0.24 * this.skill) ? s.change : this.ctx.rng.int(0, 11)
    } else {
      const p = this.taps(side)[0]
      if (!p) return false
      i = s.faces.findIndex(
        (_, j) => Math.abs(p.x - cell(j).x) < 98 && Math.abs(p.y - cell(j).y) < 92,
      )
    }
    if (i < 0) return false
    if (i === s.change) return true
    s.locked[side] = true
    this.ctx.audio.play('error')
    return false
  }
  render(g: Draw) {
    const s = this.s,
      t = this.time - s.start
    this.panels(g, (side) => {
      const shown = t >= this.reveal
      this.label(
        g,
        this.status(side, shown ? 'What changed?' : 'Remember!'),
        125,
        shown ? C.yellow : C.white,
        45,
      )
      s.faces.forEach((value, i) => {
        const { x, y } = cell(i)
        const changed = i === s.change
        g.tile(x - 92, y - 85, 184, 172, 26, changed && s.won !== null ? C.yellow : C.ink4, 10)
        if (t > 2.05 && !shown) g.sideMark(side, x, y, 32, SIDE[side].main)
        else g.emoji(shown && changed ? s.replacement : value, x, y - 5, 118)
      })
      g.rrect(120, 738, 760 * Math.max(0, 1 - t / this.limit), 14, 7, C.yellow)
    })
  }
}
export default () => new Change()
