/// <reference lib="webworker" />
// Loads a game's ai.ts on demand and answers "what would you play here?".
interface Ai {
  choose(state: unknown, difficulty: string, seed: number): unknown
}

const mods = import.meta.glob<Ai>('../../games/*/ai.ts')

self.onmessage = async (
  e: MessageEvent<{ id: number; game: string; state: unknown; difficulty: string; seed: number }>,
) => {
  const { id, game, state, difficulty, seed } = e.data
  let move: unknown = null
  try {
    const ai = await mods[`../../games/${game}/ai.ts`]?.()
    move = ai?.choose(state, difficulty, seed) ?? null
  } catch (err) {
    // An answer either way: without one the computer would think for ever.
    console.warn(err)
  }
  postMessage({ id, move })
}
