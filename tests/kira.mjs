import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('captures', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
const touch = process.argv.includes('--mobile')
const page = await browser.newPage({
  viewport: touch ? { width: 800, height: 360 } : { width: 1024, height: 640 },
  hasTouch: touch,
  isMobile: touch,
  deviceScaleFactor: touch ? 2 : 1,
})
const errors = [],
  requests = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text())
  }
})
page.on('response', (r) => {
  if (r.url().endsWith('/Kira.glb')) requests.push(r.status())
})
const command = async (id) => page.locator('[data-action="' + id + '"]').evaluate((el) => el.click())
const frame = async (n = 3) =>
  page.evaluate(
    (n) =>
      new Promise((resolve) => {
        function step() {
          if (--n <= 0) resolve()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
    n,
  )
const snap = async (name) => {
  await frame()
  await page.screenshot({
    path: 'captures/kira-' + (touch ? 'touch-' : '') + name + '.jpg',
    quality: 96,
  })
  console.log(name)
}
try {
  await page.goto(process.env.BASE || 'http://localhost:4173')
  await page.waitForSelector('#loading', { state: 'detached', timeout: 80000 })
  assert.deepEqual(requests, [200])
  await command('sandbox')
  const interact = () => (touch ? page.locator('[data-key="KeyE"]').tap() : page.keyboard.press('e'))
  await frame()
  await interact()
  await snap('idle')
  assert.match(await page.locator('#dashboard').innerText(), /ENTER/)
  await interact()
  await frame()
  assert.match(await page.locator('#dashboard').innerText(), /KM/)
  await interact()
  await page.keyboard.down('s')
  await frame(4)
  await page.keyboard.up('s')
  await snap('front')
  await page.keyboard.down('c')
  await snap('crouch')
  await page.keyboard.up('c')
  await page.keyboard.down('w')
  await snap('walk')
  await page.keyboard.down('Shift')
  await snap('run')
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  await page.keyboard.press('v')
  await snap('first')
  await page.keyboard.press('v')
  await page.keyboard.press('v')
  await page.keyboard.press('v')
  await command('garage')
  await page.selectOption('#shirt', '7')
  await command('car-11')
  await snap('bike')
  await interact()
  await snap('out')
  assert.deepEqual(requests, [200])
  assert.deepEqual(errors, [])
  console.log('Kira test passed')
} finally {
  await browser.close()
}
