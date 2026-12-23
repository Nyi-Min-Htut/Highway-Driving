import { bytes } from './assets.js'
import { exhaustLoop, exhaustProfile, referenceRPM } from './exhaust.js'
import { specs } from './fleet.js'
// Synthesized layers plus a bundled CC0 combustion recording.
export class AudioMix {
  constructor() {
    this.muted = false
    this.channel = 0
    this.beat = 0
    this.next = 0
  }
  get station() {
    return ['Off', 'Coast FM', 'After Hours', 'Velvet Room'][this.channel]
  }
  start() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.master = ctx.createGain()
      this.master.gain.value = 0.42
      this.master.connect(ctx.destination)
      ctx
        .decodeAudioData(bytes('engine.mp3'))
        .then((buffer) => {
          const source = ctx.createBufferSource(),
            g = ctx.createGain()
          source.buffer = buffer
          source.loop = true
          g.gain.value = 0
          source.connect(g).connect(this.master)
          source.start()
          this.bed = { source, g }
        })
        .catch(() => console.warn('Engine recording unavailable, using synthesized exhaust'))
      this.buffers = new Map()
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
        d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      this.noise = noise
      this.intake = this.noiseLoop('bandpass', 365)
      this.inverter = this.osc(395, 'sine', 0)
      this.turbo = this.noiseLoop('bandpass', 1450, 3.2)
      this.traffic = this.noiseLoop('bandpass', 155)
      this.traction = this.osc(80, 'sine', 0)
      this.wind = this.noiseLoop('lowpass', 540)
      this.rain = this.noiseLoop('bandpass', 2850)
      this.tires = this.noiseLoop('bandpass', 1300)
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  changeEngine(kind, time) {
    if (this.exhaust) {
      const { source, gain } = this.exhaust
      gain.gain.setTargetAtTime(0, time, 0.022)
      source.stop(time + 0.14)
      this.exhaust = null
    }
    this.kind = kind
    if (kind == null) return
    const profile = exhaustProfile(kind)
    if (!profile) return
    const ctx = this.ctx
    if (!this.buffers.has(kind)) {
      const samples = exhaustLoop(kind)
      const buffer = ctx.createBuffer(1, samples.length, samples.length)
      buffer.copyToChannel(samples, 0)
      this.buffers.set(kind, buffer)
    }
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    source.buffer = this.buffers.get(kind)
    source.loop = true
    filter.type = 'lowpass'
    filter.Q.value = 0.45
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(this.master)
    source.start()
    this.exhaust = { source, gain, filter, profile }
  }
  noiseLoop(type, frequency, q = 1) {
    const source = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain()
    source.buffer = this.noise
    source.loop = true
    filter.Q.value = q
    filter.type = type
    filter.frequency.value = frequency
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(this.master)
    source.start(0, Math.random() * this.noise.duration)
    return { level: gain.gain, frequency: filter.frequency }
  }
  osc(freq, type, volume) {
    const a = this.ctx.createOscillator(),
      g = this.ctx.createGain()
    a.type = type
    a.frequency.value = freq
    g.gain.value = volume
    a.connect(g)
    g.connect(this.master)
    a.start()
    return { a, g }
  }
  note(freq, length, vol = 0.16, delay = 0, type = 'sine', end = 0) {
    const ctx = this.ctx,
      start = ctx.currentTime + delay
    const o = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator(),
      g = ctx.createGain()
    if (type === 'noise') o.buffer = this.noise
    else {
      o.type = type
      o.frequency.value = freq
      if (end) o.frequency.exponentialRampToValueAtTime(end, start + length)
    }
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(vol, start + 0.009)
    g.gain.exponentialRampToValueAtTime(0.0001, start + length)
    o.connect(g)
    g.connect(this.master)
    o.start(start)
    o.stop(start + length + 0.02)
  }
  play(name, kind) {
    if (!this.ctx || this.muted) return
    if (name === 'suspension') {
      this.note(105, 0.19, 0.16, 0, 'sine', 38)
      this.note(0, 0.072, 0.047, 0.02, 'noise')
    }
    if (name === 'latch') {
      this.note(0, 0.055, 0.12, 0, 'noise')
      this.note(1240, 0.09, 0.062, 0.011, 'triangle', 318)
      this.note(189, 0.157, 0.18, 0.061, 'triangle', 57)
    }
    if (name === 'seat' || name === 'guard' || name === 'scuffle') {
      const blow = name === 'scuffle'
      this.note(0, blow ? 0.123 : 0.14, blow ? 0.21 : 0.071, 0, 'noise')
      this.note(blow ? 171 : 122, 0.23, blow ? 0.39 : 0.19, 0.006, 'triangle', 37)
      this.note(68, 0.25, 0.18, 0.027, 'sine', 35)
    }
    if (name === 'ignition' && (kind === 16 || kind === 20)) {
      this.note(495, 0.35, 0.075)
      this.note(742, 0.39, 0.065, 0.12)
      return
    }
    if (name === 'ignition') {
      for (let j = 0; j < 3; j++) this.note(74 + j * 13, 0.072, 0.12, j * 0.056, 'sawtooth', 45)
      this.note(49, 0.58, 0.17, 0.131, 'triangle', 147)
      this.note(93, 0.73, 0.085, 0.21, 'sawtooth', 39)
    }
    if (name === 'impatient' || name === 'protest') {
      for (const f of [384, 466]) {
        this.note(f, 0.22, 0.061, 0, 'triangle')
        this.note(f, 0.32, 0.053, 0.211, 'triangle')
      }
    }
    if (name === 'mag') {
      this.note(0, 0.036, 0.15, 0, 'noise')
      this.note(1640, 0.048, 0.06, 0.032, 'triangle', 570)
      this.note(0, 0.06, 0.084, 0.126, 'noise')
    }
    if (name === 'fire' || name === 'returnFire') {
      const v = name === 'fire' ? 1 : 0.46
      this.note(0, 0.117, 0.74 * v, 0, 'noise')
      this.note(153, 0.248, 0.65 * v, 0, 'triangle', 35)
      this.note(76, 0.34, 0.68 * v, 0, 'sine', 32)
      this.note(0, 0.34, 0.108 * v, 0.105, 'noise')
      this.note(0, 0.38, 0.048 * v, 0.231, 'noise')
    }
    if (name === 'foot' || name === 'land') {
      const landing = name === 'land'
      this.note(108 + Math.random() * 20, 0.146, landing ? 0.28 : 0.13, 0, 'sine', 41)
      this.note(0, landing ? 0.18 : 0.068, landing ? 0.074 : 0.025, 0.009, 'noise')
    }
    if (name === 'impact') {
      this.note(84, 0.56, 0.51, 0.025, 'triangle', 24)
      for (let i = 0; i < 8; i++) {
        this.note(410 + Math.random() * 1490, 0.125, 0.042, i * 0.044, 'sine', 190 + Math.random() * 130)
        this.note(0, 0.17, 0.09 / (1 + i * 0.5), i * 0.053, 'noise')
      }
    }
    if (name === 'horn') {
      this.note(310, 0.48, 0.18, 0, 'sawtooth')
      this.note(392, 0.52, 0.14, 0, 'triangle')
    }
    if (name === 'impact' || name === 'door') {
      this.note(130, 0.38, 0.56, 0, 'sine', 28)
      this.note(0, name === 'impact' ? 0.36 : 0.11, 0.31, 0, 'noise')
    }
    if (name === 'note' || name === 'cash')
      for (const [i, f] of (name === 'cash' ? [554, 659, 831, 1108] : [700, 950]).entries())
        this.note(f, 0.31, 0.16, 0.085 * i)
    if (name === 'thunder') this.note(0, 1.5, 0.27, 0.35, 'noise')
    if (name === 'alert') this.note(433, 0.39, 0.17, 0, 'triangle', 146)
  }
  update(s, paused, inside = false) {
    if (!this.ctx) return
    const time = this.ctx.currentTime
    this.master.gain.setTargetAtTime(
      this.muted || paused ? 0 : inside ? (s.car?.kind === 20 ? 0.17 : 0.32) : 0.42,
      time,
      0.045
    )
    const c = s.car,
      v = c ? Math.abs(c.v) : 0
    const set = (o, f, volume) => {
      o.a.frequency.setTargetAtTime(f, time, 0.073)
      o.g.gain.setTargetAtTime(volume, time, 0.09)
    }
    const engine = c && specs[c.kind].engine
    if (this.kind !== c?.kind) {
      this.loaded = this.shifting = false
      this.changeEngine(c?.kind, time)
    }
    const rpm = c?.rpm || 0
    const electric = engine === 'Electric'
    const hybrid = engine === 'V8 hybrid'
    const firing = !!this.exhaust && rpm > 350
    const rev = Math.min(1, rpm / (specs[c?.kind]?.redline || 8100))
    const torque = c?.shift > 0.06 ? 0.34 : c?.braking ? 0.38 : 0.47 + 0.53 * (c?.throttle || 0)
    const spool = engine?.includes('Turbo') ? c.pressure || 0 : 0
    this.turbo.frequency.setTargetAtTime(850 + spool * 1650, time, 0.09)
    this.turbo.level.setTargetAtTime(spool * torque * 0.075, time, 0.07)
    if (this.exhaust) {
      const { source, filter, gain, profile } = this.exhaust
      const idle = Math.max(0, 1 - rpm / 1600)
      const flutter = idle * (Math.sin(time * 23) + Math.sin(time * 37)) * 18
      source.playbackRate.setTargetAtTime(Math.max(0.25, (rpm + flutter) / referenceRPM), time, 0.042)
      filter.frequency.setTargetAtTime(
        profile.cutoff * (0.24 + 0.48 * rev + 0.43 * torque) * (inside ? 0.64 : 1),
        time,
        0.07
      )
      const level = profile.level * (0.23 + rev * 0.11) * torque * (c.boosting ? 1.12 : 1)
      gain.gain.setTargetAtTime(firing ? level : 0, time, 0.029)
    }
    const loaded = c && c.throttle > 0.54 && !(c.shift > 0)
    if (spool > 0 && this.loaded && this.vehicle === c && this.spool > 0.39 && !loaded && !paused) {
      const p = this.spool
      this.note(0, 0.12 + p * 0.21, 0.073 * p, 0, 'noise')
      if (c.kind === 12)
        for (let i = 0; i < 1 + 4 * p; i++) {
          const t = 0.033 + i * (0.081 - 0.023 * p) + i * i * 0.004,
            amp = 0.085 * p * Math.exp(-0.39 * i)
          this.note(0, 0.046, amp, t, 'noise')
        }
    }
    if (c && this.vehicle === c && c.shift > 0 && !this.shifting && !paused)
      this.note(126, 0.075, 0.06, 0, 'sine', 44)
    this.shifting = c?.shift > 0
    this.vehicle = c
    this.loaded = loaded
    this.spool = spool
    if (this.bed) {
      this.bed.source.playbackRate.setTargetAtTime(0.56 + rev * 1.02, time, 0.06)
      this.bed.g.gain.setTargetAtTime(firing ? torque * this.exhaust.profile.level * 0.075 : 0, time, 0.07)
    }
    let nearest = 32
    for (const car of s.cars) {
      if (car === c || !car.active || Math.abs(car.v) <= 2) continue
      const dx = car.x - s.player.x,
        dz = car.z - s.player.z
      if (Math.abs(dx) < nearest && Math.abs(dz) < nearest) nearest = Math.min(nearest, Math.hypot(dx, dz))
    }
    this.traffic.level.setTargetAtTime((1 - nearest / 32) * (inside ? 0.045 : 0.1), time, 0.12)
    // A moving EV or a hybrid coasting with the engine off has a subdued drive whine.
    const motor = electric || (hybrid && !firing)
    const whine = motor ? Math.min(v / 9, 1) * (hybrid ? 0.004 : 0.012) : 0
    set(this.inverter, 225 + v * 18, whine * (c?.braking ? 0.85 : torque * 0.65))
    set(this.traction, 62 + v * 6.5, whine * torque)
    this.intake.frequency.setTargetAtTime(230 + rev * 750, time, 0.06)
    this.intake.level.setTargetAtTime(
      firing ? (0.026 + rev * 0.12) * torque * this.exhaust.profile.level : 0,
      time,
      0.06
    )
    this.rain.level.setTargetAtTime(s.rain * (c ? 0.069 : 0.125), time, 0.19)
    this.wind.level.setTargetAtTime(0.016 + Math.min(0.18, v * v * 0.00007) + s.rain * 0.09, time, 0.18)
    this.tires.level.setTargetAtTime(
      c?.braking && v > 5 ? 0.11 : v * 0.00072 + Math.min(0.1, (c?.slip || 0) * 0.009),
      time,
      0.09
    )
    if (!paused && !this.muted && c && this.channel && time >= this.next) {
      if (this.channel === 3) {
        // A swung minor-key piano trio for the Palm Club station.
        const beat = this.beat++ % 32
        const root = 55 * 2 ** ([0, 5, 2, 7][beat >> 3] / 12)
        const chord = beat >> 3 === 3 ? [4, 10, 14] : [3, 7, 10]
        this.next = time + (beat % 2 ? 0.232 : 0.42)
        if (!(beat % 2)) this.note(root * [1, 1.5, 1.78, 1.5][(beat % 8) >> 1], 0.42, 0.24, 0, 'triangle')
        if ([0, 3, 6].includes(beat % 8))
          for (const [i, n] of chord.entries()) {
            const f = 4 * root * 2 ** (n / 12)
            this.note(f, 0.84, 0.055, 0.013 * i)
            this.note(f * 2.014, 0.34, 0.019, 0.013 * i)
          }
        this.note(0, beat % 4 === 2 ? 0.17 : 0.065, 0.019, 0, 'noise')
        return
      }
      const i = this.beat++ % 32,
        fast = this.channel === 2,
        root = (fast ? 82.41 : 65.41) * 2 ** ([0, 5, 7, 3][i >> 3] / 12)
      this.next = time + (fast ? 0.135 : 0.158)
      if (i % 4 === 0) this.note(151, 0.18, 0.34, 0, 'sine', 38)
      if (i % 4 === 2) this.note(0, 0.084, 0.068, 0, 'noise')
      if (i % 8 === 4) this.note(0, 0.17, 0.082, 0, 'noise')
      if (i % 2 === 0) this.note(root * (i % 8 === 6 ? 2 : 1), 0.26, 0.24, 0, 'triangle')
      if (i % 3 === 1 || i % 8 === 0)
        this.note(root * [4, 6, 8, 4.75, 5.34][i % 5], 0.42, 0.095, 0, fast ? 'triangle' : 'sine')
    }
  }
}
