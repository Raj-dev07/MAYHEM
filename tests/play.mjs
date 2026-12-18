import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('captures', { recursive: true })
const mobile = process.argv.includes('--mobile')
const b = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
const width = mobile ? 800 : 960,
  height = mobile ? 360 : 540
const p = await b.newPage({
  viewport: { width, height },
  isMobile: mobile,
  hasTouch: mobile,
  deviceScaleFactor: mobile ? 2 : 1,
})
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
p.setDefaultTimeout(75000)
const snap = (name) =>
  p.screenshot({ path: 'captures/' + (mobile ? 'mobile' : 'pc') + '-' + name + '.jpg', quality: 90 })
const click = (a) => console.log('click', a) || p.locator('[data-action="' + a + '"]').click()
const key = (k) => p.keyboard.press(k)
const frames = (n) =>
  p.evaluate(
    (n) =>
      new Promise((resolve) => {
        const t = performance.now(),
          step = () => {
            if (--n <= 0) resolve(performance.now() - t)
            else requestAnimationFrame(step)
          }
        requestAnimationFrame(step)
      }),
    n,
  )
try {
  await p.goto(process.env.BASE || 'http://localhost:4173')
  await p.waitForSelector('#loading', { state: 'detached' })
  console.log(
    'loaded',
    await p.evaluate(() => {
      let gl = document.querySelector('#world').getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }),
  )
  await snap('menu')
  await click('settings')
  await p.locator('#stats').check()
  await p.selectOption('#quality', '0')
  await click('back')
  await click('start')
  await p.waitForSelector('#mini')
  await frames(3)
  await snap('drive')
  if (mobile) {
    const session = await p.context().newCDPSession(p)
    const touch = async (type, keys) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: await Promise.all(
          keys.map(async (k, id) => {
            const r = await p.locator('[data-key="' + k + '"]').boundingBox()
            return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }
          }),
        ),
      })
    await touch('touchStart', ['KeyW', 'KeyA'])
    await frames(6)
    await touch('touchEnd', [])
  } else await p.keyboard.down('w')
  const start = await p.locator('#mission').innerText()
  const ms = await frames(24)
  if (!mobile) await p.keyboard.up('w')
  const after = await p.locator('#mission').innerText()
  console.log(
    'Drive',
    start,
    after,
    await p.locator('#dashboard').innerText(),
    '24 frames',
    ms,
    'ms',
    24000 / ms,
    'FPS',
    await p.locator('#perf').innerText(),
  )
  assert.notEqual(start, after)
  await click('pause')
  await click('reset')
  if (mobile) await p.locator('[data-key=KeyE]').tap()
  else await key('e')
  await frames(3)
  assert.match(await p.locator('#dashboard').innerText(), /ENTER/)
  await snap('foot')
  if (mobile) {
    await p.locator('[data-key=KeyE]').tap()
  } else {
    await p.keyboard.down('w')
    await frames(3)
    await p.keyboard.up('w')
    await key('e')
  }
  await frames(2)
  assert.match(await p.locator('#dashboard').innerText(), /KM/)
  await click('missions')
  await click('job-4')
  await frames(3)
  await snap('boat')
  console.log('boat', await p.locator('#mission').innerText())
  await click('garage')
  await click('car-18')
  await p.keyboard.down('q')
  await frames(8)
  await p.keyboard.up('q')
  await snap('flight')
  console.log('heli', await p.locator('#dashboard').innerText())
  await click('map')
  await snap('map')
  await click('gps-1')
  await click('pause')
  await click('save')
  await p.waitForSelector('[data-action=load]')
  await click('title')
  await click('load')
  await frames(2)
  assert.match(await p.locator('#dashboard').innerText(), /ALT/)
  console.log('load ok', await p.locator('#mission').innerText())
  assert.equal(errors.length, 0)
} finally {
  await b.close()
}
