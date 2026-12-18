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
      const data = Uint8Array.from(atob(BAYLINE_FILES['engine.mp3']), (ch) => ch.charCodeAt(0))
      ctx
        .decodeAudioData(data.buffer)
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
        .catch(() => console.warn('Engine recording unavailable, using oscillator mix'))
      this.motor = this.osc(41, 'sawtooth', 0)
      this.cylinders = this.osc(110, 'triangle', 0)
      this.traffic = this.osc(55, 'triangle', 0)
      this.sub = this.osc(39, 'triangle', 0)
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
        d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      this.noise = noise
      this.intake = this.noiseLoop('bandpass', 365)
      this.inverter = this.osc(395, 'sine', 0)
      this.turbo = this.osc(850, 'sine', 0)
      this.wind = this.noiseLoop('lowpass', 540)
      this.rain = this.noiseLoop('bandpass', 2850)
      this.tires = this.noiseLoop('bandpass', 1300)
      this.overtone = this.osc(80, 'triangle', 0)
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  noiseLoop(type, frequency) {
    const source = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain()
    source.buffer = this.noise
    source.loop = true
    filter.type = type
    filter.frequency.value = frequency
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(this.master)
    source.start()
    return gain.gain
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
    if (name === 'ignition' && kind === 16) {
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
    const pulses =
      {
        L13A: 2,
        'V8 hybrid': 4,
        I4: 2,
        I6: 3,
        'I6 Turbo': 3,
        'V6 Turbo': 3,
        'V8 Turbo': 4,
        V10: 5,
        V12: 6,
      }[engine] || 3
    const rpm = c ? (c.rpm / 60) * (c.kind === 4 ? 1.45 : pulses * 0.39) + Math.sin(s.time * 23) * 1.1 : 30
    const torque = c?.shift > 0.06 ? 0.34 : c?.braking ? 0.38 : 0.47 + 0.53 * (c?.throttle || 0)
    const spool = engine?.includes('Turbo') ? c.pressure || 0 : 0
    set(this.turbo, 780 + spool * 1560, 0.021 * spool)
    const loaded = c && c.throttle > 0.54 && !(c.shift > 0)
    if (this.loaded && this.vehicle === c && this.spool > 0.39 && !loaded && !paused) {
      const p = this.spool
      this.note(0, 0.12 + p * 0.21, 0.073 * p, 0, 'noise')
      if (c.kind === 12)
        for (let i = 0; i < 1 + 4 * p; i++) {
          const t = 0.033 + i * (0.081 - 0.023 * p) + i * i * 0.004,
            amp = 0.085 * p * Math.exp(-0.39 * i)
          this.note(670 + 370 * p - i * 88, 0.075, amp, t, 'triangle', 310)
          this.note(0, 0.046, amp, t, 'noise')
        }
    }
    if (c && this.vehicle === c && c.shift > 0 && !this.shifting && !paused)
      this.note(182, 0.09, 0.082, 0, 'triangle', 54)
    this.shifting = c?.shift > 0
    this.vehicle = c
    this.loaded = loaded
    this.spool = spool
    if (this.bed) {
      this.bed.source.playbackRate.setTargetAtTime(c?.rpm ? 0.48 + c.rpm / 3950 : 1, time, 0.06)
      this.bed.g.gain.setTargetAtTime(
        c && c.rpm > 350 && engine !== 'Electric' ? torque * (c.kind === 20 ? 0.064 : 0.18) : 0,
        time,
        0.07
      )
    }
    const passing = s.cars
      .filter((car) => car !== c && car.active && Math.abs(car.v) > 2)
      .reduce(
        (best, car) => {
          const dx = car.x - s.player.x,
            dz = car.z - s.player.z,
            d = Math.hypot(dx, dz)
          if (d >= best.d) return best
          return {
            d,
            f: 57 + car.v * 2 - (car.v * (dx * Math.sin(car.h) - dz * Math.cos(car.h))) / (d + 0.1),
          }
        },
        { d: 32, f: 52 }
      )
    set(this.traffic, passing.f, (1 - passing.d / 32) * 0.079)
    const electric = engine === 'Electric'
    const silent = electric || !c || (c.kind === 20 && c.rpm < 350)
    set(
      this.inverter,
      395 + v * 24,
      electric || c?.kind === 20 ? Math.min(v * 0.002, 0.023) * (c.braking ? 1.45 : 0.69) : 0
    )
    set(
      this.cylinders,
      electric ? 100 + v * 15 : rpm * (engine?.startsWith('V') ? 3.01 : 2.51),
      c?.v ? torque * (electric ? 0.008 : 0.032) : 0
    )
    this.intake.setTargetAtTime(!silent ? 0.008 + torque * c.rpm * 0.000008 : 0, time, 0.06)

    set(this.overtone, rpm * 2.02, !silent ? 0.021 + v * 0.00053 : 0)
    this.rain.setTargetAtTime(s.rain * (c ? 0.069 : 0.125), time, 0.19)
    this.wind.setTargetAtTime(0.043 + v * 0.003 + s.rain * 0.14, time, 0.18)
    this.tires.setTargetAtTime(
      c?.braking && v > 5 ? 0.11 : v * 0.00072 + Math.min(0.1, (c?.slip || 0) * 0.009),
      time,
      0.09
    )
    set(this.motor, rpm, silent ? 0 : c?.boosting ? 0.079 : c?.v ? torque * 0.023 : 0.012)
    set(this.sub, rpm * 0.5, !silent ? 0.084 : 0)
    if (!c) this.motor.g.gain.setTargetAtTime(0, time, 0.04)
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
