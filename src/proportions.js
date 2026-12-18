// Match the longitudinal sections independently. Scaling a whole car to length
// alone moves the arches away from the tire centers on long and short platforms.
export function fitBody(pieces, model) {
  const { sx = 1, sy = 1, sz = 1 } = model
  const body = pieces.get('body')
  const front = pieces.get('wheel_FL').pivot.z,
    rear = pieces.get('wheel_RL').pivot.z
  let min = Infinity,
    max = -Infinity,
    roof = 0,
    width = 0
  for (let i = 0; i < body.positions.length; i += 3) {
    const x = body.positions[i],
      y = body.positions[i + 1],
      z = body.positions[i + 2]
    min = Math.min(min, z)
    max = Math.max(max, z)
    if (Math.abs(x) < 0.45 && body.surface[i + 2] === 1) roof = Math.max(roof, y)
    // The mirrors project beyond the published body width.
    if (y < 0.81 && y > 0.26) width = Math.max(width, Math.abs(x))
  }
  const a = [min, front, rear, max]
  const b = [
    -model.length / 2,
    model.bias - model.wheelbase / 2,
    model.bias + model.wheelbase / 2,
    model.length / 2,
  ].map((v) => v / sz)
  const zScale = a.slice(1).map((z, i) => (b[i + 1] - b[i]) / (z - a[i]))
  const xScale = model.width / (width * 2 * sx)
  const yScale = roof ? model.height / (sy * roof) : 1
  for (const [key, part] of pieces) {
    if (key.startsWith('wheel_')) continue
    const p = part.positions,
      n = part.normals
    for (let i = 0; i < p.length; i += 3) {
      const z = p[i + 2],
        k = z < front ? 0 : z < rear ? 1 : 2
      p[i] *= xScale
      p[i + 1] *= yScale
      p[i + 2] = b[k] + (z - a[k]) * zScale[k]
      n[i] /= xScale
      n[i + 1] /= yScale
      n[i + 2] /= zScale[k]
    }
  }
}
