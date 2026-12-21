import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import { Duel, duel, rounds, sides, type DuelState } from '../../engines/duel.ts'
import { bankDecision, stake } from './rules.ts'
export const match = rounds(4)
interface State extends DuelState {
  pot: number
  die: number
  rolls: number
  rolled: number
  turns: number
}
class Risk extends Duel<State> {
  readonly spec = match
  protected setup(): State {
    this.setupPanels()
    return { ...duel(this.ctx.rng.pick(sides)), pot: 0, die: 6, rolls: 0, rolled: -1, turns: 0 }
  }
  protected step() {
    const s = this.s
    if (this.time < s.readyAt) return
    const who = s.turn
    let bank: boolean
    if (this.isBot(who)) {
      if (this.time < s.readyAt + 0.6) return
      bank = bankDecision(
        s.pot,
        this.skill,
        s.turns === this.target * 2 - 1,
        s.score[1 - who]! - s.score[who],
        this.ctx.rng,
      )
    } else {
      const p = this.taps(who).find((p) => p.y >= 530 && p.y <= 720 && p.x >= 70 && p.x <= 930)
      if (!p) return
      bank = p.x > 500
      if (bank && !s.pot) return
    }
    if (!bank) {
      s.rolled = this.time
      s.die = this.ctx.rng.int(1, 6)
      s.pot = stake(s.pot, s.die)
      s.rolls++
      this.ctx.audio.play('roll')
      s.readyAt = this.time + 0.56
      s.message = ''
      if (s.pot && s.rolls < 10) return
    }
    s.score[who] += s.pot
    s.message = s.pot ? 'Banked +' + s.pot : 'Bust!'
    if (s.pot) this.hit(who, 500, 900)
    else this.ctx.audio.play('error')
    s.pot = s.rolls = 0
    s.turns++
    s.round = 1 + Math.floor(s.turns / 2)
    if (s.turns === this.target * 2) this.finishScore()
    else this.advanceTurn(1.05)
  }
  render(g: Draw) {
    const s = this.s
    this.panels(g, (side) => {
      const live = side === s.turn && !this.over
      this.label(
        g,
        s.message && this.time < s.readyAt ? s.message : 'Pot  ' + s.pot,
        365,
        C.yellow,
        88,
      )
      for (const i of [0, 1]) {
        const on = live && (!i || s.pot > 0) && this.time >= s.readyAt
        g.tile(70 + i * 440, 530, 420, 190, 42, on ? (i ? C.green : SIDE[side].main) : C.ink4, 18)
        g.text(i ? 'Bank' : 'Roll', 280 + i * 440, 615, { size: 60, color: on ? C.white : C.mute })
      }
    })
    const t = Math.max(0, 1 - (this.time - s.rolled) * 2.5)
    g.at(500, 900, t * t * 6.28, () => {
      g.tile(-155, -145, 310, 310, 50, C.cream, 20)
      const n = t > 0 ? 1 + (Math.floor(t * 28) % 6) : s.die
      for (const [x, y] of [
        [-1, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, 0],
        [1, 0],
      ] as const) {
        if (n >= 6 || (n >= 4 && y !== 0) || (n >= 2 && x === y)) g.ball(x * 84, y * 84, 26, C.ink3)
      }
      if (n % 2) g.ball(0, 0, n === 1 ? 42 : 26, n === 1 ? C.red : C.ink3)
    })
  }
}
export default () => new Risk()
