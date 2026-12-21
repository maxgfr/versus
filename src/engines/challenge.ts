import type { Side } from '../core/game.ts'
import { Duel, sides, type Pair, type DuelState } from './duel.ts'

export interface Sprint extends DuelState {
  start: number
  next: Pair<number>
  locked: Pair<boolean>
  won: Side | 'draw' | null
}

/** Both sides answer the same prompt. Resolve after reading both sets of touches. */
export abstract class Challenge<S extends Sprint> extends Duel<S> {
  abstract deal(): void
  abstract readonly reveal: number
  abstract readonly limit: number
  abstract answer(side: Side): boolean
  protected step() {
    const s = this.s
    if (s.won !== null) {
      if (this.time < s.readyAt) return
      s.round++
      s.start = this.time
      s.locked = [false, false]
      s.won = null
      this.deal()
      return
    }
    const t = this.time - s.start
    if (t < this.reveal) return
    const correct = sides.filter((side) => !s.locked[side] && this.answer(side))
    if (correct.length === 0 && !s.locked.every(Boolean) && t < this.limit) return
    s.won = correct.length === 1 ? correct[0]! : 'draw'
    if (s.won !== 'draw') {
      s.score[s.won]++
      this.hit(s.won, 500, 425, true)
    } else this.ctx.audio.play('buzz')
    s.readyAt = this.time + 1.25
    if (s.round === this.target) this.finishScore()
  }
  protected nextBot(side: Side) {
    this.s.next[side] = this.time + this.ctx.rng.range(0.35, 0.64) * (1.55 - this.skill * 0.39)
  }
  protected status(side: Side, normal: string) {
    const s = this.s
    return s.won === null
      ? s.locked[side]
        ? 'Miss!'
        : normal
      : s.won === 'draw'
        ? 'Draw'
        : s.won === side
          ? '+1'
          : 'Too late!'
  }
}
