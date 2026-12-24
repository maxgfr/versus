import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Link } from './link.ts'

type Peer = ((id: string) => void) | null
const room = {
  onPeerJoin: null as Peer,
  onPeerLeave: null as Peer,
  makeAction: () => ({ send: async () => {}, onMessage: null }),
  leave: async () => {},
}
vi.mock('trystero/nostr', () => ({ joinRoom: () => room }))

const last = {} as { relay: { peer: string | null; onPeer: (id: string | null) => void } }
vi.mock('./relay.ts', () => ({
  Relay: class {
    peer: string | null = null
    constructor(
      _room: string,
      readonly onPeer: (id: string | null) => void,
    ) {
      last.relay = this
    }
    close(): void {}
  },
}))

let link: Link
let heard: boolean[]

/** The relay finds (or loses) the page `id`. */
function relayed(id: string | null): void {
  last.relay.peer = id
  last.relay.onPeer(id)
}

beforeEach(() => {
  vi.stubGlobal('window', globalThis)
  link = new Link('ABCD', 'host')
  heard = []
  link.watch((connected) => heard.push(connected))
})

afterEach(() => {
  link.leave()
  vi.unstubAllGlobals()
})

it('says that the friend is back when the reloaded page came before the old one left', () => {
  room.onPeerJoin?.('old')
  room.onPeerJoin?.('new')
  expect(heard).toEqual([true])
  room.onPeerLeave?.('old')
  expect(link.peer).toBe('new')
  expect(heard).toEqual([true, true])
})

it('says so too when the relay found the reloaded page first', () => {
  relayed('old')
  room.onPeerJoin?.('peer')
  relayed(null)
  relayed('new')
  room.onPeerLeave?.('peer')
  expect(link.connected).toBe(true)
  expect(heard).toEqual([true, true])
})

it('says nothing when the same page only goes on through the relay', () => {
  relayed('page')
  room.onPeerJoin?.('peer')
  room.onPeerLeave?.('peer')
  expect(link.relayed).toBe(true)
  expect(heard).toEqual([true])
})

it('says it once when the friend was seen leaving', () => {
  relayed('old')
  room.onPeerJoin?.('peer')
  room.onPeerLeave?.('peer')
  relayed(null)
  relayed('new')
  room.onPeerJoin?.('peer2')
  room.onPeerLeave?.('peer2')
  expect(heard).toEqual([true, false, true])
})
