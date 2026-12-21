import { expect, it } from 'vitest'
import { free, tipped, torque, tilt } from './rules.ts'
it('accounts for mass and lever arm, with two weights per slot', () => {
  const loads = [
    { slot: 0, mass: 2 },
    { slot: 6, mass: 2 },
  ]
  expect(torque(loads)).toBe(0)
  loads.push({ slot: 6, mass: 3 })
  expect(tipped(loads)).toBe(true)
  expect(free(loads)).not.toContain(6)
  expect(tilt(0, 0, torque(loads), 1 / 60).angle).toBeGreaterThan(0)
})
