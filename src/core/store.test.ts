import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

function storage(setItem: (k: string, v: string) => void) {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      setItem(k, v)
      data.set(k, v)
    },
    removeItem: (k: string) => void data.delete(k),
  }
}

describe('store', () => {
  it('saves under its own versus key and says it did', async () => {
    const ls = storage(() => {})
    vi.stubGlobal('localStorage', ls)
    const { save, store } = await import('./store.ts')
    store.settings.sound = false
    expect(save()).toBe(true)
    expect([...ls.data.keys()]).toEqual(['versus:v1'])
    expect(JSON.parse(ls.data.get('versus:v1') ?? '{}').settings.sound).toBe(false)
  })

  it('reports a write the browser refused (storage full), without throwing', async () => {
    vi.stubGlobal(
      'localStorage',
      storage(() => {
        throw new DOMException('quota exceeded', 'QuotaExceededError')
      }),
    )
    const { resetScores, save } = await import('./store.ts')
    expect(save()).toBe(false)
    expect(resetScores()).toBe(false)
  })

  it('starts on defaults when the saved value is not JSON', async () => {
    const ls = storage(() => {})
    ls.data.set('versus:v1', '{not json')
    vi.stubGlobal('localStorage', ls)
    const { store } = await import('./store.ts')
    expect(store.score).toEqual([0, 0])
  })

  it('loads a save from before game settings existed', async () => {
    const ls = storage(() => {})
    ls.data.set('versus:v1', JSON.stringify({ v: 1, score: [2, 1], match: { chess: 3 } }))
    vi.stubGlobal('localStorage', ls)
    const { store } = await import('./store.ts')
    expect(store.options).toEqual({})
    expect(store.match).toEqual({ chess: 3 })
  })

  it('keeps what is sound in a damaged save and puts the default in place of the rest', async () => {
    const ls = storage(() => {})
    ls.data.set(
      'versus:v1',
      JSON.stringify({
        v: 1,
        settings: { sound: false, names: null, difficulty: 'brutal' },
        score: null,
        favorites: 'chess',
        records: { sudoku: 61.5, blocks: 'many' },
        plays: [],
        match: { chess: 3 },
        options: { darts: { from: '301' }, golf: 7 },
        rooms: [{ code: 'ABCD', role: 'host', at: 5 }, null],
      }),
    )
    vi.stubGlobal('localStorage', ls)
    const { store } = await import('./store.ts')
    expect(store.settings).toMatchObject({
      sound: false,
      names: ['Red', 'Blue'],
      difficulty: 'normal',
    })
    expect(store.score).toEqual([0, 0])
    expect(store.favorites).toEqual([])
    expect(store.records).toEqual({ sudoku: 61.5 })
    expect(store.plays).toEqual({})
    expect(store.match).toEqual({ chess: 3 })
    expect(store.options).toEqual({ darts: { from: '301' } })
    expect(store.rooms).toEqual([{ code: 'ABCD', role: 'host', at: 5 }])
  })

  it('does not undo what another tab saved', async () => {
    const ls = storage(() => {})
    const page = new EventTarget()
    vi.stubGlobal('localStorage', ls)
    vi.stubGlobal('window', page)
    const old = await import('./store.ts')
    vi.resetModules()
    const recent = await import('./store.ts')
    expect(recent.store).not.toBe(old.store)
    recent.store.score = [4, 2]
    recent.store.settings.names = ['Ana', 'Leo']
    recent.save()
    const newValue = ls.data.get('versus:v1')
    page.dispatchEvent(Object.assign(new Event('storage'), { key: 'versus:v1', newValue }))
    // The first tab only changes its favourites.
    old.toggleFavorite('chess')
    const saved = JSON.parse(ls.data.get('versus:v1') ?? '{}')
    expect(saved.favorites).toEqual(['chess'])
    expect(saved.score).toEqual([4, 2])
    expect(saved.settings.names).toEqual(['Ana', 'Leo'])
  })
})
