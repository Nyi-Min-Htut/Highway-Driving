import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'

const { outputFiles } = await build({
  entryPoints: ['src/audio.js'],
  bundle: true,
  write: false,
  globalName: 'Sound',
  format: 'iife',
})
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
    ].find((p) => existsSync(p)),
})
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: outputFiles[0].text })
  const results = await page.evaluate(async (mp3) => {
    const rate = 44100
    const ctx = new OfflineAudioContext(1, rate * 8, rate)
    window.AudioContext = function () {
      return ctx
    }
    window.BAYLINE_FILES = { 'engine.mp3': mp3 }
    const audio = new Sound.AudioMix()
    audio.start()
    for (let n = 0; n < 100 && !audio.bed; n++) await new Promise((done) => setTimeout(done, 10))
    if (!audio.bed) throw Error('Missing engine recording')
    const stats = []
    const states = [
      [0, 920],
      [12, 4500],
      [16, 3000],
      [20, 0],
      [20, 3000],
      [22, 7500],
      [21, 3100],
      [null, 0],
    ]
    const update = ([kind, rpm]) => {
      const car =
        kind === null
          ? null
          : { kind, rpm, throttle: rpm > 1000 ? 1 : 0, v: rpm === 920 ? 0 : 14, pressure: 0.8 }
      audio.update({ car, cars: [], rain: 0 }, false)
    }
    update(states[0])
    const stops = states.slice(1).map((_, i) => ctx.suspend(i + 1))
    const rendered = ctx.startRendering()
    for (let i = 0; i < states.length; i++) {
      if (i < stops.length) await stops[i]
      else await rendered
      stats.push({
        ev: audio.inverter.g.gain.value,
        exhaust: audio.exhaust?.gain.gain.value || 0,
        bed: audio.bed.g.gain.value,
      })
      if (i < stops.length) {
        update(states[i + 1])
        await ctx.resume()
      }
    }
    const signal = (await rendered).getChannelData(0)
    return stats.map((s, i) => {
      const samples = signal.subarray(i * rate + rate / 2, (i + 1) * rate)
      return {
        ...s,
        rms: Math.sqrt(samples.reduce((a, x) => a + x * x, 0) / samples.length),
        peak: samples.reduce((a, x) => Math.max(a, Math.abs(x)), 0),
      }
    })
  }, readFileSync('assets/engine.mp3').toString('base64'))
  console.table(results)
  for (const [i, s] of results.entries()) {
    assert.ok(s.rms > 0 && s.peak < 1)
    if (i === 2 || i === 3 || i === 7) assert.ok(s.bed < 0.0001 && s.exhaust < 0.0001)
    else assert.ok(s.bed > 0.001 && s.exhaust > 0.01)
    if (i === 2 || i === 3) assert.ok(s.ev > 0.0001)
    else assert.ok(s.ev < 0.0001)
  }
} finally {
  await browser.close()
}
