import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import { Joystick } from '../../core/controls.ts'
import { Duel, duel, sides, seconds, type DuelState, type Pair } from '../../engines/duel.ts'
import { other, type Side } from '../../core/game.ts'
import { capture, run, type Runner } from './rules.ts'
export const match = seconds(30)
interface State extends DuelState {
  players: Pair<Runner>
  owner: Side | null
  held: Pair<number>
  sticks: Pair<PointStick | null>
}
type PointStick = { x: number; y: number; kx: number; ky: number }
class Chase extends Duel<State> {
  readonly spec = match
  private sticks = sides.map(
    (side) => new Joystick(side, { x: 0, y: side ? 0 : 900, w: 1000, h: 900 }, 118),
  )
  protected setup(): State {
    const player = (y: number) => ({ x: 500, y, vx: 0, vy: 0 })
    return {
      ...duel(),
      players: [player(1340), player(460)],
      owner: null,
      held: [0, 0],
      sticks: [null, null],
    }
  }
  protected step(dt: number) {
    const s = this.s
    for (const side of sides) {
      const p = s.players[side],
        r = s.players[other(side)],
        stick = this.sticks[side]!
      if (this.isBot(side)) {
        const fleeing = side === s.owner
        const x = s.owner === null ? 500 : r.x,
          y = s.owner === null ? 900 : r.y
        let dx = x - p.x,
          dy = y - p.y
        if (fleeing) {
          const angle = Math.atan2(p.y - 900, p.x - 500) + 1.15
          dx = 500 + 360 * Math.cos(angle) - p.x - 0.45 * dx
          dy = 900 + 590 * Math.sin(angle) - p.y - 0.45 * dy
        }
        const error = (0.94 - this.skill * 0.45) * Math.sin(this.time * 5 + side)
        const scale = 0.76 + this.skill * 0.12
        const angle = Math.atan2(dy, dx) + error
        stick.set(Math.cos(angle) * scale, Math.sin(angle) * scale)
      } else {
        stick.update(this.ctx.input.player(side))
        s.sticks[side] = stick.active
          ? { x: stick.baseX, y: stick.baseY, kx: stick.knobX, ky: stick.knobY }
          : null
      }
    }
    for (const side of sides) {
      const stick = this.sticks[side]!
      run(s.players[side], stick.x, stick.y, s.owner === side, dt)
    }
    if (this.time >= s.readyAt) {
      const next = capture(s.players, s.owner)
      if (next !== null && next !== s.owner) {
        s.owner = next
        s.readyAt = this.time + 1.5
        const p = s.players[next]
        this.hit(next, p.x, p.y)
      }
    }
    if (s.owner !== null) {
      s.held[s.owner] += dt
      s.score[s.owner] = Math.round(s.held[s.owner] * 10) / 10
    }
    if (this.time >= this.target) this.finishScore()
  }
  render(g: Draw) {
    const s = this.s
    g.halves()
    g.rrect(45, 170, 910, 1460, 120, C.ink2, C.purple, 12)
    for (let i = 0; i < 9; i++) g.line(100 + i * 100, 222, 100 + i * 100, 1578, C.ink3, 4)
    for (let i = 0; i < 13; i++) g.line(80, 300 + i * 100, 920, 300 + i * 100, C.ink3, 4)
    g.ring(500, 900, 175, C.ink4, 10)
    g.midline()
    if (s.owner === null) {
      g.emoji('👑', 500, 900, 132 + 8 * Math.sin(g.t * 5))
      this.message(g, 'Drag to run', 600)
    }
    for (const side of sides) {
      const p = s.players[side]
      const color = SIDE[side].main
      g.shadow(p.x, p.y + 56, 70)
      if (side === s.owner && s.readyAt > this.time)
        g.arc(p.x, p.y, 82, 0, ((s.readyAt - this.time) * Math.PI * 2) / 1.5, C.yellow, 10)
      g.forSide(side, p.x, p.y, () => {
        g.blob(0, 0, 60, color, { mood: s.owner === side ? 'grin' : 'angry' })
        g.sideMark(side, 0, 40, 11, C.white)
        if (s.owner === side) g.emoji('👑', 0, -73, 85)
      })
      const v = s.sticks[side]
      if (v && (g.viewer === null || g.viewer === side)) {
        g.circle(v.x, v.y, 118, '#ffffff15', '#ffffff45', 5)
        g.alpha(0.65, () => g.ball(v.kx, v.ky, 52, color))
      }
    }
    this.hud(g)
  }
}
export default () => new Chase()
