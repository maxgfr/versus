export interface Load {
  slot: number
  mass: number
}
export const torque = (loads: Load[]) => loads.reduce((t, p) => t + (p.slot - 3) * p.mass, 0)
export function free(loads: Load[]) {
  return Array.from({ length: 7 }, (_, i) => i).filter(
    (i) => loads.filter((p) => p.slot === i).length < 2,
  )
}
export const tipped = (loads: Load[]) => Math.abs(torque(loads)) >= 8
export const spot = (i: number) => (i - 3) * 118
/** Damped pivot under gravity and a restoring spring. */
export function tilt(angle: number, speed: number, moment: number, dt: number) {
  const accel = moment * 2.6 * Math.cos(angle) - angle * 52 - speed * 10
  const v = speed + accel * dt
  return { speed: v, angle: angle + v * dt }
}
