import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import type { Side } from '../../core/game.ts'
import { DragAim, type Shot } from '../../core/controls.ts'
import { clamp, Duel, duel, rounds, sides, type DuelState } from '../../engines/duel.ts'
import { glide, tally, type Stone } from './rules.ts'
export const match = rounds(3)
interface State extends DuelState {
  stones: Stone[]
  sliding: boolean
  aim: Shot | null
  starter: Side
}
const origin = (side: Side) => (side ? 340 : 1460)
class Curl extends Duel<State> {
  readonly spec = match
  private aims = sides.map(
    (side) => new DragAim(side, { x: 0, y: side ? 0 : 900, w: 1000, h: 900 }, 300),
  )
  protected setup(): State {
    const starter = this.ctx.rng.pick(sides)
    return { ...duel(starter), starter, stones: [], sliding: false, aim: null }
  }
  protected step(dt: number) {
    const s = this.s,
      side = s.turn
    if (s.sliding) {
      if (glide(s.stones, dt)) return
      s.sliding = false
      if (s.stones.length === 6) {
        const score = tally(s.stones)
        for (const i of sides) s.score[i] += score[i]
        this.hit(side, 500, 900)
        s.readyAt = this.time + 1.6
        s.message =
          score[0] + score[1]
            ? '+' + (score[0] + score[1]) + '  ' + this.ctx.names[score[0] ? 0 : 1]
            : 'Blank end'
        if (s.round === this.target) this.finishScore()
      } else this.advanceTurn(0.35)
      return
    }
    if (this.time < s.readyAt) return
    if (s.message) {
      s.round++
      s.stones = []
      s.starter = s.starter ? 0 : 1
      s.turn = s.starter
      s.message = ''
      return
    }
    const aim = this.aims[side]!
    const sign = side ? 1 : -1
    if (this.isBot(side)) {
      if (this.time < s.readyAt + 0.65) return
      const e = 0.25 - 0.09 * this.skill
      aim.fire(this.ctx.rng.range(-e, e), sign, 0.7 + this.ctx.rng.range(-e, e))
    }
    aim.update(this.ctx.input.player(side))
    s.aim = aim.aim
    const a = aim.shot
    if (!a || sign * a.dy <= 0) return
    const speed = 900 * a.power
    s.stones.push({ x: 500, y: origin(side), vx: a.dx * speed, vy: a.dy * speed, side })
    s.sliding = true
    this.ctx.audio.play('slide')
  }
  render(g: Draw) {
    this.table(g)
    const s = this.s
    g.tile(88, 200, 824, 1400, 68, '#bde6fa', 16)
    for (const y of [545, 1255]) g.line(90, y, 910, y, C.white, 10)
    for (const [i, c] of [C.blue, C.white, C.red, C.cream].entries())
      g.circle(500, 900, 300 - i * 78, c)
    g.line(500, 219, 500, 1560, '#1c346940', 4)
    const stone = (x: number, y: number, side: Side) => {
      g.shadow(x, y + 39, 55)
      g.disc(x, y, 51, C.ink4)
      g.disc(x, y - 6, 43, SIDE[side].main)
      g.sideMark(side, x, y - 6, 17, C.white)
    }
    for (const p of s.stones) stone(p.x, p.y, p.side)
    if (s.message) this.message(g, s.message, 716)
    else if (!s.sliding) {
      const y = origin(s.turn)
      if (s.aim) {
        const a = s.aim
        const len = 1125 * a.power ** 2
        g.line(
          500,
          y,
          clamp(500 + a.dx * len, 140, 860),
          clamp(y + a.dy * len, 260, 1540),
          C.ink3,
          8,
        )
      }
      stone(500, y, s.turn)
      g.sideText(
        s.turn,
        'Pull back  ·  ' + (1 + Math.floor(s.stones.length / 2)) + '/3',
        500,
        s.turn ? 170 : 1630,
        { size: 41 },
      )
    }
  }
}
export default () => new Curl()
