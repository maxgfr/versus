import { expect, it } from 'vitest'
import { generate, lit, rotate } from './rules.ts'
import { Rng } from '../../core/rng.ts'
it('starts scrambled with a reachable fully connected solution', () => {
  for (let i = 0; i < 50; i++) {
    const { board, solution } = generate(new Rng(i))
    expect(lit(board).length).toBeLessThan(16)
    expect(lit(solution)).toHaveLength(16)
    board.forEach((v, j) =>
      expect([v, rotate(v), rotate(rotate(v)), rotate(rotate(rotate(v)))]).toContain(solution[j]),
    )
  }
})
