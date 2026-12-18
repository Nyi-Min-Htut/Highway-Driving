import { T, V, Batch, group } from './render.js'
import { doorTransform, cabins } from './access.js'

// Some of the smaller city vehicles have continuous side panels. Clip each
// intersecting triangle against the door aperture once, interpolating its
// surface attributes and keeping separate vertices on each side of the seam.
export function cutDoors(part, m) {
  const original = part.indices
  part.indices = []
  const fields = [part.positions, part.normals, part.colors, part.surface]
  function point(i) {
    const a = []
    for (const f of fields) a.push(f[3 * i], f[3 * i + 1], f[3 * i + 2])
    return a
  }
  function emit(poly, panel) {
    if (poly.length < 3) return
    const first = part.panels.length
    for (const v of poly) {
      fields.forEach((field, k) => field.push(v[3 * k], v[3 * k + 1], v[3 * k + 2]))
      part.panels.push(panel)
    }
    for (let j = 2; j < poly.length; j++) part.indices.push(first, first + j - 1, first + j)
  }
  const planes = [
    (v) => v[1] - m.sill,
    (v) => m.edge - v[2],
    (v) => v[2] - m.z,
    (v) => Math.abs(v[0]) - 0.635,
    (v) => m.belt + 0.45 - v[1],
  ]
  for (let i = 0; i < original.length; i += 3) {
    const ids = [original[i], original[i + 1], original[i + 2]]
    const x = part.positions[3 * ids[0]]
    const panel = part.panels[ids[0]]
    if (
      panel ||
      ids.every((j) => part.positions[j * 3 + 2] < m.z) ||
      ids.every((j) => part.positions[j * 3 + 1] < m.sill) ||
      ids.every((j) => part.positions[j * 3 + 2] > m.edge) ||
      ids.some((j) => part.positions[j * 3] * x <= 0)
    ) {
      part.indices.push(...ids)
      continue
    }
    let poly = ids.map(point)
    for (const plane of planes) {
      const inside = [],
        outside = []
      for (let j = 0; j < poly.length; j++) {
        const a = poly[j],
          b = poly[(j + 1) % poly.length]
        const da = plane(a),
          db = plane(b)
        const inA = da >= 0,
          inB = db >= 0
        if (inA) inside.push(a)
        else outside.push(a)
        if (inA !== inB) {
          const mid = a.map((v, k) => v + ((b[k] - v) * da) / (da - db))
          inside.push(mid)
          outside.push(mid)
        }
      }
      emit(outside, 0)
      poly = inside
      if (!poly.length) break
    }
    emit(poly, x < 0 ? 2 : 6)
  }
}

// Only a car with an open door needs a private working buffer. Pose from the
// dented rest shape every frame so the glass, normals and cast shadows agree.
function swing(mesh, matrix, rotation, id) {
  if (!mesh) return
  const rest = mesh.geometry
  const geo = rest.clone()
  const { position, normal, panelID } = rest.attributes
  const vertices = []
  for (let i = 0; i < position.count; i++) if (panelID.getX(i) === id) vertices.push(i)
  mesh.geometry = geo
  const v = V()
  return (open) => {
    if (!open) {
      mesh.geometry = rest
      geo.dispose()
      return
    }
    const { position: p, normal: n } = geo.attributes
    for (const i of vertices) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix)
      p.setXYZ(i, v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyQuaternion(rotation)
      n.setXYZ(i, v.x, v.y, v.z)
    }
    p.needsUpdate = n.needsUpdate = true
  }
}
export function openPanel(level, car, base) {
  const pivot = group(level.root)
  pivot.name = 'front-door'
  const m = cabins[base],
    side = car.doorSide,
    id = side < 0 ? 2 : 6
  const hinge = doorTransform(car)
  const rest = new T.Matrix4().makeTranslation(-hinge.x, -hinge.y, -hinge.z)
  const matrix = new T.Matrix4()
  const panels = [level.body, level.glass].map((mesh) => swing(mesh, matrix, pivot.quaternion, id))
  const card = new Batch()
  const width = m.edge - m.z
  if ([2, 5, 6].includes(base)) {
    card.box(
      -side * 0.058,
      (m.sill + m.belt) * 0.5,
      width * 0.5,
      0.109,
      m.belt - m.sill - 0.01,
      width - 0.015,
      0x242327
    )
    card.box(-side * 0.12, m.belt - 0.168, width * 0.51, 0.09, 0.076, width * 0.68, 0x15161a)
    card.box(-side * 0.123, m.belt - 0.092, width * 0.32, 0.025, 0.025, 0.175, 0xbcb3a1)
    card.box(-side * 0.154, m.belt - 0.122, width * 0.38, 0.039, 0.015, 0.098, 0x303137)
    card.box(-side * 0.124, m.belt - 0.34, width * 0.66, 0.038, 0.108, 0.47, 0x151519)
    card.box(-side * 0.11, m.belt + 0.16, width - 0.031, 0.048, 0.382, 0.06, 0x131519)
  }
  if (base !== 1) {
    const y = m.belt - (base === 0 ? 0.62 : 0)
    card.box(-side * 0.129, y - 0.185, width * 0.49, 0.074, 0.05, width * 0.55, 0x353438)
    card.box(-side * 0.13, y - 0.102, width * 0.38, 0.016, 0.031, 0.126, 0x9b9492)
    card.box(-side * 0.098, y - 0.297, width * 0.68, 0.054, 0.094, width * 0.37, 0x18171b)
  }
  card.box(
    -side * 0.059,
    m.sill + 0.08 - (base === 0 ? 0.62 : 0),
    width - 0.047,
    0.067,
    0.035,
    0.038,
    0xe1361a
  )
  const trim = card.mesh(pivot)
  return (open) => {
    if (open) {
      const d = doorTransform(car)
      pivot.position.set(d.x + d.out, d.y, d.z)
      pivot.rotation.set(d.pitch, d.yaw, 0, 'YXZ')
      pivot.updateMatrix()
      matrix.multiplyMatrices(pivot.matrix, rest)
    } else {
      level.root.remove(pivot)
      trim.geometry.dispose()
    }
    for (const apply of panels) apply?.(open)
  }
}
