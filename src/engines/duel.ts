import { BaseGame, other, type Side, type MatchSpec } from '../core/game.ts'
import type { Draw } from '../core/render/draw.ts'
import { C, SIDE, shade } from '../core/render/palette.ts'
import { bigScore, namePill, hudY } from '../core/hud.ts'
import { halfFrame, inFrame, mirrorFx, toLocal, toWorld } from './runner/frame.ts'

export const sides = [0, 1] as const
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi))
export type Pair<T> = [T, T]
export type Point = { x: number; y: number }
export const rounds = (n = 3): MatchSpec => ({ unit: 'rounds', default: n, min: 1, max: 9 })
export const seconds = (n = 45): MatchSpec => ({
  unit: 'seconds',
  default: n,
  min: 15,
  max: 120,
  step: 15,
})

export interface DuelState {
  score: Pair<number>
  turn: Side
  round: number
  readyAt: number
  message: string
}
export function duel(turn: Side = 0): DuelState {
  return { turn, round: 1, readyAt: 0, score: [0, 0], message: '' }
}

export abstract class Duel<S extends DuelState> extends BaseGame<S> {
  abstract readonly spec: MatchSpec
  get target() {
    return this.ctx.target || this.spec.default
  }
  get skill() {
    return { easy: 0, normal: 1, hard: 2 }[this.ctx.difficulty]
  }
  protected frame(side: Side) {
    return halfFrame(side, this.ctx.mode)
  }
  protected setupPanels() {
    mirrorFx(
      this.ctx,
      sides.map((side) => this.frame(side)),
    )
  }
  protected taps(side: Side) {
    return this.ctx.input.player(side).downs.map((p) => toLocal(this.frame(side), p.x0, p.y0))
  }
  protected tableTap() {
    const { input, mode } = this.ctx
    return mode === '2p'
      ? (input.player(0).tapped() ?? input.player(1).tapped())
      : input.player(this.s.turn).tapped()
  }
  protected advanceTurn(delay = 0.65) {
    this.s.turn = other(this.s.turn)
    this.s.readyAt = this.time + delay
  }
  protected hit(side: Side, x: number, y: number, local = false) {
    const at = local ? toWorld(this.frame(side), x, y) : { x, y }
    this.ctx.fx.ring(at.x, at.y, SIDE[side].light, 110)
    this.ctx.fx.burst(at.x, at.y, SIDE[side].main, { count: 10 })
    this.ctx.audio.play('score')
  }
  protected finishScore() {
    const [a, b] = this.s.score
    this.finish(a === b ? 'draw' : a > b ? 0 : 1, { score: [a, b] })
  }
  protected get counter() {
    if (this.spec.unit === 'seconds') return Math.max(0, Math.ceil(this.target - this.time)) + 's'
    if (this.spec.unit === 'rounds')
      return Math.min(this.target, this.s.round) + ' / ' + this.target
    return 'Goal ' + this.target
  }
  protected hud(g: Draw, turns = false) {
    for (const side of sides) {
      const active = turns && this.s.turn === side && !this.over
      namePill(
        g,
        side,
        this.ctx.names[side],
        active ? { active, text: this.isBot(side) ? 'Thinking…' : 'Your turn' } : {},
      )
      bigScore(g, side, this.s.score[side], { size: 62 })
      g.sideText(side, this.counter, 860, hudY(g, side), { size: 39, color: C.yellow })
    }
  }
  protected panels(g: Draw, draw: (side: Side) => void) {
    g.fillView(C.ink)
    for (const side of sides)
      inFrame(g, this.frame(side), () => {
        g.rect(
          -600,
          -600,
          2200,
          2400,
          g.lin(0, 0, 0, 900, [
            [0, C.ink],
            [1, shade(SIDE[side].main, -0.67)],
          ]),
        )
        draw(side)
      })
    g.midline()
    this.hud(g)
  }
  protected label(g: Draw, s: string, y: number, color: string = C.white, size = 52) {
    g.text(s, 500, y, { color, size, weight: 700, maxWidth: 870 })
  }
  protected table(g: Draw) {
    g.halves()
    g.midline()
    this.hud(g, true)
  }
  protected message(g: Draw, s: string, gap = 510) {
    for (const side of sides)
      g.sideText(side, s, 500, 900 + (side === 0 ? gap : -gap), {
        size: 46,
        color: C.yellow,
        maxWidth: 900,
      })
  }
}
