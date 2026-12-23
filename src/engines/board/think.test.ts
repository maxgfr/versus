import type { GameContext } from '../../core/game.ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

class FakeWorker {
  static last: FakeWorker
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  sent: { id: number }[] = []
  terminate = vi.fn()
  constructor() {
    FakeWorker.last = this
  }
  postMessage(m: { id: number }): void {
    this.sent.push(m)
  }
}

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('Worker', FakeWorker)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it('gives the turn back when the worker cannot start, and tries a new one next time', async () => {
  const { think } = await import('./index.ts')
  const first = think('chess', {}, 'hard', 1)
  const broken = FakeWorker.last
  broken.onerror?.()
  await expect(first).resolves.toBeNull()
  expect(broken.terminate).toHaveBeenCalled()

  const second = think('chess', {}, 'hard', 1)
  expect(FakeWorker.last).not.toBe(broken)
  FakeWorker.last.onmessage?.({ data: { id: FakeWorker.last.sent[0]?.id, move: 'e4' } })
  await expect(second).resolves.toBe('e4')
})

it('answers even when the search of a game throws', async () => {
  const post = vi.fn()
  const scope: { onmessage?: (e: unknown) => Promise<void> } = {}
  vi.stubGlobal('self', scope)
  vi.stubGlobal('postMessage', post)
  const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await import('./worker.ts')
  const data = { id: 7, game: 'reversi', state: null, difficulty: 'hard', seed: 1 }
  await scope.onmessage?.({ data })
  expect(post).toHaveBeenCalledWith({ id: 7, move: null })
  quiet.mockRestore()
})

it('forgets the move of a game the players have left', async () => {
  const { TurnGame, think } = await import('./index.ts')
  class Game extends TurnGame<{ turn: 0 | 1 }> {
    played = 0
    setup() {
      return { turn: 1 as const }
    }
    render() {}
    stepTurn() {}
    botPlay() {
      return think('chess', {}, 'hard', 1).then(() => void this.played++)
    }
  }
  const game = new Game()
  game.init({
    bots: [false, true],
    difficulty: 'hard',
    rng: { range: () => 0 },
  } as unknown as GameContext)
  for (let i = 0; i < 60; i++) game.update(1 / 60)
  const { id } = FakeWorker.last.sent[0] as { id: number }
  game.destroy()
  FakeWorker.last.onmessage?.({ data: { id, move: 'e5' } })
  await Promise.resolve()
  expect(game.played).toBe(0)
})
