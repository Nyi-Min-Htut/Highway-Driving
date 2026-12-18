import { windshield } from './windshield.js'
import { specs, modelName } from './fleet.js'
import { T, V, canvas, texture, group, Batch } from './render.js'

// The instruments and driver's eye share an origin in each platform.
export function consoleOffset(kind) {
  const base = specs[kind].base ?? kind
  const [y, z] = [
    [0, 0],
    [0.219, 0.101],
    [0.444, 0.06],
    [0.219, 0.101],
    [0.099, 0.493],
    [0.249, 0.045],
    [0.271, 0.04],
  ][base]
  return { y, z: z + (specs[kind].cabinShift ?? 0) }
}

// A single live instrument texture inside each cockpit. Update only
// when the rounded readings change and the driver's view is in use.
export function instruments(chassis, rearTexture, kind) {
  const { y, z } = consoleOffset(kind)
  const model = specs[kind]
  const interior = group(chassis, 0, y, z)
  const accent =
    kind === 10 || kind === 11
      ? '#dcb47c'
      : kind === 12 || kind === 13
        ? '#ff5551'
        : kind >= 7 && kind <= 9
          ? '#42c3fe'
          : '#ffd688'
  // Only the forward camera sees the mirror. The rear camera must never
  // sample its own render target.
  const glass = new T.PlaneGeometry(0.229, 0.063)
  const uv = glass.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
  const mirror = new T.Mesh(glass, new T.MeshBasicMaterial({ map: rearTexture, color: 0xb1c4cb }))
  mirror.position.set(-0.084, 1.053, -0.368)
  mirror.rotation.y = -0.26
  mirror.layers.set(2)
  interior.add(mirror)
  const frame = new Batch()
  frame.box(-0.082, 1.053, -0.379, 0.243, 0.079, 0.017, 0x141517, -0.26)
  frame.box(-0.08, 1.09, -0.389, 0.03, 0.065, 0.032, 0x141517)
  frame.mesh(interior)
  const wheel = group(interior, -0.365, 0.775, -0.19)
  wheel.rotation.order = 'XYZ'
  const leather = new T.MeshStandardMaterial({ roughness: 0.56, color: 0x17191c })
  const knuckle = new T.MeshStandardMaterial({ roughness: 0.4, color: 0x35373a })
  const joint = (x, y, z, w, h, d, material) => {
    const part = new T.Mesh(new T.SphereGeometry(1, 14, 10), material)
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    wheel.add(part)
    return part
  }
  const stitch = new Batch()
  if (kind !== 0) {
    wheel.position.y -= 0.043
    wheel.scale.setScalar(0.916)
    const rim = new T.Mesh(new T.TorusGeometry(0.17, 0.017, 12, 64), leather)
    wheel.add(rim)
    const trim = new Batch()
    trim.box(0, 0, 0.007, 0.157, 0.099, 0.026, 0x262931)
    trim.box(0, 0, 0.021, 0.118, 0.074, 0.008, 0x13151c)
    for (const s of [-1, 1]) {
      trim.rod(V(s * 0.023, -0.048, 0), V(s * 0.043, -0.159, 0), 0.013, 0.018, 0x363944, 8, true)
      trim.box(s * 0.104, 0.004, 0, 0.123, 0.045, 0.024, 0x43464c)
      trim.box(s * 0.101, 0.005, 0.013, 0.059, 0.037, 0.008, 0x181a22)
      for (let j = 0; j < 3; j++)
        trim.box(s * (0.08 + 0.017 * j), 0.009, 0.019, 0.01, 0.005, 0.005, 0x969390)
    }
    trim.mesh(wheel)
    const dash = new Batch()
    dash.box(-0.37, 0.78, -0.303, 0.405, 0.202, 0.052, 0x14161c)
    dash.box(-0.37, 0.883, -0.318, 0.413, 0.014, 0.068, 0x0d1012)
    const dark = 0x17191f
    const finish = kind === 10 || kind === 11 ? 0x603831 : 0x2e3138
    dash.box(0.148, 0.71, -0.423, 1.22, 0.243, 0.22, dark)
    dash.box(0.403, 0.751, -0.326, 0.882, 0.139, 0.039, finish)
    dash.box(-0.094, 0.756, -0.312, 0.155, 0.103, 0.035, 0x101218)
    dash.box(-0.078, 0.756, -0.291, 0.012, 0.087, 0.009, 0x757879)
    for (let i = 0; i < 6; i++) dash.box(-0.095, 0.72 + i * 0.013, -0.293, 0.137, 0.005, 0.012, 0x4e5357)
    for (const x of [-0.13, -0.045]) dash.box(x, 0.758, -0.284, 0.027, 0.009, 0.013, 0xb4b3ad)
    dash.box(-0.036, 1.224, -0.31, 1.51, 0.149, 0.52, 0x202125)
    dash.box(-0.079, 1.121, -0.398, 0.036, 0.124, 0.029, 0x16181d)
    for (const side of [-1, 1]) {
      dash.rod(
        V(side * 0.727, 0.785, -0.631),
        V(side * 0.613, 1.168, -0.245),
        0.048,
        0.04,
        0x28282c,
        8,
        true
      )
    }
    dash.box(0.39, 0.827, -0.322, 0.814, 0.008, 0.048, 0x969b9b)
    dash.mesh(interior)
    for (let j = 0; j < 6; j++)
      stitch.rod(
        V(-0.015 + j * 0.006, 0.153, 0.016),
        V(-0.015 + j * 0.006, 0.172, 0.016),
        0.002,
        0.002,
        0xab382f
      )
  }
  for (const side of [-1, 1]) {
    const x = 0.171 * side
    joint(x, 0.018, 0.026, 0.032, 0.054, 0.037, leather)
    joint(x + side * 0.014, 0.021, 0.041, 0.019, 0.041, 0.022, knuckle)
    for (let i = 0; i < 4; i++) {
      const y = 0.056 - i * 0.022
      joint(x + side * 0.019, y, 0.001, 0.027, 0.013, 0.032, leather)
      joint(x + side * 0.011, y, -0.021, 0.026, 0.011, 0.014, knuckle)
    }
    joint(x - side * 0.023, 0.044, 0.031, 0.019, 0.043, 0.019, leather).rotation.z = side * 0.79
    for (let i = 0; i < 5; i++)
      stitch.rod(
        V(x + side * 0.02, 0.04 - i * 0.009, 0.061),
        V(x + side * 0.02, 0.035 - i * 0.009, 0.061),
        0.00065,
        0.00065,
        0x9e5734
      )
    joint(x, -0.035, 0.065, 0.038, 0.038, 0.074, leather).rotation.x = 0.71
    joint(x, -0.083, 0.143, 0.053, 0.061, 0.127, knuckle).rotation.x = 0.59
  }
  stitch.mesh(wheel)

  const display = canvas(768, 300, () => {})
  const ctx = display.getContext('2d')
  const map = texture(display)
  const panel = new T.Mesh(new T.PlaneGeometry(0.327, 0.128), new T.MeshBasicMaterial({ map }))
  panel.position.set(-0.365, 0.805, -0.273)
  if (kind === 0) panel.rotation.x = -0.18
  else {
    panel.position.y -= 0.018
    panel.scale.set(0.84, 0.87, 1)
    panel.rotation.x = -0.04
  }
  interior.add(panel)
  const badge = texture(
    canvas(256, 256, (c) => {
      c.translate(128, 128)
      c.fillStyle = '#151719'
      c.beginPath()
      c.arc(0, 0, 118, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#af9471'
      c.lineWidth = 8
      c.stroke()
      c.textAlign = 'center'
      c.fillStyle = accent
      c.font = kind === 0 ? '168px Race' : '700 89px Cond'
      c.fillText(kind === 0 ? 'V' : model.series || model.name[0], 0, kind === 0 ? 58 : 32, 184)
    })
  )
  const logo = new T.Mesh(
    new T.PlaneGeometry(0.059, 0.059),
    new T.MeshBasicMaterial({ map: badge, transparent: true })
  )
  logo.position.set(-0.365, 0.781, -0.145)
  if (kind !== 0) logo.position.y -= 0.043
  logo.rotation.x = -0.38
  interior.add(logo)
  const wipers = []
  for (const x of [-0.172, 0.376]) {
    const mount = group(interior, x, 0.838, -0.673)
    mount.rotation.x = 0.8
    const blade = group(mount)
    const steel = new Batch()
    steel.rod(V(), V(-0.241, 0.021, 0), 0.006, 0.004, 0x171719)
    steel.rod(V(-0.06, 0.02, 0), V(-0.535, 0.02, 0), 0.005, 0.005, 0x0e1012)
    steel.mesh(blade)
    wipers.push({ mount, blade })
  }
  const wipe = windshield(interior, wipers)
  let last = ''
  return (car, active, time, rain) => {
    interior.visible = active
    if (!active) return
    wipe(car, time, rain)
    wheel.rotation.z = logo.rotation.z = -car.turn * 1.12
    const speed = Math.round(Math.abs(car.v) * 3.6),
      rpm = Math.round(car.rpm / 100)
    const ev = model.engine === 'Electric'
    const charge = Math.ceil(car.energy ?? 100)
    const key = [speed, rpm, car.gear, car.hp, charge].join()
    if (last === key) return
    last = key
    ctx.fillStyle = '#07090f'
    ctx.fillRect(0, 0, 768, 300)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#d2deed'
    ctx.font = '800 24px Barlow'
    ctx.fillText(modelName(kind).toUpperCase(), 384, 40, 325)
    ctx.font = '700 87px Cond'
    ctx.fillStyle = accent
    ctx.fillText(car.gear < 0 ? 'R' : ev && car.gear ? 'D' : car.gear || 'N', 384, 155)
    ctx.fillStyle = '#ef7045'
    ctx.fillRect(332, 176, 104, 6)
    ctx.font = '800 23px Barlow'
    ctx.fillText(Math.ceil(car.hp) + ' %', 384, 229)
    for (const [x, fraction, label, text] of [
      ev
        ? [160, charge / 100, 'BATTERY', charge + '%']
        : [160, rpm / 82, 'RPM × 1000', (rpm / 10).toFixed(1)],
      [608, speed / 290, 'KM / H', speed],
    ]) {
      ctx.save()
      ctx.translate(x, 155)
      for (let i = 0; i < 56; i++) {
        const a = -2.23 + i * 0.081
        ctx.save()
        ctx.rotate(a)
        ctx.fillStyle = i / 56 > fraction ? '#374051' : i > 43 ? '#ff5a35' : kind === 0 ? '#dbf9f6' : accent
        ctx.fillRect(-3, -128, 6, i % 5 ? 14 : 26)
        ctx.restore()
      }
      ctx.fillStyle = 'white'
      ctx.font = '700 81px Cond'
      ctx.fillText(text, 0, 17)
      ctx.font = '800 18px Barlow'
      ctx.fillStyle = '#adc3c9'
      ctx.fillText(label, 0, 60)
      ctx.restore()
    }
    map.needsUpdate = true
  }
}
