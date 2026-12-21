import { expect, it } from 'vitest'
import { stake, bankDecision } from './rules.ts'
import { Rng } from '../../core/rng.ts'
it('busts only on one and banks a winning last roll', () => {
  expect(stake(18, 1)).toBe(0)
  expect(stake(18, 6)).toBe(24)
  expect(bankDecision(7, 2, true, 6, new Rng(1))).toBe(true)
  expect(bankDecision(7, 2, true, 8, new Rng(1))).toBe(false)
})
