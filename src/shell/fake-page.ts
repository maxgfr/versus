import { vi } from 'vitest'

/**
 * Test helper: enough of a page for the shell to run under Node. Elements keep
 * their children, attributes and listeners; a canvas accepts every drawing call;
 * frames only run when the test asks for them.
 */

export class FakeElement extends EventTarget {
  id = ''
  className = ''
  value = ''
  disabled = false
  hidden = false
  inert = false
  tabIndex = -1
  scrollTop = 0
  width = 0
  height = 0
  dataset: Record<string, string> = {}
  parentElement: FakeElement | null = null
  childNodes: (FakeElement | string)[] = []
  attributes = new Map<string, string>()
  style: Record<string, unknown> = { setProperty: () => {} }
  /** Every `animate()` call, for tests about motion. */
  animations: unknown[] = []

  constructor(readonly tagName: string) {
    super()
  }

  get children(): FakeElement[] {
    return this.childNodes.filter((c): c is FakeElement => typeof c !== 'string')
  }
  get childElementCount(): number {
    return this.children.length
  }
  get firstChild(): FakeElement | string | null {
    return this.childNodes[0] ?? null
  }
  get isConnected(): boolean {
    const body = (document as unknown as { body: FakeElement }).body
    return body === this || (this.parentElement?.isConnected ?? false)
  }
  /** `<template>`: the parsed content is one element. */
  get content(): { firstChild: FakeElement } {
    return { firstChild: new FakeElement('svg') }
  }
  set innerHTML(_: string) {}

  get textContent(): string {
    return this.childNodes.map((c) => (typeof c === 'string' ? c : c.textContent)).join('')
  }
  set textContent(v: string) {
    this.replaceChildren(v)
  }

  get classList() {
    const all = () => this.className.split(' ').filter(Boolean)
    const set = (list: string[]) => void (this.className = [...new Set(list)].join(' '))
    return {
      add: (c: string) => set([...all(), c]),
      remove: (c: string) => set(all().filter((x) => x !== c)),
      replace: (a: string, b: string) => set(all().map((x) => (x === a ? b : x))),
      contains: (c: string) => all().includes(c),
    }
  }

  append(...nodes: (FakeElement | string)[]): void {
    for (const n of nodes) {
      if (n instanceof FakeElement) {
        n.remove()
        n.parentElement = this
      }
      this.childNodes.push(n)
    }
  }
  appendChild(n: FakeElement): FakeElement {
    this.append(n)
    return n
  }
  removeChild(n: FakeElement | string): void {
    this.childNodes = this.childNodes.filter((c) => c !== n)
    if (n instanceof FakeElement) n.parentElement = null
  }
  replaceChildren(...nodes: (FakeElement | string)[]): void {
    for (const c of this.childNodes) this.removeChild(c)
    this.append(...nodes)
  }
  remove(): void {
    this.parentElement?.removeChild(this)
  }
  contains(n: unknown): boolean {
    return n === this || this.children.some((c) => c.contains(n))
  }

  setAttribute(k: string, v: string): void {
    this.attributes.set(k, v)
    if (k.startsWith('data-')) this.dataset[k.slice(5)] = v
    if (k === 'value') this.value = v
  }
  getAttribute(k: string): string | null {
    return this.attributes.get(k) ?? null
  }
  hasAttribute(k: string): boolean {
    return this.attributes.has(k)
  }
  removeAttribute(k: string): void {
    this.attributes.delete(k)
  }

  /** `.class` or `tag` only, which is all the shell's tests need. */
  querySelectorAll(sel: string): FakeElement[] {
    const hit = (e: FakeElement) =>
      sel.startsWith('.') ? e.classList.contains(sel.slice(1)) : e.tagName === sel
    return this.children.flatMap((c) => [...(hit(c) ? [c] : []), ...c.querySelectorAll(sel)])
  }
  querySelector(sel: string): FakeElement | null {
    return this.querySelectorAll(sel)[0] ?? null
  }

