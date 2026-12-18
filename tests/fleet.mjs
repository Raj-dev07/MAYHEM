import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('captures', { recursive: true })
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
const p = await b.newPage({ viewport: { width: 740, height: 420 } })
const errors = []
p.on('pageerror', (e) => {
  errors.push(e)
  console.error(e)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    console.log(m.text())
    errors.push(m.text())
  }
})
p.setDefaultTimeout(65000)
try {
  await p.goto(process.env.BASE || 'http://localhost:4173')
  await p.waitForSelector('#loading', { state: 'detached' })
  const click = async (id) => p.locator('[data-action="' + id + '"]').evaluate((b) => b.click())
  await click('sandbox')
  await p.keyboard.press('v')
  await p.waitForTimeout(1300)
  await p.screenshot({ path: 'captures/cabin.jpg' })
  await p.keyboard.press('v')
  await p.keyboard.press('v')
  await p.keyboard.press('v')
  await click('pause')
  await click('settings')
  await p.selectOption('#hour', '22')
  await p.selectOption('#weather', '2')
  await click('back')
  await p.waitForTimeout(1200)
  await p.screenshot({ path: 'captures/night.jpg' })
  await click('pause')
  await click('settings')
  await p.selectOption('#hour', '12')
  await p.selectOption('#weather', '0')
  await click('back')
  const results = await p.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const click = (id) => document.querySelector('[data-action="' + id + '"]').click()
    const results = []
    for (let id = 0; id <= 22; id++) {
      click('garage')
      click('car-' + id)
      const key = (down) =>
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: 'KeyW' }))
      key(true)
      for (let j = 0; j < 5; j++) await frame()
      key(false)
      results.push([id, document.querySelector('#dashboard').innerText])
    }
    return results
  })
  console.log(results)
  assert.ok(results.every(([_, s]) => parseInt(s) > 0))
  await click('pause')
  await click('title')
  await click('start')
  await p.waitForFunction(() =>
    document.querySelector('#mission')?.textContent.includes('The first signal'),
  )
  await p.keyboard.down('w')
  await p.waitForFunction(
    () => !document.querySelector('#mission')?.textContent.includes('The first signal'),
    undefined,
    { timeout: 60000 },
  )
  await p.keyboard.up('w')
  console.log('finish', await p.locator('#funds').textContent(), await p.locator('#toast').textContent())
  assert.ok((await p.locator('#toast').textContent()).includes('complete'))
  assert.equal(errors.length, 0)
} finally {
  await b.close()
}
