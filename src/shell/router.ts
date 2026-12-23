import { clear } from './dom.ts'
import { toast } from './toast.ts'

export type Cleanup = (() => void) | void
export type Screen = (root: HTMLElement, ...args: string[]) => Cleanup | Promise<Cleanup>

const routes: [RegExp, Screen][] = []
let current: Cleanup = undefined
let root: HTMLElement
let token = 0
/** The hash the last render was for. */
let shown = ''
const before: ((path: string) => void)[] = []

/** Runs before every screen change (main.ts leaves the online room this way). */
export function beforeRoute(fn: (path: string) => void): void {
  before.push(fn)
}

let stay: (() => boolean) | null = null

/**
 * Asked when the browser moves on its own (Back, a typed link): true keeps the
 * screen as it is, and its address. Returns the way to stop asking.
 */
export function guardRoute(fn: () => boolean): () => void {
  stay = fn
  return () => {
    if (stay === fn) stay = null
  }
}

export function route(pattern: RegExp, screen: Screen): void {
  routes.push([pattern, screen])
}

export function go(path: string, replace = false): void {
  const hash = '#' + path
  if (location.hash === hash) {
    void render()
    return
  }
  if (replace) history.replaceState(null, '', hash)
  else history.pushState(null, '', hash)
  void render()
}

export function startRouter(el: HTMLElement): void {
  root = el
  // A #fragment navigation (Back, a typed link) fires both events: render
  // once, or a lazy screen lands twice.
  const nav = () => {
    if (location.hash === shown) return
    if (stay?.()) history.pushState(null, '', shown)
    else void render()
  }
  window.addEventListener('popstate', nav)
  window.addEventListener('hashchange', nav)
  void render()
}

async function render(): Promise<void> {
  const my = ++token
  shown = location.hash
  const path = location.hash.replace(/^#/, '') || '/'
  if (typeof current === 'function') current()
  current = undefined
  clear(root)
  for (const fn of before) fn(path)
  for (const [re, screen] of routes) {
    const m = path.match(re)
    if (m) {
      let c: Cleanup
      try {
        c = await screen(root, ...m.slice(1).map((a) => decodeURIComponent(a ?? '')))
      } catch (e) {
        if (path === '/') throw e
        console.warn(e)
        // Its code did not load (no network before the games were kept, an old
        // page after an update): back out of the spinner, to the room or home.
        if (my !== token) return
        const up = path.replace(/\/play\/.*$/, '')
        go(up === path ? '/' : up || '/', true)
        toast('This could not be loaded. Check your connection and try again.')
        return
      }
      // A newer navigation happened while this screen was loading.
      if (my !== token) {
        if (typeof c === 'function') c()
        return
      }
      current = c
      return
    }
  }
  go('/', true)
}

/** Escape goes home, from anywhere but a game (a tournament plays its games at its own address). */
export function homeOnEscape(): void {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('.game-screen')) go('/')
  })
}
