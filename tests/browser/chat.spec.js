import { test, expect } from '@playwright/test'
test('switch modes and restore a local conversation', async ({ page }) => {
  await page.route('**/models', (r) => r.fulfill({ json: ['gemma3:1b'] }))
  await page.route('**/chat', (r) =>
    r.fulfill({
      body:
        JSON.stringify({
          message: { content: r.request().postDataJSON().messages[0].content },
          done: true,
        }) + '\n',
    }),
  )
  await page.goto('/')
  await page.locator('#modes button').nth(1).click()
  await page.locator('#prompt').fill('A time travel game')
  await page.locator('#send').click()
  await expect(page.locator('#thread')).toContainText('weakest assumption')
  await page.reload()
  await expect(page.locator('#thread')).toContainText('time travel')
  await page.locator('header #new').click()
  await page.locator('#search').fill('time')
  await page.locator('nav button').click()
  await expect(page.locator('#thread')).toContainText('weakest assumption')
})
