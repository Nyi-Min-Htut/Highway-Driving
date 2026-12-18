// Positions are metres. Heading zero points north, positive turns go clockwise.
export const TAU = 2 * Math.PI,
  gap = 80,
  edge = 9.3
export const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
export const approach = (v, to, rate, dt) => to + (v - to) * Math.exp(-rate * dt)
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const heading = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
export const offset = (p, h, right, forward) => ({
  x: p.x + right * Math.cos(h) + forward * Math.sin(h),
  z: p.z + right * Math.sin(h) - forward * Math.cos(h),
})
export function rng(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const nodes = [],
  roads = [],
  blocks = []
export const nodeAt = (x, z) => nodes.find((p) => p.x === x && p.z === z)
for (let z = -320; z <= 320; z += gap)
  for (let x = -480; x <= (z <= -160 ? 160 : 0); x += gap) nodes.push({ x, z, links: [] })
for (const a of nodes) {
  for (const [dx, dz] of [
    [gap, 0],
    [0, gap],
  ]) {
    const b = nodeAt(a.x + dx, a.z + dz)
    if (!b) continue
    a.links.push(b)
    b.links.push(a)
    roads.push({ a, b, x: a.x + dx / 2, z: a.z + dz / 2, vertical: !!dz })
  }
  if (nodeAt(a.x + gap, a.z + gap)) blocks.push({ x: a.x + 40, z: a.z + 40 })
}
export const districts = [
  { x: -400, z: -247, name: 'Northcrest' },
  { x: -214, z: -26, name: 'Midtown' },
  { x: -389, z: 185, name: 'The Foundry' },
  { x: -118, z: 219, name: 'South Quay' },
  { x: -45, z: -6, name: 'Coral Beach' },
  { x: 79, z: -220, name: 'Marina Heights' },
]
// Each direction has a green, a short amber and a full stop before the other opens.
export function signalPhase(time, horizontal) {
  const t = (time + (horizontal ? 13 : 0)) % 26
  return t < 10.7 ? -1 : t < 12.25 ? 0 : 1
}
export function district(p) {
  if (p.x >= -75 && p.z > -154) return 'Coral Beach'
  if (p.x >= -90 && p.z <= -154) return 'Marina Heights'
  if (p.x < -305 && p.z < -85) return 'Northcrest'
  if (p.z > 100) return p.x < -266 ? 'The Foundry' : 'South Quay'
  return 'Midtown'
}
export function street(p) {
  const x = clamp(Math.round(p.x / gap), -6, 2),
    z = clamp(Math.round(p.z / gap), -4, 4)
  if (p.x > 14 && p.z > -145) return p.x > 26 ? 'Sunset Sands' : 'The Promenade'
  return Math.abs(p.x - x * gap) < Math.abs(p.z - z * gap)
    ? [
        'Canyon Road',
        'Vine Street',
        'Franklin Ave',
        'Pioneer Blvd',
        'Mercado Ave',
        'King Street',
        'Ocean Drive',
        'Palm Avenue',
        'Marina Way',
      ][x + 6]
    : [
        'Skyline Blvd',
        'Prospect Way',
        'Bayshore Road',
        'Apollo Street',
        'Pier Street',
        'Salinas Blvd',
        'Cabrillo Street',
        'Liberty Ave',
        'Port Road',
      ][z + 4]
}
export function nearestRoad(p) {
  let best,
    min = Infinity
  for (const r of roads) {
    const q = { x: clamp(p.x, r.a.x, r.b.x), z: clamp(p.z, r.a.z, r.b.z) }
    const d = dist(p, q)
    if (d < min) {
      best = { ...q, r, d }
      min = d
    }
  }
  return best
}
export function nearestNode(p) {
  let best,
    min = Infinity
  for (const n of nodes) {
    const d = dist(p, n)
    if (d < min) {
      min = d
      best = n
    }
  }
  return best
}
// Search through junctions, keeping both partial street segments at the ends.
export function route(p, q) {
  const s = nearestRoad(p),
    t = nearestRoad(q)
  const clean = (path) =>
    path.filter((v, i) => !i || dist(v, path[i - 1]) > 0.1).map(({ x, z }) => ({ x, z }))
  if (s.r === t.r) return clean([p, s, t, q])
  const cost = new Map(),
    from = new Map(),
    open = new Set([s.r.a, s.r.b])
  for (const n of open) cost.set(n, dist(s, n))
  while (open.size) {
    let n
    for (const a of open) if (!n || cost.get(a) < cost.get(n)) n = a
    open.delete(n)
    for (const a of n.links) {
      const score = cost.get(n) + gap
      if (score < (cost.get(a) ?? Infinity)) {
        cost.set(a, score)
        from.set(a, n)
        open.add(a)
      }
    }
  }
  const score = (n) => cost.get(n) + dist(n, t)
  let n = score(t.r.a) < score(t.r.b) ? t.r.a : t.r.b
  const path = []
  while (n) {
    path.unshift(n)
    n = from.get(n)
  }
  return clean([p, s, ...path, t, q])
}
export const garageSites = [
  { x: -76, z: 117 },
  { x: -315, z: -122 },
  { x: 85, z: -282 },
  { x: -395, z: 196 },
]
export const drops = [
  [17, 90],
  [-147, 12],
  [-211, -93],
  [-413, 126],
  [-307, -261],
  [132, -307],
  [-13, -205],
  [-38, 307],
  [-447, 307],
  [-322, 3],
  [22, -65],
  [-265, 227],
].map(([x, z]) => ({ x, z }))
export const ramps = [
  { x: -234, z: 201, h: 0 },
  { x: -474, z: -32, h: 0 },
  { x: -112, z: -314, h: Math.PI / 2 },
  { x: 25, z: 260, h: 0 },
]
export function rampLocal(r, p) {
  const x = p.x - r.x,
    z = p.z - r.z
  return { right: x * Math.cos(r.h) + z * Math.sin(r.h), forward: x * Math.sin(r.h) - z * Math.cos(r.h) }
}
export const startPoint = { x: 5.7, z: 128 }
export const jobs = [
  {
    name: 'Marina Run',
    fee: 650,
    steps: [
      [5, -51, 'Drive to the pickup'],
      [111, -155, 'Deliver the case to the marina'],
    ],
  },
  {
    name: 'City Sprint',
    fee: 1300,
    time: 74,
    steps: [
      [45, -238, 'Reach the start line'],
      [-78, -238],
      [-82, -83],
      [-319, -82],
      [-318, 78],
      [-163, 83],
      [-158, 237],
      [-4, 239],
      [4, 91],
    ],
  },
  {
    name: 'Hot Property',
    fee: 1950,
    steps: [
      [-161, 120, 'Meet the crew'],
      [-314, 202, 'Pick up the getaway car', 'swap'],
      [-3, -112, 'Lose the patrol and reach the coast', 'escape'],
    ],
  },
  {
    name: 'Beachcomber',
    fee: 1100,
    steps: [
      [6, 84, 'Drive to the promenade'],
      [23, 48, 'Collect the envelope on foot', 'walk'],
      [-78, 157, 'Drive to the handoff'],
    ],
  },
  {
    name: 'Night Shift',
    fee: 2350,
    time: 86,
    steps: [
      [-160, 270, 'Go to the freight terminal'],
      [-473, 239],
      [-477, -159],
      [-320, -162],
      [-316, -314],
      [76, -316],
      [80, -160],
      [5, -124],
      [4, 244],
    ],
  },
  {
    name: 'The Long Way Home',
    fee: 3500,
    steps: [
      [0, 273, 'Meet the driver'],
      [-398, 159, 'Take the silver coupe', 'swap'],
      [-241, -80, 'Pick up the second case'],
      [159, -232, 'Escape to Marina Heights', 'escape'],
    ],
  },
]
export function jobTarget(index, step) {
  const j = jobs[index % jobs.length],
    [x, z, text, action] = j.steps[step]
  return { x, z, text: text || 'Checkpoint ' + step + ' / ' + (j.steps.length - 1), action }
}
