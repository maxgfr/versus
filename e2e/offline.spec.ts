import { readdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'

// The service worker only exists in production builds (preview server).
test.skip(!!process.env.BASE, 'needs the production build')

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./')
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active !== null)
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.wordmark')).toBeVisible()
  // Force even cards below the fold to decode from the offline cache.
  const cards = await page.evaluate(async () => {
    const images = [...document.querySelectorAll<HTMLImageElement>('.card-art img')]
    for (const img of images) img.loading = 'eager'
    await Promise.all(images.map((img) => img.decode()))
    return images.map((img) => [img.naturalWidth, img.naturalHeight])
  })
  const covers = readdirSync('src/assets/thumbs').filter((file) => file.endsWith('.webp'))
  expect(cards).toHaveLength(covers.length)
  const sources = await page
    .locator('.card-art img')
    .evaluateAll((images) => images.map((img) => img.getAttribute('src')))
  expect(new Set(sources).size).toBe(covers.length)
  expect(cards.every(([w, h]) => w === 480 && h === 394)).toBe(true)
  await page.locator('.card[data-id="circuit-rush"]').click()
  await expect(page.locator('.ready-btn').first()).toBeVisible()
  await page.getByRole('button', { name: 'Back to games' }).click()
  await page.goto('./#/play/tic-tac-toe')
  await expect(page.locator('.ready-btn').first()).toBeVisible()
})
