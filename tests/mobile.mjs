import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
const path =
  process.env.CHROME_PATH ||
  [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => existsSync(p))
const server = spawn(process.execPath, ['serve.mjs'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  const [msg] = await once(server.stdout, 'data')
  const url = msg.toString().trim().split(' ').at(-1)
  browser = await chromium.launchPersistentContext('', {
    executablePath: path,
    args: ['--enable-unsafe-swiftshader'],
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  const context = browser
  const p = await context.newPage()
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 300))
  })
  await p.goto(url)
  const loaded = () => p.waitForSelector('#loading', { state: 'detached', timeout: 60000 })
  await loaded()
  const pixels = await p.locator('#scene').evaluate((canvas) => canvas.width * canvas.height)
  assert.ok(pixels > 0 && pixels <= 355000, 'Mobile rendering should stay within its pixel budget')
  await p.waitForFunction(() => navigator.serviceWorker.controller)
  const display = await p.evaluate(async () => {
    const response = await fetch(document.querySelector('link[rel="manifest"]').href)
    return (await response.json()).display
  })
  assert.equal(display, 'browser')
  await p.waitForFunction(() => document.querySelector('#offlineStatus').textContent.includes('Ready offline'))
  const assets = await p.evaluate(async () => [...(await caches.keys())])
  assert.ok(assets.some((key) => key.startsWith('bayline:')))
  await context.setOffline(true)
  const response = await p.reload()
  assert.ok(response.fromServiceWorker())
  await loaded()
  await p.tap('#tourButton')
  await p.selectOption('#tourCar', '13')
  await p.selectOption('#tourRoute', '2')
  await p.tap('#depart')
  await p.waitForFunction(() => document.querySelector('#carname').textContent.includes('R35'))
  await p.screenshot({ path: 'test-results/mobile-browser.png' })
  assert.deepEqual(errors, [])
  console.log('Browser mode, offline launch and touch Free Drive passed')
} finally {
  server.kill()
  await browser?.close()
}
