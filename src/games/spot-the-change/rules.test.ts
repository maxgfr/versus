import { expect, it } from 'vitest'
import { dealCards } from './rules.ts'
import { Rng } from '../../core/rng.ts'
it('always swaps exactly one card for a new picture', () => {
  const rng = new Rng(7)
  for (let i = 0; i < 80; i++) {
    const { faces, replacement, change } = dealCards(rng)
    expect(new Set([...faces, replacement]).size).toBe(13)
    expect(faces[change]).toBeDefined()
  }
})
