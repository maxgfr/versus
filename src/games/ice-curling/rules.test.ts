import { expect, it } from 'vitest'
import { glide, tally, type Stone } from './rules.ts'
const stone = (x: number, side: 0 | 1): Stone => ({ x, y: 900, vx: 0, vy: 0, side })
it('counts only stones in the house closer than the opposing best', () => {
  expect(tally([stone(490, 0), stone(640, 0), stone(300, 1), stone(805, 0)])).toEqual([2, 0])
  expect(tally([stone(400, 0), stone(600, 1)])).toEqual([0, 0])
})
it('transfers momentum and comes to rest', () => {
  const a = stone(300, 0),
    b = stone(402, 1)
  a.vx = 350
  expect(glide([a, b], 1 / 60)).toBe(true)
  expect(b.vx).toBeGreaterThan(a.vx)
  for (let i = 0; i < 120; i++) glide([a, b], 1 / 60)
  expect(glide([a, b], 1 / 60)).toBe(false)
})
