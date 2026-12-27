import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
test('browser export and desktop import, reload and duplicate preview', async ({ page }) => {
  await page.route('**/models', (r) => r.fulfill({ json: ['gemma3:1b'] }))
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.flightDeck = JSON.stringify({
      temps: [0.8, 0.3, 0.4],
      chats: [{ id: 4, mode: 1, messages: [{ role: 'user', content: 'Example' }] }],
    })
  })
  await page.reload()
  await page.locator('#settings').click()
  const downloading = page.waitForEvent('download')
  await page.locator('#backup').click()
  const path = await (await downloading).path()
  await page.addInitScript(
    (archive) => {
      window.__TAURI__ = {
        core: {
          invoke: async (name, args) => {
            if (name === 'pick_file') return archive
            if (name === 'load') return localStorage.mockDB || 'null'
            if (name === 'save') {
              localStorage.mockDB = args.body
              return JSON.parse(args.body).chats.flatMap((c) => c.messages).length
            }
            if (name === 'models') return ['gemma3:1b']
          },
        },
      }
    },
    await readFile(path, 'utf8'),
  )
  await page.reload()
  await page.locator('#prompt').fill('unsubmitted')
  await page.locator('#settings').click()
  await page.locator('#file').click()
  await expect(page.locator('#preview')).toContainText('1 new')
  await page.locator('#import').click()
  await expect(page.locator('#preview')).toContainText('Verified 1')
  await page.reload()
  await expect(page.locator('#prompt')).toHaveValue('unsubmitted')
  await expect(page.locator('nav')).toContainText('Example')
  await page.locator('#settings').click()
  await page.locator('#file').click()
  await expect(page.locator('#preview')).toContainText('1 duplicates')
  await expect(page.locator('#import')).toBeDisabled()
})
test('distinguishes unavailable Ollama and an empty library', async ({ page }) => {
  await page.route('**/models', (r) => r.fulfill({ body: 'null' }))
  await page.goto('/')
  await expect(page.locator('#help')).toContainText('Start Ollama')
  await page.route('**/models', (r) => r.fulfill({ json: [] }))
  await page.locator('#retry').click()
  await expect(page.locator('#help')).toContainText('No local chat models')
})
