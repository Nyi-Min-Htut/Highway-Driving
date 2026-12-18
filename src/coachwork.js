import { Batch, V, T } from './render.js'
import { specs } from './fleet.js'
import { TAU, clamp } from './streets.js'

// Build the trim in chassis coordinates and pack it into the same buffers as
// the donor panels. Thus a custom nose, wing or grille can deform on impact.
const chrome = 0xb2b4b9,
  alloy = 0x777b83,
  dark = 0x161a20,
  intake = 0x06080b,
  carbon = 0x1c2024
const paint = 0xfffffe,
  tail = 0xcd0311,
  led = 0xf1f7ff,
  amber = 0xe78d26
const types = new Map([
  [paint, 1],
  [tail, 2],
  [led, 3],
  [carbon, 5],
  [amber, 7],
])
function merge(part, batch) {
  const n = part.panels.length
  const tone = new T.Color()
  for (let j = 0; j < batch.p.length; j += 3) {
    const color = tone.fromArray(batch.c, j).getHex()
    const type = types.get(color) || 0
    const shiny = color === chrome || color === alloy
    part.positions.push(batch.p[j], batch.p[j + 1], batch.p[j + 2])
    part.normals.push(batch.n[j], batch.n[j + 1], batch.n[j + 2])
    part.colors.push(tone.r, tone.g, tone.b)
    part.surface.push(
      shiny ? 0.16 : type === 1 ? 0.22 : 0.36,
      shiny ? 0.83 : type === 1 ? 0.54 : 0.25,
      type
    )
    part.panels.push(0)
  }
  for (const i of batch.i) part.indices.push(n + i)
}

// Shape the greenhouse separately from the wheel wells and lower sills.
export function reshape(p, id, material, part) {
  const { x, y, z } = p
  const high = clamp((y - 0.94) * 2.1, 0, 1)
  const back = clamp((z - 0.1) * 0.83, 0, 1)
  if (id === 8 || id === 7 || id === 13) {
    const slope = id === 13 ? 0.43 : id === 8 ? 0.42 : 0.12
    p.z += slope * back * high + high * 0.08
    p.y -= slope * high * back * 0.53
    if (id === 13) {
      p.x *= 1 - high * 0.07
      p.z += 0.17 * clamp((-z - 1.92) * 2.8, 0, 1)
    }
    if (Math.abs(x) > 0.78 && Math.abs(z) > 1.05 && y > 0.47) p.x *= 1 + 0.033 * clamp((y - 0.47) * 4, 0, 1)
  }
  if (id === 10 || id === 11) {
    const limo = id === 10
    p.z += high * back * (limo ? 0.3 : 0.19)
    p.z -= high * clamp(-z * 2, 0, 1) * 0.13
    p.y += clamp((-z - 1.02) * 0.88, 0, 1) * clamp((y - 0.71) * 5, 0, 1) * (limo ? 0.173 : 0.115)
    p.x *= 1 + high * 0.046
  }
  if (id === 12) {
    // Keep the instrument binnacle and seats rigid. Shaping their upper
    // surfaces with the roof would push the dash through the steering wheel.
    if (part.startsWith('interior_')) {
      p.z += specs[id].cabinShift * clamp((1.85 - z) / 0.88, 0, 1)
      return
    }
    // Keep both wheel arches fixed while moving the doors, windshield,
    // seat and dash forward together. Open up the rear quarter glass.
    const cabin = clamp((z + 1.04) / 0.71, 0, 1) * clamp((0.96 - z) / 0.14, 0, 1)
    const roof = clamp((y - 0.7) * 8, 0, 1)
    const top = clamp((z + 2.12) / 1.45, 0, 1) * clamp((2.19 - z) / 1.35, 0, 1)
    p.z += specs[id].cabinShift * (cabin + (top - cabin) * roof)
    p.z -= clamp(1 - z, 0, 1) * clamp((z + 1.43) / 0.8, 0, 1) * roof * (1 - high) * 0.14
    p.x *= 1 + 0.081 * high
    p.y += 0.052 * roof * top - 0.048 * high
    p.y += clamp((y - 0.69) * 4, 0, 1) * clamp(-(z + 0.43), 0, 1) * 0.084
    if (material === 'chrome_body' && y < 0.44) p.z *= 0.97
  }
  if (id === 16) {
    const taper = clamp((z - 0.58) * 0.7, 0, 1)
    p.z -= high * taper * 0.38
    p.y -= high * taper * 0.29
    p.x *= 1 - 0.115 * high * back - 0.065 * Math.abs(x) ** 2 * clamp((Math.abs(z) - 1.72) * 1.5, 0, 1)
  }
  if (id === 14 || id === 15) {
    p.z -= high * 0.26 * clamp(1 - z, 0, 1)
    if (z < -0.9 && y > 0.68) p.y -= clamp(-z - 0.9, 0, 1) * (id === 14 ? 0.081 : 0.126)
  }
}

