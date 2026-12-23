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
