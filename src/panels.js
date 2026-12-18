import { T, V, Batch, group } from './render.js'
import { specs } from './fleet.js'
import { doorTransform, cabins } from './access.js'

export { cutDoors } from './doorCut.js'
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
  const trim = specs[car.kind].asset && car.kind !== 10 ? null : innerCard(pivot, side, base, m)
  return (open) => {
    if (open) {
      const d = doorTransform(car)
      pivot.position.set(d.x + d.out, d.y, d.z)
      pivot.rotation.set(d.pitch, d.yaw, 0, 'YXZ')
      pivot.updateMatrix()
      matrix.multiplyMatrices(pivot.matrix, rest)
    } else {
      level.root.remove(pivot)
      trim?.geometry.dispose()
    }
    for (const apply of panels) apply?.(open)
  }
}
function innerCard(pivot, side, base, m) {
  const card = new Batch()
  const width = m.edge - m.z
  if ([2, 5, 6, 10].includes(base)) {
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
  return card.mesh(pivot)
}
