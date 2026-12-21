import { expect, it } from 'vitest'
import { gate, glide, clears } from './rules.ts'
it('shares the course and lifts gliders in the updraft', () => {
  const g = gate(7, 0, 836)
  expect(g.x).toBe(214)
  const a = { y: g.mid, v: 0, cool: 0, passed: 0 },
    b = { ...a }
  expect(clears(a, g)).toBe(true)
  glide(a, false, true, 1 / 60)
  glide(b, false, false, 1 / 60)
  expect(a.y).toBeLessThan(b.y)
  expect(clears({ ...a, y: g.mid + g.gap }, g)).toBe(false)
})
