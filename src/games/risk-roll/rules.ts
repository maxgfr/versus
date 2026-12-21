import type { Rng } from '../../core/rng.ts'
export function stake(pot: number, die: number) {
  return die === 1 ? 0 : pot + die
}
export function bankDecision(pot: number, skill: number, last: boolean, behind: number, rng: Rng) {
  if (!pot) return false
  if (last && skill > 0) return pot > behind
  return pot >= (skill === 0 ? rng.int(4, 26) : skill === 1 ? 13 : 18)
}
