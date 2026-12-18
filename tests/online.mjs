import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'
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
  browser = await chromium.launch({ executablePath: path, args: ['--enable-unsafe-swiftshader'] })
  const errors = []
  const start = async (kind) => {
    const page = await browser.newPage({ viewport: { width: 950, height: 600 } })
    page.on('pageerror', (e) => {
      console.error(e)
      errors.push(e)
    })
    page.on('console', (e) => {
      if (e.type() === 'error') console.log(e.text().slice(0, 280))
    })
    await page.goto(url + '/#room=RIDGE&Route=2&Traffic=0')
    await page.waitForSelector('#loading', { state: 'detached', timeout: 60000 })
    await page.keyboard.press('y')
    assert.equal(await page.inputValue('#roomCode'), 'RIDGE')
    assert.equal(await page.inputValue('#tourRoute'), '2')
    assert.equal(await page.inputValue('#tourTraffic'), '0')
    await page.selectOption('#tourCar', kind)
    await page.selectOption('#tourQuality', '2')
    await page.click('#depart')
    return page
  }
  const [a, b] = await Promise.all([start('12'), start('8')])
  const ready = async (p) => {
    const hud = p.locator('#roomStatus')
    try {
      await p.waitForFunction(
        () => document.getElementById('roomStatus').textContent.includes('2 online'),
        null,
        { timeout: 15000 }
      )
    } finally {
      console.log(await hud.textContent())
    }
  }
  await Promise.all([ready(a), ready(b)])
  mkdirSync('test-results', { recursive: true })
  await b.waitForFunction(() => /[1-9]\d* m$/.test(document.getElementById('roomStatus').textContent))
  await b.screenshot({ path: 'test-results/online.png' })
  await a.keyboard.down('w')
  await b.waitForFunction(
    () => parseInt(document.getElementById('roomStatus').textContent.split(' · ').at(-1)) > 6
  )
  await a.keyboard.up('w')
  await a.close()
  await b.waitForFunction(() => document.getElementById('roomStatus').textContent.includes('1 online'))
  assert.deepEqual(errors, [])
  console.log('Two browsers joined, moved and disconnected')
} finally {
  server.kill()
  await browser?.close()
}
