import { expect, it } from 'vitest'
import { trajectory, bounceY, left, right, start } from './rules.ts'
it('mirrors a shot across either rail', () => {
  const target = { x: 355, y: 247 }
  for (const x of [left, right]) {
    const y = bounceY(x, target)
    const d = Math.hypot(x - start.x, y - start.y) + Math.hypot(x - target.x, y - target.y)
    const hit = trajectory(x, y, d)
    expect(hit.x).toBeCloseTo(target.x)
    expect(hit.y).toBeCloseTo(target.y)
  }
})
