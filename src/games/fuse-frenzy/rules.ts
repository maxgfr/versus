import type { Rng } from '../../core/rng.ts'
export const sequence = (rng: Rng, round: number) =>
  Array.from({ length: Math.min(7, round + 3) }, () => rng.int(0, 3))
export function cut(seq: number[], at: number, wire: number) {
  return wire === seq[at] ? at + 1 : -1
}
export const wireX = (i: number) => 200 + 200 * i
