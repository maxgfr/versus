import { expect, it } from 'vitest'
import { run, capture } from './rules.ts'
it('never gives red the crown on an exact tie and allows a steal', () => {
  const a = { x: 460, y: 900, vx: 0, vy: 0 },
    b = { ...a, x: 540 }
  expect(capture([a, b], null)).toBeNull()
  expect(capture([a, b], 0)).toBe(1)
  for (let i = 0; i < 200; i++) run(a, -1, 0, true, 1 / 60)
  expect(a.x).toBe(115)
})
