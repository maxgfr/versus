import { other, type Side } from '../../core/game.ts'
import type { Rng } from '../../core/rng.ts'
export type Board = (Side | null)[]
export const center = (i: number) => ({
  x: 500 + ((i % 5) - 2) * 126 + (Math.floor(i / 5) - 2) * 63,
  y: 900 + (Math.floor(i / 5) - 2) * 109,
})
export function connection(board: Board, side: Side) {
  const axis = (i: number) => (side ? i % 5 : Math.floor(i / 5))
  const q: number[][] = []
  const seen = new Set<number>()
  board.forEach((v, i) => {
    if (v === side && axis(i) === 0) {
      q.push([i])
      seen.add(i)
    }
  })
  for (const path of q) {
    const i = path.at(-1)!
    if (axis(i) === 4) return path
    for (const j of [i + 1, i - 1, i + 5, i - 5, i + 4, i - 4]) {
      if (board[j] !== side || seen.has(j) || Math.abs((i % 5) - (j % 5)) > 1) continue
      seen.add(j)
      q.push([...path, j])
    }
  }
  return []
}
export function choose(board: Board, side: Side, skill: number, rng: Rng) {
  const free = rng.shuffle(board.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0))
  if (skill) {
    for (const who of [side, other(side)])
      for (const i of free) {
        const copy = board.slice()
        copy[i] = who
        if (connection(copy, who).length) return i
      }
    if (skill === 2) {
      const weight = (i: number) =>
        board.reduce<number>(
          (n, v, j) =>
            v === side && Math.hypot(center(i).x - center(j).x, center(i).y - center(j).y) < 130
              ? n + 1
              : n,
          0,
        )
      free.sort((a, b) => weight(b) - weight(a))
    }
  }
  return free[0]!
}
