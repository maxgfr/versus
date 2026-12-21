import type { Side } from '../../core/game.ts'
import { clamp, type Point, type Pair } from '../../engines/duel.ts'
export interface Runner extends Point {
  vx: number
  vy: number
}
export function run(p: Runner, x: number, y: number, carrier: boolean, dt: number) {
  const speed = carrier ? 335 : 455
  const scale = speed / Math.max(1, Math.hypot(x, y))
  p.vx += (x * scale - p.vx) * dt * 10
  p.vy += (y * scale - p.vy) * dt * 10
  p.x = clamp(p.x + dt * p.vx, 115, 885)
  p.y = clamp(p.y + dt * p.vy, 240, 1560)
}
export function capture(players: Pair<Runner>, owner: Side | null): Side | null {
  const [a, b] = players
  if (owner !== null) return Math.hypot(a.x - b.x, a.y - b.y) < 117 ? (owner === 0 ? 1 : 0) : owner
  const distance = (p: Point) => Math.hypot(p.x - 500, p.y - 900)
  const da = distance(a),
    db = distance(b)
  return Math.min(da, db) > 96 || da === db ? null : da < db ? 0 : 1
}