function rim(part, id, low) {
  const b = new Batch(),
    side = Math.sign(part.pivot.x)
  const spokes = [10, 5, 7, 20, 16, 6, 10, 5, 8, 10, 7, 8, 8][id - 7]
  const radius = (specs[id].rim * 0.0127 * part.pivot.y) / specs[id].radius
  const lip = id === 14 ? 0.105 : 0.12
  const point = (a, r, d = lip) => V(d * side, r * Math.sin(a), r * Math.cos(a))
  const disk = (r, d, color, n = 24) =>
    b.rod(point(0, 0, d - 0.008), point(0, 0, d), r, r, color, low ? 14 : n, true)
  const metal = id === 8 || id === 9 || id === 13 ? 0x474950 : id === 12 ? 0x96826b : chrome
  const luxury = id === 10 || id === 11
  disk(radius, lip - 0.034, 0x101216)
  if (!low) {
    disk(radius * 0.77, lip - 0.032, 0x61636a)
    disk(radius * 0.48, lip - 0.028, 0x24262b)
    for (let i = 0; i < 44; i++) {
      const a = (TAU * i) / 44,
        angle = (TAU * (i + 1)) / 44
      b.rod(point(a, radius), point(angle, radius), 0.009, 0.009, metal, 5)
      b.rod(
        point(a, radius * 0.67, lip - 0.032),
        point(a, radius * 0.67, lip - 0.029),
        0.004,
        0.004,
        dark,
        5,
        true
      )
    }
  }
  for (let j = 0; j < spokes; j++) {
    const a = (TAU * j) / spokes
    const split = id === 8 || id === 7 || id === 9 || id === 14
    const h = luxury ? 0.092 : split ? 0.049 : 0.11
    for (const sign of split ? [-1, 1] : [0]) {
      const out = a + sign * 0.151 + (id === 13 ? 0.14 : 0)
      const v0 = point(a - 0.23, 0.048, lip - 0.013),
        v1 = point(a + 0.23, 0.048, lip - 0.013)
      const v2 = point(out + h, radius),
        v3 = point(out - h, radius)
      if (side === 1) b.face(v0, v1, v2, v3, metal)
      else b.face(v3, v2, v1, v0, metal)
      b.rod(v0, v3, 0.009, 0.007, metal, 4)
      b.rod(v1, v2, 0.009, 0.007, metal, 4)
    }
  }
  disk(luxury ? 0.113 : 0.06, lip - 0.002, metal)
  disk(luxury ? 0.057 : 0.027, lip + 0.004, dark)
  if (!low)
    for (let i = 0; i < 5; i++)
      b.rod(
        point((i * TAU) / 5, 0.044, lip - 0.003),
        point((i * TAU) / 5, 0.044, lip + 0.004),
        0.007,
        0.007,
        chrome,
        6,
        true
      )
  merge(part, b)
}

// Form the lip around the tire from the actual wheel centers. The inner
// return blocks the view through the fender at full steering lock.
function wheelArch(b, pivot, id) {
  const side = Math.sign(pivot.x)
  const width = id === 12 || id === 13 ? 0.972 : id === 9 ? 0.928 : 0.954
  const section = (angle) => {
    const height = Math.sin(angle)
    const at = (x, r) => V(side * x, pivot.y + height * r, pivot.z + Math.cos(angle) * r)
    const crown = width - 0.025 * (1 - height)
    return [at(0.833, 0.371), at(crown, 0.371), at(crown + 0.004, 0.389), at(0.887, 0.447)]
  }
  const steps = 26
  let last = section(-0.25)
  for (let i = 1; i <= steps; i++) {
    const next = section(-0.25 + (i / steps) * (Math.PI + 0.5))
    for (let j = 0; j < 3; j++) {
      const quad = [last[j], next[j], next[j + 1], last[j + 1]]
      if (side < 0) quad.reverse()
      b.face(...quad, j ? paint : carbon)
    }
    last = next
  }
}

