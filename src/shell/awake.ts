/**
 * Keeps the screen on while a game is played: between two moves of chess
 * nobody touches the glass, and the phone would dim, then lock. Browsers
 * without a wake lock, or a phone saving its battery, just do as before.
 */
let wanted = false
let lock: WakeLockSentinel | null = null
let asking = false

async function update(): Promise<void> {
  if (!wanted) {
    const l = lock
    lock = null
    await l?.release().catch(() => {})
    return
  }
  if (asking || (lock && !lock.released) || document.hidden || !navigator.wakeLock) return
  asking = true
  lock = await navigator.wakeLock.request('screen').catch(() => null)
  asking = false
  // The game ended while the browser was answering.
  if (!wanted) await update()
}

export function keepAwake(on: boolean): void {
  if (on === wanted) return
  wanted = on
  // The browser takes the lock back when the page is hidden: ask again after.
  if (on) document.addEventListener('visibilitychange', update)
  else document.removeEventListener('visibilitychange', update)
  void update()
}
