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
    (v) => Math.abs(v[0]) - (m.inset ?? 0.635),
    (v) => (m.top ?? m.belt + 0.45) - v[1],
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
