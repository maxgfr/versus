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
