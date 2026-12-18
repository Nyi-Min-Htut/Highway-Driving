import { hubPosition } from './fleet.js'
import { T, V, group, texture, canvas } from './render.js'
import { windshield } from './windshield.js'
import { clamp } from './streets.js'

// The GLBs are already in Bayline's chassis coordinates. One shared wheel
// per detail level keeps all four pivot transforms independent of the shell.
export function importedParts(asset, model) {
  const parts = []
  for (const { geometry: g, name } of asset.scene.children) {
    g.setAttribute('surface', g.attributes._surface)
    g.setAttribute('panelID', g.attributes._panel)
    g.setAttribute('wear', new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1))
    g.computeBoundingSphere()
    if (name === 'brake') continue
    if (name === 'rim') {
      for (const front of [true, false])
        for (const side of [-1, 1])
          parts.push({
            name: 'wheel_' + (front ? 'F' : 'R') + (side < 0 ? 'L' : 'R'),
            geo: g,
            pivot: V().copy(hubPosition(model, front, side)),
          })
    } else parts.push({ name, geo: g, pivot: V() })
  }
  return parts
}
function hinge(root, mesh, x, y, z, angle) {
  const mount = group(root, x, y, z)
  mount.rotation.x = angle
  const joint = group(mount)
  joint.add(mesh)
  mesh.position.set(-x, -y, -z).applyAxisAngle(V(1, 0, 0), -angle)
  mesh.rotation.x = -angle
  return { mount, blade: joint }
}
function attach(root, geometry, material, x, y, z) {
  const m = new T.Mesh(geometry, material)
  m.position.set(x, y, z)
  root.add(m)
  return m
}
const ink = new T.MeshStandardMaterial({ color: 0x16181d, roughness: 0.46 })
const satin = new T.MeshStandardMaterial({ color: 0x86898e, metalness: 0.67, roughness: 0.32 })
function rim(root, x, y, z, r, width, mat) {
  return attach(root, new T.TorusGeometry(r, width, 8, 64), mat, x, y, z)
}
function dial(root, x, y, r, steps, step, caption) {
  const face = texture(
    canvas(512, 512, (c) => {
      c.translate(256, 256)
      const gradient = c.createRadialGradient(-60, -110, 5, 0, 0, 250)
      gradient.addColorStop(0, '#2c2e32')
      gradient.addColorStop(1, '#0e1015')
      c.fillStyle = gradient
      c.fillRect(-256, -256, 512, 512)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      for (let i = 0; i <= steps * 5; i++) {
        const a = -2.32 + (i / (steps * 5)) * 4.64
        c.fillStyle = step === 1 && i >= 40 ? '#ff4435' : '#ffe0a5'
        c.save()
        c.rotate(a)
        c.fillRect(-2.6, -239, 5.2, i % 5 ? 14 : 32)
        c.restore()
        if (i % 5 === 0) {
          c.font = '700 40px Cond'
          c.fillText(String((i * step) / 5), Math.sin(a) * 173, -Math.cos(a) * 173)
        }
      }
      c.fillStyle = '#ece2d4'
      c.font = '700 25px Cond'
      c.fillText(caption, 0, 80)
    })
  )
  attach(root, new T.CircleGeometry(r, 72), new T.MeshBasicMaterial({ map: face }), x, y, 0)
  rim(root, x, y, 0.001, r, 0.003, ink)
  rim(root, x, y, 0.002, r - 0.001, 0.0009, satin)
  const axis = group(root, x, y, 0.004)
  const needle = new T.Shape()
  needle.moveTo(-0.0016, -0.011)
  needle.lineTo(-0.0016, 0.004)
  needle.lineTo(0, r * 0.955)
  needle.lineTo(0.0016, 0.004)
  needle.lineTo(0.0016, -0.011)
  attach(
    axis,
    new T.ExtrudeGeometry(needle, { depth: 0.0007, bevelEnabled: false }),
    new T.MeshBasicMaterial({ color: 0xff3421 }),
    0,
    0,
    0
  )
  rim(root, x, y, 0.005, 0.003, 0.003, ink)
  return (value) => (axis.rotation.z = 2.32 - clamp(value / (steps * step), 0, 1) * 4.64)
}
function rearMirror(root, rearTexture) {
  const frame = group(root, 0.012, 1.205, -0.27)
  frame.rotation.y = 0.28
  const outline = new T.Shape()
  outline.moveTo(-0.112, -0.033)
  outline.bezierCurveTo(-0.125, -0.032, -0.121, 0.018, -0.118, 0.027)
  outline.quadraticCurveTo(-0.114, 0.034, -0.098, 0.034)
  outline.lineTo(0.098, 0.034)
  outline.bezierCurveTo(0.129, 0.035, 0.121, 0.013, 0.12, -0.022)
  outline.quadraticCurveTo(0.119, -0.033, 0.108, -0.033)
  outline.lineTo(-0.112, -0.033)
  attach(
    frame,
    new T.ExtrudeGeometry(outline, {
      depth: 0.016,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      bevelSegments: 4,
    }),
    ink,
    0,
    0,
    -0.023
  )
  const pane = new T.ShapeGeometry(outline),
    p = pane.attributes.position
  for (let i = 0; i < p.count; i++)
    pane.attributes.uv.setXY(i, 0.5 - p.getX(i) / 0.245, 0.5 + p.getY(i) / 0.07)
  attach(frame, pane, new T.MeshBasicMaterial({ map: rearTexture }), 0, 0, 0).layers.set(2)
  const bracket = new T.CatmullRomCurve3([
    V(0, 0, -0.017),
    V(0, 0.012, -0.062),
    V(0, 0.054, -0.064),
    V(0, 0.091, -0.055),
  ])
  attach(frame, new T.TubeGeometry(bracket, 12, 0.009, 10, false), ink, 0, 0, 0)
}
function cockpit(root, steering, rearTexture, wipers, mirrors) {
  // Reuse the rear pass on the source model's curved mirror faces.
  const geo = mirrors.geometry,
    p = geo.attributes.position
  if (!geo.attributes.uv) {
    const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i)
      uv.setXY(i, (x < 0 ? 0.765 : 0.235) - (x - Math.sign(x) * 0.86) * 2.42, 0.46 + (y - 0.974) * 7.8)
    }
    geo.setAttribute('uv', uv)
  }
  mirrors.material = new T.MeshBasicMaterial({
    map: rearTexture,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -3,
  })
  mirrors.layers.set(2)
  mirrors.castShadow = false
  const dash = group(root)
  rearMirror(dash, rearTexture)
  const cluster = group(dash, 0.312, 0.853, -0.501)
  cluster.rotation.x = -0.14
  const tach = dial(cluster, -0.059, 0.002, 0.053, 10, 1, 'x1000 r/min')
  const speed = dial(cluster, 0.059, 0.002, 0.053, 11, 20, 'km/h')
  const fuel = dial(cluster, 0.144, -0.028, 0.028, 4, 25, 'FUEL')
  const boost = dial(cluster, -0.144, -0.028, 0.028, 4, 25, 'BOOST')
  const badge = texture(
    canvas(256, 256, (c) => {
      c.fillStyle = '#18191f'
      c.fillRect(0, 0, 256, 256)
      c.textAlign = 'center'
      c.fillStyle = '#ddd'
      c.font = '95px Race'
      c.fillText('GT', 128, 112)
      c.strokeStyle = '#e1d2ce'
      c.lineWidth = 10
      c.font = 'italic 135px Race'
      c.strokeText('R', 119, 213)
      c.fillStyle = '#bd1021'
      c.fillText('R', 119, 213)
    })
  )
  const hub = group(steering, 0, 0, 0.048)
  attach(hub, new T.CircleGeometry(0.029, 48), new T.MeshBasicMaterial({ map: badge }), 0, 0, 0)
  rim(hub, 0, 0, 0, 0.031, 0.003, satin)
  const screen = texture(canvas(512, 256, () => {}))
  screen.generateMipmaps = false
  screen.minFilter = T.LinearFilter
  const display = attach(
    dash,
    new T.PlaneGeometry(0.144, 0.063),
    new T.MeshBasicMaterial({ map: screen }),
    0.013,
    0.927,
    -0.544
  )
  display.rotation.set(-0.22, 0.105, 0)
  const rainRoot = group(dash, 0, 0.068, -0.242)
  const wipe = windshield(rainRoot, wipers, 1.065)
  const g = screen.image.getContext('2d')
  let last = -1
  return (c, active, time, rain) => {
    mirrors.visible = dash.visible = active
    if (!active) return
    const v = Math.abs(c.v) * 3.6
    tach(c.rpm * 0.001)
    speed(v)
    fuel(c.energy ?? 100)
    boost(c.pressure * 100)
    wipe(c, time, rain)
    if (time - last < 0.075) return
    last = time
    g.fillStyle = '#10151e'
    g.fillRect(0, 0, 512, 256)
    g.fillStyle = '#dfe7ed'
    g.font = '700 35px Cond'
    g.fillText('BOOST', 21, 41)
    g.fillText('GEAR   ' + (c.gear === -1 ? 'R' : c.gear || 'N'), 348, 41)
    for (let i = 0; i < 30; i++) {
      g.fillStyle = i >= c.pressure * 30 ? '#374453' : i > 23 ? '#ff8641' : '#4abccb'
      g.fillRect(21 + i * 15.8, 66, 12, 39)
    }
    g.fillStyle = '#ecdfb8'
    g.font = '700 54px Cond'
    g.fillText(Math.round(c.pressure * 100) + ' %', 22, 171)
    g.fillStyle = '#eee'
    g.fillText(Math.round(v) + ' km/h', 251, 171)
    g.font = '700 32px Cond'
    g.fillText('RB26DETT     /     ' + Math.round(c.rpm) + ' rpm', 23, 229)
    screen.needsUpdate = true
  }
}
export function skylineCabin(level, rearTexture) {
  const { root, controls } = level
  const wheel = hinge(root, controls.steer, 0.3125, 0.805, -0.308, -0.236).blade
  const wipers = [
    hinge(root, controls.driver, 0.559, 0.918, -0.88, 1.065),
    hinge(root, controls.passenger, -0.074, 0.922, -0.964, 1.065),
  ]
  let view
  return (car, active, time, rain) => {
    wheel.rotation.z = -car.turn * 1.81
    if (active && !view) view = cockpit(root, wheel, rearTexture, wipers, controls.mirrors)
    view?.(car, active, time, rain)
    if (!active)
      for (const { blade, mount } of wipers) {
        blade.rotation.z = 0
        mount.visible = true
      }
  }
}
