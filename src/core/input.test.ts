import { expect, it } from 'vitest'
import { Input } from './input.ts'
import { Button, DragAim, Joystick } from './controls.ts'
import type { Stage } from './stage.ts'

const stage = { toWorld: (x: number, y: number) => ({ x, y }) } as Stage
const aim = () => new DragAim(1, { x: 300, y: 300, w: 400, h: 300 })
it('uses release coordinates for a remote swipe with no move events', () => {
  const input = new Input(stage, 'online', 0)
  const a = aim()
  input.remote(1, 'd', 9, 500, 450)
  input.remote(1, 'u', 9, 500, 250)
  a.update(input.player(1))
  expect(a.shot).toEqual({ dx: 0, dy: 1, power: 200 / 320 })
})
it('does not fire on pointer cancellation or lost capture', () => {
  const input = new Input(stage, '2p', 0)
  const a = aim()
  input.remote(1, 'd', 9, 500, 450)
  input.remote(1, 'm', 9, 500, 250)
  a.update(input.player(1))
  expect(a.aim).not.toBeNull()
  input.endStep()
  input.remote(1, 'c', 9, 0, 0)
  a.update(input.player(1))
  expect(a.shot).toBeNull()
  expect(input.player(1).held.size).toBe(0)
})
it('takes the last local position once even if capture is lost after release', () => {
  const el = new EventTarget()
  const input = new Input(stage, '2p', 0)
  input.attach(el as HTMLElement)
  const a = aim()
  const event = (type: string, clientY: number) =>
    el.dispatchEvent(Object.assign(new Event(type), { pointerId: 6, clientX: 500, clientY }))
  event('pointerdown', 450)
  event('pointerup', 250)
  event('lostpointercapture', 0)
  a.update(input.player(1))
  expect(a.shot?.power).toBeCloseTo(200 / 320)
  expect(input.player(1).ups).toHaveLength(1)
  input.detach()
})

it('steers from the original contact even if a move arrives before the first tick', () => {
  const p = new Input(stage, '2p', 0).player(0)
  const stick = new Joystick(0, { x: 0, y: 900, w: 500, h: 900 }, 100)
  p.press(1, 490, 1200)
  p.move(1, 560, 1200)
  stick.update(p)
  expect(stick.x).toBeCloseTo(0.7)
  p.endStep()
  p.cancel(1)
  p.press(1, 100, 1500)
  stick.update(p)
  expect(stick.mag).toBe(0)
  expect(stick.baseX).toBe(100)
})

it('counts a quick button press even if the finger lifts outside its radius', () => {
  const p = new Input(stage, '2p', 0).player(0)
  const button = new Button(0, 400, 1400, 60)
  p.press(1, 400, 1400)
  p.release(1, 400, 1290)
  button.update(p)
  expect(button.hit).toBe(true)
  expect(p.pressedNear(400, 1400, 60)).toBeDefined()
  expect(p.pressedIn(350, 1350, 100, 100)).toBeDefined()
})

it('can aim again immediately when a cancelled pointer id is reused', () => {
  const p = new Input(stage, '2p', 0).player(1)
  const a = aim()
  p.press(3, 500, 450)
  a.update(p)
  p.endStep()
  p.cancel(3)
  p.press(3, 500, 480)
  p.move(3, 500, 320)
  a.update(p)
  expect(a.aim?.power).toBeCloseTo(0.5)
})
