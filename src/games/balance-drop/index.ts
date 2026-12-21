import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import { other, type Side } from '../../core/game.ts'
import { Duel, duel, sides, rounds, type DuelState, type Pair } from '../../engines/duel.ts'
import { torque, free, tipped, tilt, spot, type Load } from './rules.ts'
export const match = rounds()
interface State extends DuelState {
  loads: (Load & { side: Side })[]
  mass: number
  starter: Side
  angle: number
  speed: number
  dropped: number
  cost: Pair<number>
}
class Balance extends Duel<State> {
  readonly spec = match
  protected setup(): State {
    const starter = this.ctx.rng.pick(sides)
    return {
      ...duel(starter),
      starter,
      loads: [],
      mass: this.ctx.rng.int(1, 3),
      angle: 0,
      speed: 0,
      dropped: -1,
      cost: [0, 0],
    }
  }
  private swing(dt: number) {
    const s = this.s
    const landed = this.time - s.dropped > 0.34
    const moment = torque(landed ? s.loads : s.loads.slice(0, -1))
    Object.assign(s, tilt(s.angle, s.speed, moment, dt))
  }
  protected override afterEnd(dt: number) {
    this.swing(dt)
  }
  protected step(dt: number) {
    const s = this.s
    this.swing(dt)
    if (this.time < s.readyAt) return
    if (s.message) {
      s.round++
      s.starter = other(s.starter)
      s.turn = s.starter
      s.loads = []
      s.message = ''
      s.cost = [0, 0]
      s.readyAt = this.time + 0.6
      return
    }
    if (s.dropped >= 0) {
      const loss = tipped(s.loads)
      if (loss || s.loads.length === 14) {
        const [a, b] = s.cost
        const winner = loss ? other(s.turn) : a === b ? null : a < b ? 0 : 1
        if (winner !== null) s.score[winner]++
        s.message = winner === null ? 'Draw' : this.ctx.names[winner] + ' wins!'
        this.ctx.audio.play(loss ? 'thud' : 'coin')
        if (s.round === this.target) this.finishScore()
        s.readyAt = this.time + 1.6
      } else this.advanceTurn(0.15)
      s.dropped = -1
      s.mass = this.ctx.rng.int(1, 3)
      return
    }
    const options = free(s.loads)
    let i: number
    if (this.isBot(s.turn)) {
      if (this.time < s.readyAt + 0.6) return
      const risk = (k: number) => Math.abs(torque(s.loads) + (k - 3) * s.mass)
      options.sort((a, b) => risk(a) - risk(b))
      i = this.ctx.rng.chance([0.65, 0.28, 0.03][this.skill]!)
        ? this.ctx.rng.pick(options)
        : options[0]!
    } else {
      const p = this.ctx.mode === '2p' ? this.tableTap() : this.ctx.input.player(s.turn).tapped()
      if (!p || Math.abs(p.y - 900) > 564) return
      const x = p.x - 500,
        y = p.y - 970
      i = 3 + Math.round((x * Math.cos(s.angle) + y * Math.sin(s.angle)) / 118)
    }
    if (!options.includes(i)) return
    s.loads.push({ slot: i, side: s.turn, mass: s.mass })
    s.cost[s.turn] += Math.abs(torque(s.loads))
    s.dropped = this.time
    s.readyAt = this.time + 0.9
    this.ctx.audio.play('place')
    this.ctx.fx.ring(500 + spot(i), 970, C.yellow, 91)
  }
  render(g: Draw) {
    this.table(g)
    const s = this.s
    this.message(
      g,
      s.message || 'Weight ' + s.mass + '   ·   Tilt ' + Math.abs(torque(s.loads)) + '/8',
      640,
    )
    g.shadow(500, 1290, 232)
    g.poly([500, 935, 320, 1290, 680, 1290], C.orange, C.woodDark, 12)
    g.at(500, 970, s.angle, () => {
      g.tile(-425, -35, 850, 87, 28, C.wood, 15)
      for (let i = 0; i < 7; i++) {
        const x = spot(i)
        const stack = s.loads.filter((p) => p.slot === i)
        if (stack.length < 2)
          g.rrect(
            x - 53,
            -149 - stack.length * 114,
            106,
            108,
            20,
            '#ffffff11',
            SIDE[s.turn].light,
            4,
          )
        g.circle(x, 3, 11, C.cream)
        stack.forEach((v, j) => {
          const t =
            v === s.loads.at(-1) && s.dropped >= 0 ? Math.min(1, (this.time - s.dropped) / 0.34) : 1
          const y = -94 - j * 114 - 345 * (1 - t * t)
          g.tile(x - 54, y - 54, 108, 110, 24, SIDE[v.side].main)
          g.sideText(v.side, v.mass, x, y - 6, { size: 60 })
          g.sideMark(v.side, x + 34, y - 35, 9, C.white)
        })
      }
    })
    g.disc(500, 978, 34, C.ink4)
    g.ball(500, 978, 17, C.yellow)
    for (const side of sides)
      g.sideText(side, 'Load  ' + s.cost[side], 500, side ? 377 : 1423, {
        size: 40,
        color: SIDE[side].light,
      })
  }
}
export default () => new Balance()
