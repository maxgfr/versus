import { expect, it } from 'vitest'
import { cut, sequence } from './rules.ts'
import { Rng } from '../../core/rng.ts'
it('checks wires in order and bounds the sequence', () => {
  expect(cut([2, 3], 0, 3)).toBe(-1)
  expect(cut([2, 3], 1, 3)).toBe(2)
  expect(sequence(new Rng(7), 9)).toHaveLength(7)
})
