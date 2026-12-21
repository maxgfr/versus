import type { Rng } from '../../core/rng.ts'
const delta = [-4, 1, 4, -1]
function neighbor(i: number, d: number) {
  const j = i + delta[d]!
  return j >= 0 && j < 16 && Math.abs((i % 4) - (j % 4)) <= 1 ? j : -1
}
export const rotate = (m: number) => ((m << 1) & 15) | (m >> 3)
export function lit(board: number[]) {
  const powered = new Set([0])
  for (const i of powered)
    for (let d = 0; d < 4; d++) {
      const j = neighbor(i, d)
      if (j >= 0 && board[i]! & (1 << d) && board[j]! & (1 << ((d + 2) % 4))) powered.add(j)
    }
  return [...powered]
}
export function generate(rng: Rng) {
  const solution: number[] = Array(16).fill(0)
  const seen = new Set([0])
  function connect(i: number) {
    for (const d of rng.shuffle([0, 1, 2, 3])) {
      const j = neighbor(i, d)
      if (j < 0 || seen.has(j)) continue
      solution[i] = solution[i]! | (1 << d)
      solution[j] = solution[j]! | (1 << ((d + 2) % 4))
      seen.add(j)
      connect(j)
    }
  }
  connect(0)
  const board = solution.map((m) => {
    for (let n = rng.int(0, 3); n > 0; n--) m = rotate(m)
    return m
  })
  if (lit(board).length === 16) board[0] = rotate(board[0]!)
  return { board, solution }
}
