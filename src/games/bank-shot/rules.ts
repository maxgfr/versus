import type { Point } from '../../engines/duel.ts'
export const left = 90,
  right = 910
export const start = { x: 500, y: 708 }
export const bounceY = (x: number, goal: Point) =>
  start.y - ((start.y - goal.y) * 410) / (410 + Math.abs(x - goal.x))
export function trajectory(sideX: number, y: number, distance: number) {
  const length = Math.hypot(410, y - start.y)
  const progress = distance / length
  return {
    x: start.x + (sideX - start.x) * (progress < 1 ? progress : 2 - progress),
    y: start.y + (y - start.y) * progress,
  }
}
export const rails = (p: Point) => (p.x < 250 ? left : p.x > 750 ? right : null)