// Share normals between adjacent painted patches but keep sharp folds at
// the splitter and hood edges. The trim stays faceted.
function smoothPaint(batch) {
  const shared = new Map()
  for (let i = 0; i < batch.p.length; i += 3) {
    if (batch.c[i] !== 1 || batch.c[i + 1] !== 1) continue
    const key = batch.p
      .slice(i, i + 3)
      .map((v) => Math.round(v * 10000))
      .join(',')
    if (!shared.has(key)) shared.set(key, [])
    shared.get(key).push({ i, n: V().fromArray(batch.n, i) })
  }
  for (const patches of shared.values()) {
    if (patches.length < 2) continue
    for (const { i, n } of patches) {
      const smooth = V()
      for (const other of patches) if (n.dot(other.n) > 0.64) smooth.add(other.n)
      smooth.normalize().toArray(batch.n, i)
    }
  }
}

export function coachwork(pieces, id, low, model) {
  const b = new Batch()
  const { base } = specs[id]
  if (id === 16) {
    // Continuous shoulder line, rounded deck lip and recessed lower valance.
    const rearPoint = (u, y, z) =>
      V(u * (0.87 - 0.064 * Math.max(0, y - 0.83)), y - 0.049 * u ** 4, z - 0.117 * u ** 4)
    const section = [
      [0.22, 2.27, carbon],
      [0.29, 2.39, carbon],
      [0.364, 2.405, alloy],
      [0.38, 2.41, paint],
      [0.48, 2.39, paint],
      [0.57, 2.364, paint],
      [0.8, 2.356, paint],
      [0.928, 2.39, paint],
      [0.97, 2.415, dark],
      [1.068, 2.411, dark],
      [1.092, 2.416, paint],
      [1.116, 2.388, paint],
      [1.113, 2.245, paint],
    ]
    for (let j = -12; j < 12; j++) {
      const u = j / 12,
        v = (j + 1) / 12
      for (let i = 0; i < section.length - 1; i++) {
        const [y, z, color] = section[i],
          [top, end] = section[i + 1]
        b.face(
          rearPoint(u, y, z),
          rearPoint(v, y, z),
          rearPoint(v, top, end),
          rearPoint(u, top, end),
          color
        )
      }
      const light = (u) => rearPoint(u, 1.037 + 0.015 * u * u, 2.422)
      b.rod(light(u), light(v), 0.013, 0.013, tail, 6)
    }
    for (const side of [-1, 1]) {
      const pt = (u, y) => rearPoint(u * side, y, 2.425)
      b.rod(pt(0.98, 1.05), pt(0.86, 0.982), 0.016, 0.011, tail, 7)
      b.rod(pt(0.86, 0.982), pt(0.61, 0.991), 0.011, 0.005, tail, 7)
      b.rod(pt(0.58, 0.432), pt(0.88, 0.422), 0.011, 0.015, tail, 6)
      for (let i = 0; i < 4; i++) b.box(side * (0.17 + i * 0.127), 0.27, 2.352, 0.013, 0.112, 0.13, carbon)
      b.box(side * 0.57, 0.83, -2.303, 0.52, 0.031, 0.049, led)
    }
  }
  if (id >= 18) {
    const bus = id === 19
    b.box(0, 1.5, bus ? 0 : 0.72, 1.94, 1.99, bus ? 4.51 : 3, paint)
    b.box(0, 1.79, bus ? -2.265 : -0.835, 1.82, 0.94, 0.04, 0x1a2835)
    b.box(0, 1.87, 2.27, 1.77, 0.78, 0.04, bus ? 0x1a2835 : chrome)
    for (const s of [-1, 1]) {
      b.box(s * 0.977, 1.07, bus ? 0 : 0.7, 0.026, 0.14, bus ? 4.48 : 2.91, 0xf6dfaf)
      if (bus)
        for (let j = 0; j < 6; j++) b.box(s * 0.978, 1.8, -1.84 + j * 0.735, 0.025, 0.84, 0.69, 0x1d3341)
    }
  }
  const bmw = id >= 7 && id <= 9,
    luxury = id === 10 || id === 11,
    nissan = id === 12 || id === 13,
    compact = id >= 14
  const front = base === 4 ? 2.397 : base === 6 ? 2.066 : base === 2 ? 2.335 : 2.419
  const rear = base === 4 ? 2.39 : base === 6 ? 2.069 : base === 2 ? 2.31 : 2.43
  const center =
    id === 16 ? 0.808 : id === 12 ? 0.664 : id >= 15 ? 0.898 : id === 14 ? 0.727 : luxury ? 0.831 : 0.771
  // A raked nose and lamps that wrap around the shoulders of the R35.
  const rake = (x, y) => (id === 13 ? 0.092 * clamp((y - 0.42) / 0.45, 0, 1) + 0.116 * x ** 4 : 0)
  const f = (x, y, d = 0) => V(x, y, -front + 0.136 * x * x + rake(x, y) - d)
  const r = (x, y, d = 0) => V(x, y, rear - 0.082 * x * x + d)
  const line = (points, size, color) => {
    for (let i = 1; i < points.length; i++)
      b.rod(points[i - 1], points[i], size, size, color, low ? 4 : 7, true)
  }
  // Convex lamp housings with recessed sides.
  function panel(at, points, depth, color, border, size = 0.009) {
    const vertices = points.map(([x, y]) => at(x, y, depth))
    const inner = points.map(([x, y]) => at(x, y, depth - 0.073))
    const sign = vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).z
    if (sign * (at === f ? -1 : 1) < 0) {
      vertices.reverse()
      inner.reverse()
    }
    for (let i = 1; i < vertices.length - 1; i++)
      b.face(vertices[0], vertices[i], vertices[i + 1], null, color)
    for (let i = 0; i < vertices.length; i++) {
      const j = (i + 1) % vertices.length
      b.face(vertices[i], inner[i], inner[j], vertices[j], color)
    }
    if (border) line([...vertices, vertices[0]], size, border)
  }
  function ring(at, x, y, rad, depth, col, thick) {
    const n = low ? 12 : 28
    const vertices = Array.from({ length: n + 1 }, (_, i) =>
      at(x + Math.cos((i * TAU) / n) * rad, y + Math.sin((i * TAU) / n) * rad, depth)
    )
    line(vertices, thick, col)
  }
  function disc(at, x, y, radius, depth, color) {
    b.rod(at(x, y, depth - 0.02), at(x, y, depth), radius, radius, color, low ? 12 : 32, true)
  }
  const width = compact ? 0.824 : 0.836
  const lower = compact ? 0.203 : luxury ? 0.21 : 0.155
  const frontAxle = pieces.get('wheel_FL').pivot.z
  const rearAxle = pieces.get('wheel_RL').pivot.z
  const sillLength = rearAxle - frontAxle - (compact ? 0.77 : 0.756)
  const sillCenter = (frontAxle + rearAxle) / 2
  // Wrap the bumper shoulders, with a separate splitter and painted chin.
  for (const side of [-1, 1]) {
    const p = (points) => points.map(([x, y]) => [x * side, y])
    const outline = (at, points, d, size, col) =>
      line(
        p(points).map(([x, y]) => at(x, y, d)),
        size,
        col
      )
    const flank =
      id === 12
        ? 0.8
        : id === 10
          ? 1.012
          : id === 11
            ? 0.951
            : id === 15
              ? 0.968
              : id === 14
                ? 0.796
                : 0.868
    const stations = [0, 0.21, 0.44, 0.66, 0.78, width]
    for (let j = 1; j < stations.length; j++) {
      const a = side * stations[j - 1],
        c = side * stations[j],
        top = (x) => flank - 0.033 * x * x
      const start = f(a, lower, 0.012),
        end = f(c, lower, 0.012)
      const v = f(a, top(a), 0.004),
        w = f(c, top(c), 0.004)
      const face = (aa, bb, cc, dd, color) =>
        side < 0 ? b.face(aa, bb, cc, dd, color) : b.face(dd, cc, bb, aa, color)
      face(start, end, w, v, paint)
      if (id === 12) {
        // Blend the taller front fascia into the original hood, with a
        // subtle pair of ridges over the front wheel wells.
        const hood = (x, t) => {
          const ridge = Math.exp(-((Math.abs(x) - 0.66) ** 2) * 82)
          return V(x, top(x) + t * (0.108 + 0.026 * ridge), f(x, 0, 0.004).z + t * 1.12)
        }
        face(v, w, hood(c, 1), hood(a, 1), paint)
      } else {
        face(v, w, f(c, top(c) - 0.001, -0.19), f(a, top(a) - 0.001, -0.19), paint)
      }
      face(f(a, lower - 0.027, -0.13), f(c, lower - 0.027, -0.13), end, start, carbon)
      if (!compact) {
        const edge = (x) => lower + 0.013 + 0.051 * x * x
        face(r(a, edge(a)), r(a, 0.46), r(c, 0.46), r(c, edge(c)), paint)
        face(r(a, 0.46), r(a, 0.53, -0.114), r(c, 0.53, -0.114), r(c, 0.46), paint)
        face(r(a, edge(a), -0.45), r(a, edge(a)), r(c, edge(c)), r(c, edge(c), -0.45), dark)
        if (j === stations.length - 1) {
          const flank = side * 0.888
          face(r(c, edge(c)), r(c, 0.46), r(flank, 0.52, -0.177), r(flank, 0.228, -0.188), paint)
          face(
            r(flank, 0.228, -0.188),
            r(flank, 0.52, -0.177),
            r(flank * 0.987, 0.46, -0.51),
            r(flank * 0.987, 0.23, -0.51),
            paint
          )
        }
      }
    }
    // Rounded corners return into the fenders, from the chin to the hood.
    const bands = [
      [lower, 0],
      [lower + 0.08, 0.033],
      [0.48, 0.041],
      [flank - 0.135, 0.033],
      [flank - 0.033 * width * width, 0],
    ]
    const wrap = (i, j) => {
      const [y, bulge] = bands[i]
      const t = j / 5,
        a = t * Math.PI * 0.5
      const x =
        width + (compact ? 0.061 : 0.069) * Math.sin(a) + bulge * Math.sin(a * 2) * 0.22 - t ** 4 * 0.05
      return V(
        side * x,
        y + (i === 4 ? -0.033 : i === 0 ? 0.057 : 0) * t,
        -front +
          0.136 * width * width +
          rake(width, y) * (1 - t) -
          (i === 0 ? 0.012 : 0.004) +
          0.438 * (1 - Math.cos(a))
      )
    }
    for (let i = 1; i < bands.length; i++)
      for (let j = 1; j <= 5; j++) {
        const pts = [wrap(i - 1, j - 1), wrap(i, j - 1), wrap(i, j), wrap(i - 1, j)]
        if (side < 0) pts.reverse()
        b.face(...pts, paint)
        if (i === 1) line([wrap(0, j - 1), wrap(0, j)], 0.02, carbon)
        if (i === 4) {
          const aa = wrap(i, j - 1),
            cc = wrap(i, j)
          const pts = [
            aa,
            cc,
            cc.clone().add(V(-side * 0.15, -0.012, 0.052)),
            aa.clone().add(V(-side * 0.15, -0.012, 0.052)),
          ]
          if (side > 0) pts.reverse()
          b.face(...pts, paint)
        }
      }
    panel(
      f,
      p([
        [0.46, lower + 0.08],
        [0.52, 0.49],
        [0.787, 0.532],
        [0.81, lower + 0.054],
      ]),
      0.026,
      intake,
      luxury ? chrome : carbon,
      0.018
    )
    if (!low)
      for (let i = 0; i < 3; i++)
        outline(
          f,
          [
            [0.508, 0.322 + i * 0.058],
            [0.778, 0.33 + i * 0.058],
          ],
          0.033,
          0.009,
          alloy
        )
    if (!luxury)
      outline(
        f,
        [
          [0, lower],
          [0.545, lower],
          [width, lower - 0.009],
        ],
        0.038,
        0.024,
        carbon
      )
    b.box(side * (id === 14 ? 0.858 : 0.891), lower + 0.091, sillCenter, 0.093, 0.117, sillLength, paint)
    b.box(
      side * (id === 14 ? 0.875 : 0.909),
      lower + 0.041,
      sillCenter,
      0.062,
      0.04,
      sillLength,
      luxury ? chrome : carbon
    )
    const high = center + 0.054
    const inner = id === 8 ? 0.372 : luxury ? 0.408 : 0.395
    const lift = id === 13 ? 0.059 : compact ? 0.048 : bmw ? 0.021 : 0.018
    const beam =
      id === 13
        ? [
            [0.45, 0.744],
            [0.67, 0.858],
            [0.827, 0.881],
            [0.837, 0.72],
            [0.612, 0.643],
            [0.47, 0.662],
          ]
        : [
            [inner, high - 0.035],
            [0.49, high],
            [0.812, high + lift - 0.02],
            [0.836, high + lift - 0.149],
            [0.512, high - 0.163],
            [inner + 0.013, high - 0.126],
          ]
    panel(f, p(beam), 0.028, 0x10151d, luxury || id === 7 ? chrome : dark, 0.011)
    if (luxury) {
      outline(
        f,
        [
          [0.44, center - 0.04],
          [0.77, center - 0.038],
        ],
        0.059,
        0.018,
        led
      )
      outline(
        f,
        [
          [0.44, center + 0.013],
          [0.77, center + 0.013],
        ],
        0.059,
        0.007,
        chrome
      )
    } else if (bmw) {
      for (const x of [0.51, 0.688]) {
        const y = center - 0.035 + (x - 0.5) * lift * 2
        disc(f, side * x, y, 0.057, 0.048, alloy)
        disc(f, side * x, y, 0.041, 0.054, 0x253349)
        if (id === 7) ring(f, side * x, y, 0.055, 0.062, led, 0.006)
        else
          outline(
            f,
            [
              [x - 0.06, y + 0.003],
              [x - 0.044, y - 0.043],
              [x + 0.023, y - 0.049],
              [x + 0.065, y - 0.005],
            ],
            0.069,
            0.009,
            led
          )
      }
    } else if (id === 13) {
      for (const [x, y, rad] of [
        [0.547, 0.72, 0.048],
        [0.671, 0.761, 0.057],
        [0.776, 0.796, 0.04],
      ]) {
        disc(f, side * x, y, rad, 0.068, alloy)
        disc(f, side * x, y, rad * 0.73, 0.074, 0x182238)
        ring(f, side * x, y, rad * 0.78, 0.085, led, 0.005)
      }
      outline(
        f,
        [
          [0.475, 0.675],
          [0.614, 0.661],
          [0.823, 0.736],
          [0.816, 0.858],
        ],
        0.073,
        0.009,
        led
      )
      // Vented front fender and a pair of recessed intakes above the engine.
      const vent = (x, y, z) => V(side * x, y, z)
      const inset = [
        vent(0.953, 0.777, -1.1),
        vent(0.946, 0.753, -0.963),
        vent(0.935, 0.372, -0.923),
        vent(0.937, 0.466, -1.005),
      ]
      if (side < 0) inset.reverse()
      b.face(...inset, intake)
      line([vent(0.954, 0.775, -1.1), vent(0.95, 0.753, -0.961), vent(0.94, 0.374, -0.923)], 0.013, alloy)
      const scoop = [
        vent(0.313, 0.934, -1.464),
        vent(0.461, 0.932, -1.476),
        vent(0.401, 0.886, -1.81),
        vent(0.361, 0.886, -1.81),
      ]
      if (side < 0) scoop.reverse()
      b.face(...scoop, carbon)
      line([...scoop, scoop[0]], 0.009, dark)
    } else
      for (let i = 0; i < 3; i++) {
        const x = 0.47 + i * 0.125
        disc(f, side * x, center - 0.024 + i * lift * 0.25, 0.045, 0.047, chrome)
        disc(f, side * x, center - 0.024 + i * lift * 0.25, 0.032, 0.052, 0x526278)
      }
    if (id !== 7 && id !== 13)
      outline(
        f,
        [
          [inner + 0.018, center - 0.022],
          [0.5, center + 0.027],
          [0.806, center + 0.005 + lift],
        ],
        0.059,
        0.009,
        led
      )
    outline(
      f,
      [
        [0.807, center + lift - 0.032],
        [0.809, center + lift - 0.085],
      ],
      0.056,
      0.012,
      amber
    )
    if (bmw) {
      const wide = id === 8,
        x = id === 7 ? 0.315 : 0.362,
        bot = wide ? 0.236 : id === 7 ? 0.651 : 0.615
      panel(
        f,
        p([
          [0.018, 0.804],
          [x - 0.037, 0.813],
          [x, 0.771],
          [x - 0.038, bot + 0.039],
          [x - 0.087, bot],
          [0.054, bot],
          [0.018, bot + 0.03],
        ]),
        0.037,
        intake,
        wide ? 0x383d43 : chrome,
        0.016
      )
      const count = wide ? 8 : 7
      for (let j = 0; j < count; j++) {
        const a = 0.056 + (j * (x - 0.139)) / (count - 1)
        if (wide)
          outline(
            f,
            [
              [0.04, 0.29 + j * 0.066],
              [0.277 + j * 0.008, 0.293 + j * 0.066],
            ],
            0.046,
            0.006,
            alloy
          )
        else
          outline(
            f,
            [
              [a, bot + 0.016],
              [a + 0.02, 0.801],
            ],
            0.046,
            0.007,
            dark
          )
      }
      if (wide)
        outline(
          f,
          [
            [0.27, bot + 0.018],
            [0.378, 0.535],
            [0.38, 0.74],
          ],
          0.056,
          0.014,
          carbon
        )
    }
    if (id === 16) continue
    if (nissan) {
      panel(
        r,
        p([
          [0.015, 0.523],
          [0.015, 0.912],
          [0.765, 0.912],
          [0.854, 0.835],
          [0.801, 0.546],
        ]),
        0.025,
        id === 12 ? paint : 0x1b1d25
      )
      for (const [x, rad] of [
        [0.435, id === 12 ? 0.084 : 0.104],
        [0.682, 0.119],
      ]) {
        const y = id === 12 ? 0.735 : 0.765
        disc(r, side * x, y, rad + 0.023, 0.056, intake)
        disc(r, side * x, y, rad, 0.059, 0x630311)
        ring(r, side * x, y, rad * 0.775, 0.078, tail, 0.018)
        ring(r, side * x, y, rad * 0.47, 0.077, 0x8a0a08, 0.008)
        disc(r, side * x, y, rad * 0.29, 0.081, 0x471015)
      }
      const height = id === 12 ? 1.239 : 1.165
      b.rod(r(side * 0.56, 0.94, -0.275), r(side * 0.575, height, -0.131), 0.061, 0.032, paint, 6)
      b.box(side * 0.56, height - 0.067, rear - 0.164, 0.044, 0.12, 0.205, paint)
      b.box(side * 0.785, height, rear - 0.153, 0.027, 0.126, 0.236, paint)
      b.box(side * 0.39, height, rear - 0.135, 0.79, 0.048, 0.191, id === 12 ? paint : carbon)
      b.box(side * 0.389, height + 0.024, rear - 0.035, 0.796, 0.017, 0.014, carbon)
      outline(
        r,
        [
          [0.03, height],
          [0.245, height],
        ],
        -0.026,
        0.007,
        tail
      )
    } else {
      const y = base === 2 ? 1.091 : base === 6 ? 0.939 : 0.909
      const a = luxury
        ? model.series === 'G60'
          ? 0.435
          : 0.535
        : compact
          ? 0.466
          : id === 8
            ? 0.218
            : 0.305
      const lamp = compact
        ? [
            [a, y + 0.04],
            [0.681, y + 0.087],
            [0.823, y + 0.08],
            [0.796, y - 0.097],
            [a, y - 0.094],
          ]
        : [
            [a, y + 0.024],
            [0.56, y + 0.088],
            [0.838, y + 0.078],
            [0.832, y - 0.074],
            [0.535, y - 0.095],
            [a, y - 0.06],
          ]
      panel(r, p(lamp), 0.028, 0x630914, luxury ? chrome : dark, 0.01)
      for (let i = 0; i < 2; i++) {
        const z = y - 0.048 + i * 0.047
        outline(
          r,
          [
            [a + 0.017, z],
            [0.54, z - 0.009],
            [0.765, z],
            [0.816, z + 0.035],
          ],
          0.049,
          0.012,
          tail
        )
      }
      if (!compact)
        outline(
          r,
          [
            [0.511, y + 0.042],
            [0.809, y + 0.031],
          ],
          0.049,
          0.007,
          0xbebfc6
        )
      if (luxury)
        outline(
          r,
          [
            [0, 0.792],
            [0.817, 0.792],
          ],
          0.035,
          0.017,
          chrome
        )
      if (bmw) {
        outline(
          r,
          [
            [0, 1.02],
            [0.53, 1.012],
            [0.762, 0.998],
          ],
          0.004,
          0.017,
          carbon
        )
        b.box(side * 0.895, 0.699, -0.963, 0.044, 0.073, 0.251, dark)
        for (let i = 0; i < 3; i++)
          b.box(
            side * 0.919,
            0.7,
            -1.03 + i * 0.034,
            0.012,
            0.063,
            0.023,
            [0x61bbff, 0x163492, 0xdc3033][i]
          )
      }
    }
    if (!compact) {
      panel(
        r,
        p([
          [0, lower + 0.004],
          [0, 0.248],
          [0.41, 0.344],
          [0.811, 0.352],
          [0.764, lower + 0.01],
        ]),
        0.03,
        carbon
      )
      for (const x of luxury ? [0.602] : [0.513, 0.661]) {
        const rad = luxury ? 0.055 : nissan ? 0.07 : 0.062
        b.rod(r(x * side, 0.248, -0.157), r(x * side, 0.248, 0.061), rad, rad, chrome, 18, true)
        disc(r, x * side, 0.248, rad - 0.007, 0.064, intake)
      }
      if (!luxury)
        for (let i = 1; i <= 3; i++)
          b.box(side * i * 0.116, lower + 0.035, rear, 0.016, 0.112, 0.142, carbon)
      outline(
        r,
        [
          [0.569, 0.401],
          [0.769, 0.399],
        ],
        0.019,
        0.011,
        0x9e0816
      )
    }
  }
  if (id !== 8) {
    panel(
      f,
      [
        [-0.459, 0.494],
        [0.459, 0.494],
        [0.392, lower + 0.069],
        [-0.392, lower + 0.069],
      ],
      0.066,
      intake,
      dark,
      0.015
    )
    if (!low)
      for (let i = 0; i < 5; i++)
        line(
          [f(-0.382, lower + 0.083 + i * 0.043, 0.071), f(0.382, lower + 0.083 + i * 0.043, 0.071)],
          0.005,
          0x383837
        )
  }
  if (luxury) {
    const bottom = id === 10 ? 0.344 : 0.53,
      top = id === 10 ? 1.032 : 0.952
    panel(
      f,
      [
        [-0.368, bottom],
        [0.368, bottom],
        [0.368, top - 0.024],
        [0, top],
        [-0.368, top - 0.024],
      ],
      0.072,
      intake,
      chrome,
      0.027
    )
    for (let i = -12; i <= 12; i++)
      line(
        [f(i * 0.027, bottom + 0.008, 0.076), f(i * 0.027, top - 0.017, 0.076)],
        id === 10 ? 0.006 : 0.005,
        chrome
      )
    if (id === 11)
      for (let i = 1; i < 12; i++)
        line([f(-0.346, bottom + i * 0.033, 0.078), f(0.346, bottom + i * 0.033, 0.078)], 0.004, alloy)
    line([f(0, top, 0.031), f(0, top + 0.104, 0.069)], 0.012, chrome)
    for (const side of [-1, 1])
      line([f(0, top + 0.063, 0.051), f(side * 0.032, top + 0.091, 0.008)], 0.009, chrome)
  } else if (!bmw) {
    const h = id === 12 ? 0.719 : id === 15 ? 0.942 : 0.775
    panel(
      f,
      [
        [-0.386, h],
        [0.386, h],
        [0.307, id === 13 ? 0.335 : h - 0.166],
        [-0.307, id === 13 ? 0.335 : h - 0.166],
      ],
      0.038,
      intake,
      chrome,
      0.013
    )
    if (!low)
      for (let i = 0; i < 4; i++)
        line([f(-0.323, h - 0.03 - i * 0.033, 0.042), f(0.323, h - 0.03 - i * 0.033, 0.042)], 0.005, alloy)
  }
  if (!low) {
    for (const [at, y] of [
      [f, luxury ? 0.84 : bmw ? 0.854 : center - 0.028],
      [r, nissan ? 0.772 : 0.866],
    ]) {
      disc(at, 0, y, 0.055, 0.092, chrome)
      disc(at, 0, y, 0.048, 0.096, intake)
      if (bmw) {
        for (let i = 0; i < 16; i++) {
          const a = (i * TAU) / 16,
            c = ((i + 1) * TAU) / 16,
            pt = (t) => at(0.036 * Math.cos(t), y + 0.036 * Math.sin(t), 0.099)
          const points = [at(0, y, 0.099), pt(a), pt(c)]
          if (at === f) points.reverse()
          b.face(...points, null, i % 8 >= 4 ? 0xfafafa : 0x1077bd)
        }
      } else if (nissan) {
        line([at(-0.033, y + 0.016, 0.101), at(0.032, y + 0.016, 0.101)], 0.012, chrome)
        line([at(-0.02, y - 0.028, 0.101), at(0.023, y - 0.012, 0.101)], 0.013, 0xc82021)
      } else ring(at, 0, y, 0.03, 0.099, id === 11 ? 0xd9ac60 : chrome, 0.007)
    }
  }
  if (!low && (bmw || nissan)) {
    for (const [name, part] of pieces) if (name.startsWith('wheel_')) wheelArch(b, part.pivot, id)
  }
  smoothPaint(b)
  merge(pieces.get('body'), b)
  for (const [name, part] of pieces) if (name.startsWith('wheel_')) rim(part, id, low)
}
