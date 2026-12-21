import type { Side } from '../../core/game.ts'
export interface Stone {
  x: number
  y: number
  vx: number
  vy: number
  side: Side
}
export function glide(stones: Stone[], dt: number) {
  for (const p of stones) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.x < 140 || p.x > 860) {
      p.vx *= -0.65
      p.x = Math.max(140, Math.min(p.x, 860))
    }
    if (p.y < 260 || p.y > 1540) {
      p.vy *= -0.5
      p.y = Math.max(260, Math.min(p.y, 1540))
    }
    const speed = Math.hypot(p.vx, p.vy)
    const f = speed ? Math.max(0, 1 - (360 * dt) / speed) : 0
    p.vx *= f
    p.vy *= f
  }
  for (const [i, p] of stones.entries())
    for (const q of stones.slice(i + 1)) {
      const dx = q.x - p.x,
        dy = q.y - p.y,
        d = Math.hypot(dx, dy)
      if (d >= 102) continue
      const x = d ? dx / d : 1,
        y = d ? dy / d : 0,
        k = (102 - d) / 2
      p.x -= k * x
      p.y -= k * y
      q.x += k * x
      q.y += k * y
      const impulse = Math.max(0, (p.vx - q.vx) * x + (p.vy - q.vy) * y) * 0.92
      p.vx -= impulse * x
      p.vy -= impulse * y
      q.vx += impulse * x
      q.vy += impulse * y
    }
  return stones.some((p) => Math.hypot(p.vx, p.vy) > 0.1)
}
export function tally(stones: Stone[]): [number, number] {
  const distances = stones.map((p) => Math.hypot(p.x - 500, p.y - 900))
  const best = (side: Side) =>
    Math.min(300, ...distances.filter((_, i) => stones[i]!.side === side))
  const points = (side: Side) =>
    distances.filter((d, i) => stones[i]!.side === side && d < best(side === 0 ? 1 : 0)).length
  return [points(0), points(1)]
}
