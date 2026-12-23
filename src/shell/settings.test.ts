import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type FakeElement, type FakePage, fakePage } from './fake-page.ts'

let page: FakePage

beforeEach(() => {
  vi.resetModules()
  page = fakePage()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const button = (name: string): FakeElement => {
  const b = page.app.querySelectorAll('button').find((e) => e.textContent === name)
  if (!b) throw new Error(`no button ${name}`)
  return b
}

it('keeps a name typed just before Done', async () => {
  const { openSettings } = await import('./settings.ts')
  const { store } = await import('../core/store.ts')
  openSettings(page.app as unknown as HTMLElement, () => {})
  const field = page.app.querySelectorAll('input')[1] as FakeElement
  field.value = ' Leo '
  field.dispatchEvent(new Event('input'))
  // Done removes the field: no `change` in Safari.
  button('Done').press()
  expect(store.settings.names).toEqual(['Red', 'Leo'])
  expect(JSON.parse(page.storage.get('versus:v1') ?? '{}').settings.names).toEqual(['Red', 'Leo'])
})

it('keeps the keyboard in the sheet, and gives it back on Escape', async () => {
  const { sheet } = await import('./settings.ts')
  const { h } = await import('./dom.ts')
  const gear = h('button', 'Settings') as unknown as FakeElement
  page.app.append(gear)
  gear.focus()
  const closed = vi.fn()
  const beyond = vi.fn()
  page.window.addEventListener('keydown', beyond)
  sheet(page.app as unknown as HTMLElement, 'Settings', [], closed)
  expect(gear.inert).toBe(true)
  expect(page.document.activeElement).toBe(page.app.querySelector('.sheet'))
  page.key('Escape')
  expect(closed).toHaveBeenCalledTimes(1)
  expect(page.app.querySelector('.sheet')).toBeNull()
  expect(gear.inert).toBe(false)
  expect(page.document.activeElement).toBe(gear)
  // Escape closed the sheet, and did nothing else.
  expect(beyond).not.toHaveBeenCalled()
})
