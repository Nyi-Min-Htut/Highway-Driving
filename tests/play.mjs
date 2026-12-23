import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { club } from '../src/ledger.js'
import { drops, garageSites, jobs } from '../src/streets.js'
mkdirSync('test-results', { recursive: true })
const path =
  process.env.CHROME_PATH ||
  [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => existsSync(p))
const browser = await chromium.launch({
  executablePath: path,
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (msg.type() !== 'debug') console.log(msg.type(), msg.text())
  })
  page.on('pageerror', (e) => {
    errors.push(e.stack)
    console.error(e.stack)
  })
  const go = async (file) => {
    await page.goto(pathToFileURL(resolve(file)).href + (file === 'index.html' ? '' : '?manual'))
    await page.waitForSelector('#loading', { state: 'detached', timeout: 30000 })
  }
  const shot = async (name) => page.screenshot({ path: 'test-results/' + name + '.png', timeout: 30000 })
  const press = (key) => page.keyboard.press(key)
  const step = (n) => page.evaluate((n) => window.testGame.step(n), n)
  const info = () =>
    page.evaluate(() => {
      const t = window.testGame,
        s = t.game,
        p = s.player
      return {
        x: p.x,
        z: p.z,
        h: p.h,
        job: s.save.job,
        stage: s.step,
        money: s.save.money,
        car: !!s.car,
        mode: t.mode(),
        time: s.time,
      }
    })
  await go('index.html')
  await page.waitForTimeout(450)
  await shot('view')
  await press('m')
  await page.locator('#world').waitFor({ state: 'visible' })
  await shot('map')
  await press('Escape')
  await press('f')
  await page.waitForFunction(() => document.getElementById('speed').hidden)
  await shot('walk')
  await press('f')
  await press('Escape')
  await shot('menu')
  await go('test-results/test.html')
  await press('l')
  const parked = await info()
  for (let i = 0; i < 6; i++) await press('ArrowRight')
  await step(0.5)
  assert.equal((await info()).time, parked.time)
  assert.equal(await page.locator('#model').textContent(), 'Nissan Skyline GT-R')
  await shot('collection')
  await press('Enter')
  assert.equal(await page.evaluate(() => testGame.game.car.kind), 12)
  for (let i = 0; i < 3; i++) await press('c')
  await press('n')
  await step(2.8)
  await shot('skyline-rain')
  await press('n')
  await press('c')
  await step(1.8)
  await press('f')
  await step(0.7)
  assert.ok(
    await page.evaluate(
      () => testGame.vehicles.get(testGame.game.home).g.getObjectByName('front-door') !== undefined
    )
  )
  await shot('skyline-door')
  await step(1.23)
  assert.equal((await info()).car, false)
  await page.evaluate(() => {
    const s = testGame.game
    const cab = s.cars.find((c) => c.curb)
    Object.assign(s.hero, { x: cab.x - 1.66, z: cab.z + 0.44 })
    testGame.step(0.06)
  })
  await press('f')
  await step(1.42)
  assert.equal(await page.evaluate(() => testGame.game.access.stage), 'resist')
  await shot('struggle')
  await press('f')
  await step(1.53)
  await shot('stumble')
  await step(1.52)
  assert.ok(
    await page.evaluate(() => {
      const s = testGame.game
      return (
        s.car?.kind === 5 &&
        !s.car.driver &&
        !s.car.door &&
        s.hero.hp === 100 &&
        !s.heat &&
        s.people.at(-1).look > 0
      )
    })
  )
  await page.evaluate(() => localStorage.removeItem('bayline.save.v1'))
  await go('test-results/test.html')
  await press('i')
  const frozen = await info()
  await step(0.8)
  assert.equal((await info()).time, frozen.time)
  await shot('showcase')
  await press('i')
  // Drive from the dashboard, then switch to the optional job with real input.
  await press('u')
  for (let i = 0; i < 3; i++) await press('c')
  await step(0.55)
  await shot('cockpit')
  assert.ok(await page.evaluate(() => testGame.camera.position.y < 1.1))
  await press('c')
  await press('u')
  await press('k')
  await press('f')
  await step(1.94)
  await press('e')
  await step(0.44)
  assert.ok(await page.locator('#reticle').isVisible())
  for (let i = 0; i < 4; i++) {
    await page.mouse.click(720, 450, { button: 'right' })
    await step(0.026)
    await page.mouse.click(720, 450)
    await step(0.035)
    if (i === 0) await shot('black-ledger')
    await step(0.28)
  }
  assert.equal(await page.evaluate(() => testGame.game.ledger.phase), 'case')
  assert.equal(await page.evaluate(() => testGame.game.hero.ammo), 6)
  await page.evaluate(() => {
    const s = testGame.game
    Object.assign(s.hero, { x: s.target.x, z: s.target.z })
    testGame.step(0.03)
  })
  assert.equal(await page.evaluate(() => testGame.game.ledger.phase), 'escape')
  await press('r')
  await page.evaluate((club) => {
    const s = testGame.game
    Object.assign(s.car, { x: club.x + 7, z: club.z })
    testGame.step(0.045)
  }, club)
  assert.equal((await info()).money, 3100)
  await page.evaluate(() => localStorage.removeItem('bayline.save.v1'))
  await go('test-results/test.html')
  // The standalone file must load the rig and texture decoders without a server.
  await press('u')
  await press('f')
  await step(1.94)
  assert.equal(await page.locator('#hud').isVisible(), false)
  assert.ok(
    await page.evaluate(() => {
      const bones = testGame.hero.root.getObjectByProperty('isSkinnedMesh', true).skeleton.bones
      return (
        ['head', 'wrist-1', 'wrist1', 'knee1', 'knee-1'].every((name) =>
          bones.some((b) => b.name === name)
        ) && testGame.hero.root.visible
      )
    })
  )
  await press('c')
  await press('c')
  await page.keyboard.down('b')
  await step(0.65)
  await shot('portrait-driver')
  await page.keyboard.up('b')
  await press('c')
  await press('h')
  await step(1.1)
  await shot('wave')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await step(0.76)
  await shot('sprint')
  await page.keyboard.down('Space')
  await step(0.3)
  assert.ok(await page.evaluate(() => testGame.game.hero.jump > 0.5))
  await page.keyboard.up('Space')
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  await press('r')
  await press('n')
  await press('t')
  await step(3)
  await shot('rain')
  assert.ok(await page.evaluate(() => testGame.game.rain > 0.95 && testGame.game.day < 0.05))
  // Inspect real geometry before and after an impact and a garage repair.
  await press('n')
  await press('t')
  await step(3)
  const impact = await page.evaluate(() => {
    const { game, vehicles, step } = testGame
    const c = game.car
    const [near] = vehicles.get(c).levels
    const pristine = near.original.attributes.position.array
    c.v = -12
    game.impact(39, false)
    c.v = 0
    step(0.09)
    const bent = near.body.geometry.attributes.position.array
    return {
      changed: bent.some((v, i) => Math.abs(pristine[i] - v) > 0.1),
      intact: bent.every((v, i) => pristine[i - (i % 3) + 2] > 0 || v === pristine[i]),
      unique: near.body.geometry !== near.original,
      wingDetached:
        !vehicles.get(c).g.getObjectByName('active-aero') &&
        !!testGame.scene.getObjectByName('active-aero'),
    }
  })
  assert.deepEqual(impact, { changed: true, intact: true, unique: true, wingDetached: true })
  await shot('collision')
  await step(0.68)
  await shot('dent')
  assert.ok(
    await page.evaluate((p) => {
      const { game, vehicles, step } = testGame
      const [near] = vehicles.get(game.car).levels
      Object.assign(game.car, p)
      if (!game.purchase('fix')) return false
      step(0.025)
      return (
        near.body.geometry === near.original && !!vehicles.get(game.car).g.getObjectByName('active-aero')
      )
    }, garageSites[0])
  )
  await page.evaluate(() => localStorage.removeItem('bayline.save.v1'))
  await go('test-results/test.html')
  const bad = await page.evaluate(
    (points) => {
      const { game } = window.testGame
      return points.filter(({ x, z }) =>
        game.solids.some((b) => Math.abs(x - b.x) < b.w + 0.41 && Math.abs(z - b.z) < b.d + 0.41)
      )
    },
    [...drops, ...garageSites, ...jobs.flatMap((j) => j.steps.map(([x, z]) => ({ x, z })))]
  )
  console.log('Blocked locations', bad)
  assert.deepEqual(bad, [])
  await page.keyboard.down('w')
  await step(8.7)
  await page.keyboard.up('w')
  console.log('Pickup', await info())
  assert.equal((await info()).stage, 1)
  await shot('pickup')
  await press('f')
  assert.ok((await info()).car, 'Cannot bail at high speed')
  await page.keyboard.down('s')
  await step(3.2)
  await page.keyboard.up('s')
  await press('f')
  await step(1.95)
  assert.equal((await info()).car, false)
  await page.keyboard.down('a')
  await step(0.35)
  await page.keyboard.up('a')
  await press('f')
  await step(2.7)
  assert.equal((await info()).car, true)
  await page.evaluate(() => Object.assign(testGame.game.car, { x: 111, z: -155, v: 0 }))
  await step(0.05)
  console.log('Handoff', await info())
  assert.equal((await info()).job, 1)
  await press('m')
  await page.locator('#world').click({ position: { x: 90, y: 90 } })
  assert.ok(await page.evaluate(() => !!testGame.game.gps))
  await page.locator('[data-do=clearGPS]').click()
  assert.equal((await info()).mode, '')
  await page.evaluate(() => Object.assign(testGame.game.car, { x: -76, z: 117, v: 0 }))
  await press('g')
  assert.equal((await info()).mode, 'garage')
  await page.locator('#engine').click()
  await page.locator('#paints button').nth(1).click()
  assert.equal((await info()).money, 1150)
  await shot('garage')
  await press('Escape')
  await press('t')
  await step(2)
  await shot('night')
  await press('Escape')
  const before = await info()
  await step(0.5)
  assert.equal((await info()).time, before.time)
  await press('Escape')
  await page.reload()
  await page.waitForSelector('#loading', { state: 'detached' })
  assert.equal((await info()).money, 1150)
  assert.equal((await info()).job, 1)
  await page.setViewportSize({ width: 820, height: 450 })
  await page.waitForTimeout(300)
  await step(0.1)
  await page.waitForTimeout(120)
  await shot('compact')
  console.log('Saved state', await info())
  await page.setViewportSize({ width: 1360, height: 800 })
  await press('y')
  await page.selectOption('#tourRoute', '2')
  await page.locator('#depart').click()
  await step(0.22)
  assert.equal(await page.evaluate(() => testGame.game.home.kind), 16)
  await shot('highlands')
  await page.waitForFunction(() => testGame.audio.bed?.source.buffer.duration > 0)

  await page.keyboard.down('w')
  await step(2.5)
  await page.keyboard.up('w')
  assert.ok(await page.evaluate(() => testGame.game.trip.meters > 15))
  await press('n')
  for (let n = 0; n < 3; n++) await press('c')
  await press('o')
  for (let n = 0; n < 14; n++) await step(0.11)
  await shot('rain-off')
  await press('o')
  await press('o')
  await press('o')
  for (let n = 0; n < 6; n++) await step(0.1)
  await shot('rain-high')
  assert.equal(await page.evaluate(() => testGame.game.wipe), 4)
  await press('j')
  assert.ok(await page.evaluate(() => !testGame.game.trip && testGame.game.running))
  await press('y')
  await page.selectOption('#tourMood', '4')
  assert.equal(await page.inputValue('#tourSky'), '4')
  await page.selectOption('#tourCar', '20')
  await page.click('#depart')
  await step(1.9)
  await shot('hybrid')
  await press('y')
  await page.selectOption('#tourMood', '6')
  await page.selectOption('#tourCar', '12')
  await page.click('#depart')
  await page.keyboard.down('w')
  await step(2)
  await press(']')
  await step(0.1)
  assert.equal(await page.evaluate(() => testGame.game.car.gear), 2)
  await page.keyboard.up('w')
  await press('j')
  await press('r')
  await step(2)
  await press('f')
  await step(2.4)
  await page.evaluate(() => {
    const s = testGame.game,
      p = s.hero
    Object.assign(s.people[0], { x: p.x, z: p.z - 1.1, panic: 0, h: Math.PI })
    p.h = 0
  })
  await press('2')
  await step(0.36)
  assert.equal(await page.evaluate(() => testGame.game.people[0].health), 56)
  await shot('kick')
  const phone = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  })
  phone.on('pageerror', (e) => errors.push(e.stack))
  await phone.goto(pathToFileURL(resolve('index.html')).href)
  await phone.waitForSelector('#loading', { state: 'detached' })
  await phone.locator('#touchAction').waitFor()
  await phone.waitForTimeout(450)
  await phone.screenshot({ path: 'test-results/mobile.png' })
  await phone.locator('#fleetButton').tap()
  await phone.locator('#nextCar').tap()
  assert.equal(await phone.locator('#model').textContent(), 'BMW M3')
  await phone.screenshot({ path: 'test-results/mobile-collection.png' })
  await phone.locator('#leaveCollection').tap()
  await phone.locator('#touchAction').tap()
  await phone.waitForFunction(() => document.getElementById('speed').hidden)
  await phone.locator('[data-do="punch"]').tap()
  await phone.locator('#touchGun').tap()
  await phone.locator('#touchShoot').tap()
  await phone.waitForFunction(() => document.getElementById('magazine').textContent.includes('09'))
  await phone.screenshot({ path: 'test-results/mobile-aim.png' })
  await phone.locator('#touchGun').tap()
  await phone.locator('#radar').tap()
  await phone.locator('#world').waitFor()
  await phone.locator('#close').tap()
  await phone.locator('#touchAction').tap()
  await phone.waitForFunction(() => !document.getElementById('speed').hidden)
  await phone.setViewportSize({ width: 390, height: 844 })
  await phone.waitForTimeout(650)
  await phone.screenshot({ path: 'test-results/portrait.png' })
  await phone.setViewportSize({ width: 844, height: 390 })
  await phone.reload()
  await phone.waitForSelector('#loading', { state: 'detached' })
  await phone.locator('#tourButton').tap()
  await phone.selectOption('#tourRoute', '5')
  await phone.selectOption('#tourQuality', '0')
  await phone.locator('#depart').tap()
  await phone.locator('#wipeButton').tap()
  await phone.waitForFunction(() => document.getElementById('wipeButton').textContent.includes('Off'))
  await phone.screenshot({ path: 'test-results/mobile-drive.png' })
  await phone.close()
  assert.deepEqual(errors, [])
  console.log('Browser checks passed')
} finally {
  await browser.close()
}
