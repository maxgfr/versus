import { hash01 } from '../../engines/runner/index.ts'
export interface Glider {
  y: number
  v: number
  cool: number
  passed: number
}
export function gate(seed: number, i: number, travel: number) {
  const x = 1050 + i * 540 - travel
  return {
    x,
    mid: 300 + hash01(seed, i, 4) * 300,
    gap: Math.max(124, 198 - i * 3),
    wind: hash01(seed, i, 2) > 0.42,
  }
}
export function glide(p: Glider, held: boolean, wind: boolean, dt: number) {
  const force = (held ? -1080 : 965) - (wind ? 585 : 0)
  p.v = Math.max(-410, Math.min(410, p.v + (force - 1.6 * p.v) * dt))
  p.y += p.v * dt
  if (p.y < 145 || p.y > 738) {
    p.y = Math.max(145, Math.min(738, p.y))
    p.v = 0
  }
}
export const clears = (p: Glider, obstacle: ReturnType<typeof gate>) =>
  Math.abs(p.y - obstacle.mid) + 25 <= obstacle.gap
