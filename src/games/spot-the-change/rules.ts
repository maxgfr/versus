import type { Rng } from '../../core/rng.ts'
export const fruit = [
  '🍒',
  '🥝',
  '🥕',
  '🍋',
  '🍇',
  '🍉',
  '🍎',
  '🍍',
  '🥑',
  '🌽',
  '🍓',
  '🍑',
  '🥥',
  '🍐',
  '🍊',
  '🍄',
]
export function dealCards(rng: Rng) {
  const cards = rng.shuffle([...fruit])
  return { faces: cards.slice(0, 12), change: rng.int(0, 11), replacement: cards[12]! }
}
export const cell = (i: number) => ({ x: 200 + (i % 4) * 200, y: 254 + Math.floor(i / 4) * 184 })
