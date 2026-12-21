import { Rng } from '../../core/rng.ts'
import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import type { Side } from '../../core/game.ts'
import {
  Duel,
  duel,
  sides,
  seconds,
  type DuelState,
  type Point,
  type Pair,
} from '../../engines/duel.ts'
import { trajectory, bounceY, left, right, rails, start } from './rules.ts'
export const match = seconds(45)
interface Shot {
  x: number
  y: number
  at: number
}
interface State extends DuelState {
  goals: Pair<Point>
  shots: Pair<Shot | null>
  think: Pair<number>
  count: Pair<number>
}
class Bank extends Duel<State> {
  readonly spec = match
  private targetAt(i: number) {
    // Identical course, even if a player takes longer on a shot.
    const rng = new Rng(this.ctx.seed + i)
    return { x: rng.int(264, 736), y: rng.int(165, 285) }
  }
  protected setup(): State {
    this.setupPanels()
    return {
      ...duel(),
      goals: [this.targetAt(0), this.targetAt(0)],
      shots: [null, null],
      think: [1, 1],
      count: [0, 0],
    }
  }
  protected step() {
    const s = this.s
    for (const side of sides) {
      const shot = s.shots[side]
      if (!shot) {
        const p = this.taps(side).find((p) => rails(p) !== null && p.y > 190 && p.y < 690)
        if (this.isBot(side)) {
          if (this.time < s.think[side]) continue
          const x = this.ctx.rng.pick([left, right])
          const e = 83 - 30 * this.skill
          s.shots[side] = {
            x,
            y: bounceY(x, s.goals[side]) + this.ctx.rng.range(-e, e),
            at: this.time,
          }
        } else if (p) s.shots[side] = { x: rails(p)!, y: p.y, at: this.time }
        if (s.shots[side]) this.ctx.audio.play('shoot')
        continue
      }
      const distance = (this.time - shot.at) * 1140
      const pos = trajectory(shot.x, shot.y, distance)
      const goal = s.goals[side]
      const len = Math.hypot(410, shot.y - start.y)
      if (distance >= len && distance - len < 19) this.ctx.audio.play('bounce')
      const hit = distance >= len && Math.hypot(pos.x - goal.x, pos.y - goal.y) <= 73
      if (!hit && pos.y > 86 && pos.x >= left && pos.x <= right) continue
      if (hit) {
        s.score[side]++
        this.hit(side, goal.x, goal.y, true)
        s.goals[side] = this.targetAt(++s.count[side])
      } else this.ctx.audio.play('thud')
      s.shots[side] = null
      s.think[side] = this.time + 1.3 - this.skill * 0.43
    }
    if (this.time >= this.target) this.finishScore()
  }
  private paint(g: Draw, side: Side) {
    const { x, y } = this.s.goals[side]
    g.rrect(60, 100, 880, 670, 62, C.felt)
    for (let j = 0; j < 4; j++) g.circle(x, y, 72 - 18 * j, j % 2 ? C.cream : C.red)
    for (const rail of [left, right]) {
      g.tile(rail - 34, 186, 68, 510, 25, C.yellow)
      for (let i = 0; i < 7; i++) g.circle(rail, 228 + i * 66, 8, C.woodDark)
    }
    const shot = this.s.shots[side]
    if (!shot) {
      this.label(g, 'Tap a gold rail', 563, C.white, 45)
      for (const rail of [left, right]) g.line(500, 708, rail, 500, '#ffffff50', 5)
    }
    const p = shot ? trajectory(shot.x, shot.y, (this.time - shot.at) * 1140) : start
    g.shadow(p.x, p.y + 26, 32)
    g.ball(p.x, p.y, 31, SIDE[side].main)
    g.sideMark(side, p.x, p.y, 10, C.white)
  }
  render(g: Draw) {
    this.panels(g, (side) => this.paint(g, side))
  }
}
export default () => new Bank()
