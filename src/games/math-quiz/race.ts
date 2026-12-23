import { BaseGame, type Side } from '../../core/game.ts'
import { bigScore, namePill } from '../../core/hud.ts'
import type { Draw } from '../../core/render/draw.ts'
import { C, SIDE } from '../../core/render/palette.ts'
import { frame } from '../../core/frame.ts'
import { MID, W } from '../../core/stage.ts'
import { drawBackdrop, GRID_MID_Y, optionAt, optionCentre, racePips } from './render.ts'
import type { BotPlan } from './bot.ts'
import {
  champion,
  due,
  press,
  settleVoid,
  TARGET,
  type Answer,
  type Question,
  type QuizState,
} from './rules.ts'

/** Seconds between the winning answer and the result screen. */
const END_DELAY = 2.3

export interface State<Q extends Answer = Question> extends QuizState<Q> {
  /** Game time the computer taps next (-1 none), and which button it hits. */
  botAt: [number, number]
  botIdx: [number, number]
  /** Last button each side tapped: when, which, and whether it was right. */
  pressAt: [number, number]
  pressIdx: [number, number]
  pressOk: [boolean, boolean]
  /** Game time the match was decided (-1 while it runs). */
  endAt: number
}

/** The per-tap fields of a fresh `State`, before any question has been answered. */
export const noPresses = () => ({
  botAt: [-1, -1] as [number, number],
  botIdx: [0, 0] as [number, number],
  pressAt: [-10, -10] as [number, number],
  pressIdx: [-1, -1] as [number, number],
  pressOk: [false, false] as [boolean, boolean],
  endAt: -1,
})

/** A race to answer: each player has their own buttons, first right answer takes the point. */
export abstract class QuizRace<Q extends Answer, S extends State<Q>> extends BaseGame<S> {
  /** Points a wrong answer costs. */
  protected penalty = 1
  /** Online, each phone also draws the rival's answer buttons. */
  protected showRival = false

  protected get target(): number {
    return this.ctx.target || TARGET
  }

  /** Replace the question in `this.s` with the next one, keeping the scores. */
  protected abstract deal(): void
  /** How computer `side` answers the current question. */
  protected abstract plan(side: Side): BotPlan
  protected abstract drawQuestion(g: Draw): void
  protected abstract drawButtons(g: Draw, side: Side): void

  /** Each computer side times its answer to this question. */
  protected planBots(): void {
    const s = this.s
    for (const side of [0, 1] as Side[]) {
      if (!this.isBot(side)) {
        s.botAt[side] = -1
        continue
      }
      const p = this.plan(side)
      s.botAt[side] = this.time + p.delay
      s.botIdx[side] = p.idx
    }
  }

  protected step(_dt: number): void {
    const s = this.s
    if (due(s, this.time)) {
      this.deal()
      s.pressIdx = [-1, -1]
      s.pressOk = [false, false]
      this.planBots()
      this.ctx.audio.play('pop', 1 + this.ctx.rng.range(-0.05, 0.05))
      this.ctx.audio.play('whoosh', 1.3)
    }
    // Read both sides before judging either: nobody is first within one step.
    const picks = ([0, 1] as Side[]).map((side) => this.picks(side)) as [number[], number[]]
    if (this.bothRight(picks)) {
      this.sameTime(picks)
      return
    }
    for (const side of [0, 1] as Side[]) for (const i of picks[side]) this.answer(side, i)
  }

  /** The buttons `side` pressed in this step, in order. */
  private picks(side: Side): number[] {
    const s = this.s
    if (this.isBot(side)) {
      if (s.botAt[side] < 0 || this.time < s.botAt[side]) return []
      s.botAt[side] = -1
      return [s.botIdx[side]]
    }
    return this.ctx.input
      .player(side)
      .downs.map((p) => optionAt(side, p.x, p.y))
      .filter((i) => i >= 0)
  }

  private bothRight(picks: [number[], number[]]): boolean {
    const s = this.s
    return (
      !s.done &&
      ([0, 1] as Side[]).every(
        (side) => !s.locked[side] && s.choices[side][picks[side][0] ?? -1] === s.q.answer,
      )
    )
  }

