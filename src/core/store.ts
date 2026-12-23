import type { Difficulty } from './game.ts'

// Everything persisted lives under one key. Storage can be missing (private
// mode, blocked site data), so every access is guarded and the app always runs
// on defaults.

export interface Settings {
  sound: boolean
  haptics: boolean
  difficulty: Difficulty
  names: [string, string]
  /** Keep a list of the online rooms this phone created or joined. */
  rememberRooms: boolean
}

/** An online room this phone was in, so it can find its way back. */
export interface RecentRoom {
  code: string
  role: 'host' | 'guest'
  at: number
  /** The last game played there, so the players can go straight back to it. */
  game?: string
}

export interface Saved {
  v: 1
  settings: Settings
  /** Global tally across every game: red, blue. */
  score: [number, number]
  favorites: string[]
  /** Best solo time / score per game id. */
  records: Record<string, number>
  plays: Record<string, number>
  /** Match length chosen per game (see MatchSpec). */
  match: Record<string, number>
  /** Game settings chosen per game (see OptionSpec), by option id. */
  options: Record<string, Record<string, string>>
  iosGuideSeen: boolean
  /** Newest first. */
  rooms: RecentRoom[]
}

const KEY = 'versus:v1'

const defaults = (): Saved => ({
  v: 1,
  settings: {
    sound: true,
    haptics: true,
    difficulty: 'normal',
    names: ['Red', 'Blue'],
    rememberRooms: true,
  },
  score: [0, 0],
  favorites: [],
  records: {},
  plays: {},
  match: {},
  options: {},
  iosGuideSeen: false,
  rooms: [],
})

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isString = (v: unknown): v is string => typeof v === 'string'
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** The entries of `v` whose value passes `ok`. */
function only<T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> {
  if (!isObject(v)) return {}
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, T] => ok(e[1])))
}

/**
 * What was saved, with the default in place of anything that is not what the
 * app expects: one damaged field must not keep the arcade from opening, nor
 * cost the players the others.
 */
function sane(parsed: Record<string, unknown>): Saved {
  const d = defaults()
  const s = isObject(parsed.settings) ? parsed.settings : {}
  const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
  const pair = <T>(v: unknown, ok: (x: unknown) => x is T, fallback: [T, T]): [T, T] =>
    Array.isArray(v) ? [ok(v[0]) ? v[0] : fallback[0], ok(v[1]) ? v[1] : fallback[1]] : fallback
  const isOptions = (v: unknown): v is Record<string, string> =>
    isObject(v) && Object.values(v).every(isString)
  const isRoom = (r: unknown): r is RecentRoom =>
    isObject(r) &&
    isString(r.code) &&
    /^[A-Z]{4}$/.test(r.code) &&
    (r.role === 'host' || r.role === 'guest') &&
    isNumber(r.at)
  return {
    ...parsed,
    v: 1,
    settings: {
      ...s,
      sound: flag(s.sound, d.settings.sound),
      haptics: flag(s.haptics, d.settings.haptics),
      difficulty:
        s.difficulty === 'easy' || s.difficulty === 'hard' ? s.difficulty : d.settings.difficulty,
      names: pair(s.names, isString, d.settings.names),
      rememberRooms: flag(s.rememberRooms, d.settings.rememberRooms),
    },
    score: pair(parsed.score, isNumber, d.score),
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter(isString) : d.favorites,
    records: only(parsed.records, isNumber),
    plays: only(parsed.plays, isNumber),
    match: only(parsed.match, isNumber),
    options: only(parsed.options, isOptions),
    iosGuideSeen: flag(parsed.iosGuideSeen, d.iosGuideSeen),
    rooms: Array.isArray(parsed.rooms) ? parsed.rooms.filter(isRoom) : d.rooms,
  }
}

function parse(raw: string | null): Saved {
  try {
    const parsed: unknown = JSON.parse(raw ?? '')
    return isObject(parsed) ? sane(parsed) : defaults()
  } catch {
    return defaults()
  }
}

function load(): Saved {
  try {
    return parse(localStorage.getItem(KEY))
  } catch {
    return defaults()
  }
}

export const store: Saved = load()

// Another tab saved: take its scores and settings, or the next save from here
// would put the old ones back. In place, for whoever holds `store.settings`.
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || e.newValue === null) return
    const { settings, ...rest } = parse(e.newValue)
    Object.assign(store, rest)
    Object.assign(store.settings, settings)
  })

/**
 * False when the browser refused the write: storage blocked, or full.
 * The session keeps working in memory either way.
 */
export function save(): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

export function toggleFavorite(id: string): boolean {
  const i = store.favorites.indexOf(id)
  if (i >= 0) store.favorites.splice(i, 1)
  else store.favorites.unshift(id)
  save()
  return i < 0
}

/** Lower is better for times, so the caller says which way records go. */
export function submitRecord(id: string, value: number, lowerIsBetter: boolean): boolean {
  const prev = store.records[id]
  const better = prev === undefined || (lowerIsBetter ? value < prev : value > prev)
  if (better) {
    store.records[id] = value
    save()
  }
  return better
}

export function resetScores(): boolean {
  store.score = [0, 0]
  return save()
}

const MAX_ROOMS = 6

export function rememberRoom(code: string, role: RecentRoom['role']): void {
  if (!store.settings.rememberRooms) return
  const game = store.rooms.find((r) => r.code === code)?.game
  const room: RecentRoom = game
    ? { code, role, at: Date.now(), game }
    : { code, role, at: Date.now() }
  store.rooms = [room, ...store.rooms.filter((r) => r.code !== code)]
  store.rooms.length = Math.min(store.rooms.length, MAX_ROOMS)
  save()
}

/** A game started in room `code`: it becomes the one to go back to. */
export function roomGame(code: string, game: string): void {
  const r = store.rooms.find((x) => x.code === code)
  if (!r) return
  r.game = game
  r.at = Date.now()
  save()
}

/** Forget one room, or all of them. */
export function forgetRooms(code?: string): void {
  store.rooms = code ? store.rooms.filter((r) => r.code !== code) : []
  save()
}
