import { expect, test, type Page } from '@playwright/test'

test('home shows the scoreboard and game cards without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto('./')
  await expect(page.locator('.wordmark')).toBeVisible()
  await expect(page.locator('.scoreboard')).toBeVisible()
  expect(await page.locator('.card').count()).toBeGreaterThan(0)
  expect(errors).toEqual([])
})

test('swiping across a game card scrolls instead of opening it', async ({ page }) => {
  await page.goto('./')
  const card = page.locator('.card').nth(2)
  await expect(card).toBeVisible()
  // The finger lands on a card, slides 40 px, lifts still on the card.
  await card.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = r.x + r.width / 2
    const y = r.y + r.height / 2
    const o = { pointerId: 20, bubbles: true, pointerType: 'touch', clientX: x }
    el.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientY: y + 20 }))
    el.dispatchEvent(new PointerEvent('pointerup', { ...o, clientY: y - 20 }))
  })
  await page.waitForTimeout(300)
  await expect(page).not.toHaveURL(/#\/play\//)
  // A real tap still opens it.
  await card.tap()
  await expect(page).toHaveURL(/#\/play\//)
})

test('the search box narrows the games, and clearing it brings them all back', async ({ page }) => {
  await page.goto('./')
  const all = await page.locator('.card').count()
  const box = page.getByRole('searchbox', { name: 'Search games' })
  await box.fill('chess')
  await expect(page.locator('.card')).toHaveCount(1)
  await expect(page.locator('.card-name')).toHaveText('Chess')
  await box.fill('zzzz')
  await expect(page.locator('.empty')).toHaveText('No game matches “zzzz”.')
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.locator('.card')).toHaveCount(all)
  // Picking a family ends the search.
  await box.fill('chess')
  await page.locator('.chip', { hasText: 'Ball' }).click()
  await expect(box).toHaveValue('')
  expect(await page.locator('.card').count()).toBeGreaterThan(1)
})

test('landscape asks to rotate the phone', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 380 })
  await page.goto('./')
  await expect(page.locator('.rotate')).toBeVisible()
})

test('two fingers at once both register (air hockey style multi-touch)', async ({ page }) => {
  await page.goto('./#/play/tic-tac-toe')
  await expect(page.locator('.ready-btn').first()).toBeVisible()
  // Both ready buttons pressed by two simultaneous pointers.
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll<HTMLElement>('.ready-btn')]
    btns.forEach((b, i) => {
      const r = b.getBoundingClientRect()
      const o = {
        pointerId: 10 + i,
        bubbles: true,
        clientX: r.x + r.width / 2,
        clientY: r.y + r.height / 2,
        pointerType: 'touch',
      }
      b.dispatchEvent(new PointerEvent('pointerdown', o))
    })
    btns.forEach((b, i) => {
      const r = b.getBoundingClientRect()
      const o = {
        pointerId: 10 + i,
        bubbles: true,
        clientX: r.x + r.width / 2,
        clientY: r.y + r.height / 2,
        pointerType: 'touch',
      }
      b.dispatchEvent(new PointerEvent('pointerup', o))
    })
  })
  await expect(page.locator('.count')).toBeVisible()
})

test('solo records use points or times and respect the selected maze difficulty', async ({
  page,
}) => {
  await page.goto('./')
  await page.evaluate(() => {
    localStorage.setItem(
      'versus:v1',
      JSON.stringify({
        settings: { difficulty: 'hard' },
        records: { blocks: 185, 'fruit-merge': 450, 'maze-paint': 22, 'maze-paint-hard': 75.5 },
      }),
    )
  })
  await page.reload()
  await page.getByRole('button', { name: '1P', exact: true }).click()
  for (const [id, label] of [
    ['blocks', '185 pts'],
    ['fruit-merge', '450 pts'],
    ['maze-paint', '1:15.5'],
  ]) {
    await page.goto('./#/play/' + id)
    await expect(page.locator('.solo .ready-rules')).toHaveText('Your best: ' + label)
  }
})
test('an accelerated demonstration never changes match or play counts', async ({ page }) => {
  await page.goto('./#/play/fuse-frenzy?demo&speed=8')
  await expect(page.locator('.overlay.result')).toBeVisible({ timeout: 30000 })
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('versus:v1') ?? '{}'))
  expect(data.plays?.['fuse-frenzy']).toBeUndefined()
  expect(data.score ?? [0, 0]).toEqual([0, 0])
})

async function playHexBridge(page: Page) {
  await expect(page.locator('.ready-btn')).toHaveCount(2)
  for (const b of await page.locator('.ready-btn').all()) await b.click()
  await page.waitForFunction(() => !document.querySelector('.ready-btn,.count'))
  // Fill the top rows of the rhombus until one path wins, whoever started.
  const size = page.viewportSize()!
  const scale = Math.min(size.width / 1000, size.height / 1800)
  for (let i = 0; i < 25; i++) {
    const x = ((i % 5) - 2) * 126 + (Math.floor(i / 5) - 2) * 63
    const y = (Math.floor(i / 5) - 2) * 109
    await page.touchscreen.tap(size.width / 2 + x * scale, size.height / 2 + y * scale)
    await page.waitForTimeout(235)
    if (await page.locator('.overlay.result').isVisible()) break
  }
  await expect(page.locator('.overlay.result')).toBeVisible()
}

test('both players can reach the controls on a compact phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/play/ice-curling')
  const ready = page.locator('.ready-btn')
  await expect(ready).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  for (const button of await ready.all()) await expect(button).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.stepper')).toBeInViewport({ ratio: 1 })
  await page.goto('./#/play/hex-bridge?demo&speed=8')
  const replay = page.getByRole('button', { name: 'Rematch' })
  await expect(replay).toBeInViewport({ ratio: 1, timeout: 20000 })
  await expect(page.getByRole('button', { name: 'Games', exact: true })).toBeInViewport({
    ratio: 1,
  })
})

test('a short local match can be replayed and exited', async ({ page }) => {
  await page.goto('./#/play/hex-bridge')
  await playHexBridge(page)
  await page.getByRole('button', { name: 'Rematch' }).first().click()
  await expect(page.locator('.ready-btn')).toHaveCount(2)
  await page.getByRole('button', { name: 'Back to games' }).click()
  await expect(page.locator('.stage')).toHaveCount(0)
})

test('leaving tournament results saves the completed game exactly once', async ({ page }) => {
  // A neutral shuffle preserves registry order and starts with Hex Bridge.
  await page.addInitScript(() => {
    Math.random = () => 0.5
  })
  await page.goto('./#/tournament')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Play Hex Bridge' }).click()
  await playHexBridge(page)
  await page.getByRole('button', { name: 'Quit', exact: true }).first().click()
  await page.getByRole('button', { name: 'Start a tournament' }).click()
  await expect(page.getByRole('heading', { name: 'Game 2 of 5' })).toBeVisible()
  await expect(page.locator('.t-list .w')).toHaveCount(1)
})

test('the Back button keeps a tournament under way, New tournament drops it', async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.5
  })
  await page.goto('./#/tournament')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Play Hex Bridge' }).click()
  await playHexBridge(page)
  await page.getByRole('button', { name: 'Next game' }).first().click()
  await expect(page.getByRole('heading', { name: 'Game 2 of 5' })).toBeVisible()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Start a tournament' }).click()
  await expect(page.getByRole('heading', { name: 'Game 2 of 5' })).toBeVisible()
  await expect(page.locator('.t-list .w')).toHaveCount(1)
  await page.getByRole('button', { name: 'New tournament' }).click()
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible()
})
