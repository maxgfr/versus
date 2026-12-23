import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})

it('brings the sound back after a phone call interrupted it', async () => {
  const param = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, value: 0 }
  const node = { connect: () => node, gain: param }
  class Context {
    static last: Context
    state = 'running'
    sampleRate = 8
    destination = {}
    resume = vi.fn(() => Promise.resolve(void (this.state = 'running')))
    constructor() {
      Context.last = this
    }
    createGain() {
      return node
    }
    createBuffer() {
      return { getChannelData: () => new Float32Array(8) }
    }
  }
  vi.stubEnv('DEV', false)
  vi.stubGlobal('window', { AudioContext: Context })
  const { audio } = await import('./audio.ts')
  audio.unlock()
  expect(Context.last.resume).not.toHaveBeenCalled()
  Context.last.state = 'interrupted'
  audio.unlock()
  expect(Context.last.resume).toHaveBeenCalledTimes(1)
})
