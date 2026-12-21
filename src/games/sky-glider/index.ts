import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import { Duel, duel, sides, seconds, type DuelState, type Pair } from '../../engines/duel.ts'
import { gate, glide, clears, type Glider } from './rules.ts'
export const match = seconds(45)
interface State extends DuelState {
  travel: number
  planes: Pair<Glider>
}
const plane = () => ({ y: 450, v: 0, cool: 0, passed: 0 })
class Sky extends Duel<State> {
  readonly spec = match
  protected setup(): State {
    this.setupPanels()
    return { ...duel(), travel: 0, planes: [plane(), plane()] }
  }
  protected step(dt: number) {
    const s = this.s
    s.travel += dt * Math.min(495, 305 + this.time * 4)
    for (const side of sides) {
      const p = s.planes[side]
      const gateNow = gate(this.ctx.seed, p.passed, s.travel)
      const wind = gateNow.wind && gateNow.x > 365 && gateNow.x < 560
      const e = (2 - this.skill) * 90 * Math.sin(this.time * 3 + side)
      const held = this.isBot(side)
        ? p.y + p.v * 0.21 > gateNow.mid + e
        : this.ctx.input.player(side).down
      glide(p, held, wind, dt)
      if (gateNow.x <= 214) {
        if (clears(p, gateNow)) {
          s.score[side]++
          this.hit(side, 214, p.y, true)
        } else {
          p.cool = this.time + 0.48
          p.y = gateNow.mid
          p.v = 0
          this.ctx.audio.play('thud')
        }
        p.passed++
      }
    }
    if (this.time >= this.target) this.finishScore()
  }
  render(g: Draw) {
    const s = this.s
    this.panels(g, (side) => {
      const p = s.planes[side]
      g.rrect(
        -20,
        105,
        1040,
        663,
        40,
        g.lin(0, 100, 0, 768, [
          [0, '#262557'],
          [0.6, '#386eb2'],
          [1, '#ffb06f'],
        ]),
      )
      g.circle(780, 480, 124, C.sand)
      for (let i = 0; i < 7; i++) {
        const x = 1200 - ((i * 217 + s.travel * 0.23) % 1519)
        g.poly([x - 170, 768, x, 510 + (i % 3) * 72, x + 170, 768], '#433679')
        g.ellipse(x, 190 + (i % 4) * 80, 76, 15, '#ffffff38')
      }
      for (let i = Math.max(0, p.passed - 1); i <= p.passed + 2; i++) {
        const { x, mid, gap, wind } = gate(this.ctx.seed, i, s.travel)
        if (wind) {
          g.rrect(x - 346, 121, 188, 620, 28, '#46dcf044')
          for (let j = 0; j < 4; j++)
            g.text('↑', x - 252, 708 - ((g.t * 185 + j * 128) % 520), { size: 79, color: C.cyan })
        }
        for (const y of [mid - gap, mid + gap]) {
          const end = y < mid ? 105 : 768
          g.poly([x - 69, end, x - 30, y, x + 30, y, x + 69, end], C.ink3)
          g.tile(x - 54, y - 16, 108, 32, 12, C.yellow, 6)
        }
      }
      g.at(214, p.y, p.v / 880, () => {
        g.line(-145, 0, 0, 0, '#ffffff70', 8)
        g.poly([-70, -50, 82, 0, -70, 50, -39, 0], SIDE[side].main, C.white, 5)
        g.poly([-39, 0, 82, 0, -70, 50], SIDE[side].dark)
        g.sideMark(side, -11, -4, 12, C.white)
      })
      if (this.time < 2.1) this.label(g, 'Hold to climb', 420, C.white, 54)
      if (this.time < p.cool) this.label(g, 'Miss!', 410, C.yellow, 62)
    })
  }
}
export default () => new Sky()
