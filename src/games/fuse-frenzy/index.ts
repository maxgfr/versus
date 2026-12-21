import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import type { Side } from '../../core/game.ts'
import { Challenge, type Sprint } from '../../engines/challenge.ts'
import { duel, rounds, type Pair } from '../../engines/duel.ts'
import { cut, sequence, wireX } from './rules.ts'
export const match = rounds(5)
interface State extends Sprint {
  seq: number[]
  pos: Pair<number>
  blocked: Pair<number>
}
const colors = [C.red, C.cyan, C.yellow, C.green]
const symbols = ['●', '▲', '★', '■']
class Fuse extends Challenge<State> {
  readonly spec = match
  readonly reveal = 0
  readonly limit = 7
  protected setup(): State {
    this.setupPanels()
    return {
      ...duel(),
      start: 0,
      pos: [0, 0],
      seq: sequence(this.ctx.rng, 1),
      blocked: [0, 0],
      locked: [false, false],
      next: [0.6, 0.6],
      won: null,
    }
  }
  deal() {
    const s = this.s
    s.seq = sequence(this.ctx.rng, s.round)
    s.pos = [0, 0]
    s.next = [this.time + 0.6, this.time + 0.6]
  }
  answer(side: Side) {
    const s = this.s
    if (this.time < s.blocked[side]) return false
    let wires = this.taps(side)
      .filter((p) => p.y >= 350 && p.y <= 720 && p.x >= 100 && p.x < 900)
      .map((p) => Math.floor((p.x - 100) / 200))
    if (this.isBot(side)) {
      if (this.time < s.next[side]) return false
      this.nextBot(side)
      wires = [
        this.ctx.rng.chance(0.22 - this.skill * 0.09)
          ? this.ctx.rng.int(0, 3)
          : s.seq[s.pos[side]]!,
      ]
    }
    for (const w of wires) {
      const n = cut(s.seq, s.pos[side], w)
      if (n < 0) {
        s.blocked[side] = this.time + 0.55
        this.ctx.audio.play('buzz')
        break
      }
      s.pos[side] = n
      this.hit(side, wireX(w), 514, true)
      if (n === s.seq.length) return true
    }
    return false
  }
  render(g: Draw) {
    const s = this.s
    this.panels(g, (side) => {
      const t = Math.max(0, this.limit - this.time + s.start)
      this.label(
        g,
        this.status(
          side,
          s.blocked[side] > this.time ? 'Wrong wire!' : 'Cut in order  ·  ' + t.toFixed(1),
        ),
        136,
        C.yellow,
        45,
      )
      s.seq.forEach((w, i) => {
        const x = 500 + (i - (s.seq.length - 1) / 2) * 112
        g.tile(x - 48, 191, 96, 109, 22, i < s.pos[side] ? C.ink3 : colors[w]!, 8)
        g.text(i < s.pos[side] ? '✓' : symbols[w]!, x, 240, {
          size: 56,
          color: i < s.pos[side] ? C.green : C.ink,
        })
        if (i === s.pos[side]) g.rrect(x - 40, 311, 80, 10, 5, C.white)
      })
      g.tile(80, 354, 840, 364, 55, C.ink4, 18)
      colors.forEach((col, i) => {
        const x = wireX(i)
        for (const dy of [0, 1]) g.tile(x - 56, 374 + dy * 244, 112, 65, 16, C.mute)
        g.line(x, 418, x, 642, col, 48)
        g.line(x - 9, 420, x - 9, 640, '#ffffff60', 10)
        g.disc(x, 520, 80, s.blocked[side] > this.time ? SIDE[side].dark : col)
        g.text(symbols[i]!, x, 520, { size: 76, color: C.ink })
      })
      g.rrect(105, 746, (790 * t) / this.limit, 16, 8, t < 2 ? C.red : C.green)
    })
  }
}
export default () => new Fuse()