  /** Both found it in the same step: nobody scores, and the next question is coming. */
  private sameTime(picks: [number[], number[]]): void {
    const s = this.s
    settleVoid(s, this.time)
    const fx = this.ctx.fx
    for (const side of [0, 1] as Side[]) {
      const idx = picks[side][0] as number
      s.pressAt[side] = this.time
      s.pressIdx[side] = idx
      s.pressOk[side] = true
      const b = optionCentre(side, idx)
      fx.ring(b.x, b.y, C.yellow, 190)
      const c = frame(side, 500, GRID_MID_Y)
      fx.float('Same time!', c.x, c.y, C.white, 64, side)
    }
    this.ctx.audio.play('draw')
  }

  private answer(side: Side, idx: number): void {
    const s = this.s
    const out = press(s, side, idx, this.time, this.penalty)
    if (out === 'ignored') return
    s.pressAt[side] = this.time
    s.pressIdx[side] = idx
    s.pressOk[side] = out === 'right'
    const b = optionCentre(side, idx)
    const fx = this.ctx.fx
    const audio = this.ctx.audio
    if (out === 'right') {
      fx.burst(b.x, b.y, SIDE[side].light, {
        count: 28,
        speed: 620,
        size: 13,
        colors: [SIDE[side].light, SIDE[side].main, C.yellow, C.white],
      })
      fx.sparks(b.x, b.y, C.yellow, 14)
      fx.ring(b.x, b.y, C.yellow, 190)
      fx.float('+1', b.x, b.y + (side === 0 ? -40 : 40), C.yellow, 110, side)
      // The answer lands on the scoreboard.
      const slot =
        this.ctx.mode === '2p' ? frame(side, W / 2 + 200, MID + 110) : { x: W / 2 + 200, y: MID }
      fx.burst(slot.x, slot.y, SIDE[side].main, { count: 14, speed: 380, size: 10, gravity: 0 })
      fx.shake(0.18)
      fx.stop(3)
      audio.play('coin', 1 + Math.max(0, s.score[side]) * 0.03)
      audio.play('score')
      if (champion(s, this.target) === side) {
        s.endAt = this.time
        fx.flash(SIDE[side].light, 0.35)
        fx.shake(0.5)
        fx.stop(8)
        fx.ring(W / 2, MID, SIDE[side].main, 600)
        fx.confetti(side)
        this.finish(side, { score: [s.score[0], s.score[1]], delay: END_DELAY })
      }
      return
    }
    fx.burst(b.x, b.y, C.ink4, { count: 14, speed: 340, size: 10, gravity: 700, kind: 'square' })
    if (this.penalty)
      fx.float(`-${this.penalty}`, b.x, b.y + (side === 0 ? -40 : 40), C.redLight, 110, side)
    fx.shake(0.28)
    fx.stop(2)
    audio.play('buzz')
    if (s.done) {
      // Both out: nobody scores, the next question is coming.
      for (const k of [0, 1] as Side[]) {
        const c = frame(k, 500, GRID_MID_Y)
        fx.float('No point', c.x, c.y, C.white, 64, k)
      }
      audio.play('thud')
    }
  }

  render(g: Draw): void {
    const s = this.s
    drawBackdrop(g)
    this.drawQuestion(g)
    // Online, each phone draws only its own player's answer buttons, unless the game shows both.
    for (const side of [0, 1] as Side[])
      if (this.showRival || g.viewer === null || g.viewer === side) this.drawButtons(g, side)
    for (const side of [0, 1] as Side[]) {
      const bot = this.isBot(side)
      const ended = s.endAt >= 0
      const label = ended
        ? undefined
        : s.locked[side] && !s.done
          ? 'Locked out'
          : !s.done && bot
            ? 'Thinking…'
            : undefined
      const active = s.done && s.winner === side && (ended || this.time - s.doneAt < 1.2)
      namePill(g, side, this.ctx.names[side], label ? { active, text: label } : { active })
      bigScore(g, side, s.score[side], { x: side === 0 ? 130 : 870 })
      const at = s.done && s.winner === side ? s.doneAt : -10
      racePips(g, side, Math.max(0, s.score[side]), this.target, this.time, at)
    }
  }
}
