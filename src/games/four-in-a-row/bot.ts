import type { Difficulty, Side } from '../../core/game.ts'
import type { Rng } from '../../core/rng.ts'
import { think } from '../../engines/board/index.ts'
import { choose as search } from './ai.ts'
import type { Cell } from './rules.ts'

/**
 * The computer player. Easy searches on the main thread; normal and hard run
 * `ai.ts` in a worker (`think`), so their deeper searches never freeze a frame.
 * Returns the column, or a promise of it when the search is off-thread.
 */
export function choose(
  cells: readonly Cell[],
  side: Side,
  difficulty: Difficulty,
  rng: Rng,
): number | Promise<number | null> {
  const seed = rng.int(1, 2 ** 31 - 1)
  const pos = { cells: cells.slice(), turn: side }
  if (difficulty !== 'easy') return think<number>('four-in-a-row', pos, difficulty, seed)
  return search(pos, difficulty, seed)
}
