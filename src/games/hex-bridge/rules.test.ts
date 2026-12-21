import { expect, it } from 'vitest'
import { connection, choose, type Board } from './rules.ts'
import { Rng } from '../../core/rng.ts'
it('connects each pair of edges, never wrapping a row', () => {
  const board: Board = Array(25).fill(null)
  for (const i of [4, 8, 12, 16]) board[i] = 0
  expect(choose(board, 0, 2, new Rng(8))).toBeGreaterThanOrEqual(20)
  board[20] = 0
  expect(connection(board, 0)).toEqual([4, 8, 12, 16, 20])
  board.fill(null)
  for (const i of [4, 5, 6, 7]) board[i] = 1
  expect(connection(board, 1)).toEqual([])
  board[8] = 1
  board[9] = 1
  expect(connection(board, 1)).toHaveLength(5)
})