  focus(): void {
    ;(document as unknown as { activeElement: FakeElement }).activeElement = this
  }
  blur(): void {
    ;(document as unknown as { activeElement: FakeElement | null }).activeElement = null
  }
  animate(...args: unknown[]): void {
    this.animations.push(args)
  }
  setPointerCapture(): void {}
  getBoundingClientRect() {
    return { x: 0, y: 0, left: 0, top: 0, right: 390, bottom: 844, width: 390, height: 844 }
  }
  getContext(): unknown {
    // Any method can be called, any property set; measuring and gradients give something back.
    const gradient = { addColorStop: () => {} }
    return new Proxy({} as Record<string, unknown>, {
      get: (t, k) =>
        k in t ? t[k as string] : k === 'measureText' ? () => ({ width: 10 }) : () => gradient,
    })
  }

  /** Activate it the way a keyboard does. */
  press(): void {
    this.dispatchEvent(Object.assign(new Event('click'), { detail: 0 }))
  }
}

export interface FakePage {
  /** `#app`. */
  app: FakeElement
  document: EventTarget & { hidden: boolean; body: FakeElement; activeElement: unknown }
  window: EventTarget
  storage: Map<string, string>
  /** Let time pass, with a frame every 17 ms while the page is visible. */
  pass(ms: number): Promise<void>
  /** Send the page to the background, or bring it back. */
  hide(hidden: boolean): void
  /** Press a key on the page. */
  key(key: string): void
}

/** Install the page as globals. Call `vi.useFakeTimers()` first when the test passes time. */
export function fakePage(o: { reducedMotion?: boolean } = {}): FakePage {
  const body = new FakeElement('body')
  const app = new FakeElement('div')
  app.id = 'app'
  body.append(app)
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    visibilityState: 'visible',
    body,
    activeElement: null as unknown,
    createElement: (tag: string) => new FakeElement(tag),
    getElementById: (id: string) => (id === 'app' ? app : null),
    querySelector: (sel: string) => body.querySelector(sel),
  })
  const storage = new Map<string, string>()
  const area = () => ({
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  })
  let hash = ''
  const location = {
    get hash() {
      return hash
    },
    set hash(v: string) {
      hash = v
    },
    reload: vi.fn(),
  }
  const go = (_s: unknown, _t: string, url: string) => {
    if (url.includes('#')) hash = url.slice(url.indexOf('#'))
  }
  const win = Object.assign(new EventTarget(), {
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 1,
    // Looked up at call time, so fake timers apply.
    setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
    setInterval: (fn: () => void, ms?: number) => setInterval(fn, ms),
    matchMedia: () => ({ matches: o.reducedMotion ?? false }),
  })
  let frames = new Map<number, (now: number) => void>()
  let ids = 0
  class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const globals: Record<string, unknown> = {
    Node: FakeElement,
    document: doc,
    window: win,
    location,
    history: { pushState: go, replaceState: go },
    localStorage: area(),
    sessionStorage: area(),
    ResizeObserver: Observer,
    IntersectionObserver: Observer,
    requestAnimationFrame: (fn: (now: number) => void) => (frames.set(++ids, fn), ids),
    cancelAnimationFrame: (id: number) => void frames.delete(id),
  }
  for (const [k, v] of Object.entries(globals)) vi.stubGlobal(k, v)
  return {
    app,
    document: doc,
    window: win,
    storage,
    async pass(ms) {
      for (let t = 0; t < ms; t += 17) {
        await vi.advanceTimersByTimeAsync(17)
        if (doc.hidden) continue
        const due = frames
        frames = new Map()
        for (const fn of due.values()) fn(performance.now())
      }
    },
    hide(hidden) {
      doc.hidden = hidden
      doc.visibilityState = hidden ? 'hidden' : 'visible'
      doc.dispatchEvent(new Event('visibilitychange'))
    },
    key(key) {
      let stopped = false
      const send = (to: EventTarget) =>
        to.dispatchEvent(
          Object.assign(new Event('keydown', { cancelable: true }), {
            key,
            stopImmediatePropagation: () => void (stopped = true),
          }),
        )
      // The way down to the focused element, then back up to the window.
      send(doc)
      if (!stopped) send(win)
    },
  }
}
