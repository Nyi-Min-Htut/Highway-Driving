import { waterfront, sidewalks } from './streetlife.js'
import { haloTexture } from './particles.js'
import { palmMaterial, shopWindows, wetAsphalt } from './surfaces.js'
import { Batch, T, V, group, paint, lit, texture, canvas, noiseTexture } from './render.js'
import {
  signalPhase,
  nearestRoad,
  nodes,
  roads,
  blocks,
  ramps,
  offset,
  TAU,
  rng,
  edge,
  district,
  garageSites,
  dist,
} from './streets.js'
const rand = rng(2027),
  pick = (arr) => arr[Math.floor(rand() * arr.length)]
const white = 0xfff5df,
  steel = 0x363a40,
  yellow = 0xffc244,
  shell = 0xf9e0cd
const facades = [0xd1bc9e, 0xc3a996, 0xcac5b4, 0x809897, 0xbc9788, 0xa89d93, 0x939c9e, 0xd3b485]
const names = [
  'SOLANA',
  'PALM CLUB',
  'OCEANIC',
  'HAVANA',
  'SUNSET',
  'CAFE 76',
  'LAGUNA',
  'STARLITE',
  'TROPICO',
  'DEL MAR',
  'MOTEL',
  'MIRAGE',
  'GARAGE',
  'CITRUS',
  'ARCADE',
  'SURF CO.',
]
const accents = [0xe34f56, 0x238f94, 0x28507c, 0xe5913d, 0x338da3, 0xbf4763]
function signAtlas() {
  return new T.MeshBasicMaterial({
    map: texture(
      canvas(2048, 1024, (c) => {
        for (let i = 0; i < names.length; i++) {
          c.save()
          c.translate((i % 4) * 512, Math.floor(i / 4) * 256)
          c.fillStyle = ['#652a2b', '#153b40', '#152436', '#49222a', '#985121', '#23404a'][i % 6]
          c.fillRect(0, 0, 512, 256)
          c.strokeStyle = '#fff6be'
          c.lineWidth = 4
          c.strokeRect(14, 15, 484, 226)
          c.fillStyle = '#fff6d9'
          c.textAlign = 'center'
          c.font = i % 3 === 1 ? '95px Script' : '700 96px Cond'
          c.fillText(
            i % 3 === 1 ? names[i].replace(/\B[A-Z]/g, (l) => l.toLowerCase()) : names[i],
            256,
            145,
            446
          )
          c.font = '800 26px Barlow'
          c.fillText(i === 12 ? 'R E P A I R   +   P A I N T' : '★    ★    ★', 256, 207)
          c.restore()
        }
      })
    ),
    vertexColors: true,
  })
}
function sign(b, x, y, z, w, h, r, i) {
  const dx = Math.cos(r) * w * 0.5,
    dz = -Math.sin(r) * w * 0.5
  b.face(
    V(x - dx, y - h * 0.5, z - dz),
    V(x + dx, y - h * 0.5, z + dz),
    V(x + dx, y + h * 0.5, z + dz),
    V(x - dx, y + h * 0.5, z - dz),
    white
  )
  for (let k = b.t.length - 8; k < b.t.length; k += 2) {
    b.t[k] = ((i % 4) + b.t[k] * 0.99 + 0.005) / 4
    b.t[k + 1] = (3 - Math.floor(i / 4) + b.t[k + 1] * 0.99 + 0.005) / 4
  }
}
function windowMaterial(tower) {
  const glow = texture(
    canvas(512, 512, (c) => {
      const random = rng(tower ? 917 : 308)
      c.fillStyle = '#070921'
      c.fillRect(0, 0, 512, 512)
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const x = 128 * i + (tower ? 6 : 19),
            y = 128 * j + (tower ? 13 : 28)
          for (let k = 0; k < 2; k++) {
            const hot = random()
            c.fillStyle = hot < 0.19 ? '#fbd486' : hot < 0.34 ? '#a0d5f1' : '#0b1233'
            c.fillRect(x + k * (tower ? 60 : 46), y, tower ? 54 : 43, tower ? 106 : 75)
          }
        }
    }),
    true
  )
  return new T.MeshLambertMaterial({
    emissiveMap: glow,
    vertexColors: true,
    map: texture(
      canvas(512, 512, (c) => {
        c.fillStyle = tower ? '#9cbbce' : '#fff9ed'
        c.fillRect(0, 0, 512, 512)
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++) {
            c.save()
            c.translate(i * 128, j * 128)
            const x = tower ? 3 : 17,
              y = tower ? 4 : 21,
              w = 128 - x * 2,
              h = 128 - y * 2
            c.fillStyle = tower ? '#345c77' : '#355168'
            c.fillRect(x - 3, y - 3, w + 6, h + 8)
            const gradient = c.createLinearGradient(0, y, 20, y + h)
            gradient.addColorStop(0, pick(['#234d69', '#3c6076', '#3c6d88', '#234964']))
            gradient.addColorStop(1, tower ? '#99cee0' : '#739eb9')
            c.fillStyle = gradient
            c.fillRect(x, y, w, h)
            c.fillStyle = '#d9f5fc0c'
            c.beginPath()
            c.moveTo(x, y)
            c.lineTo(x + w * 0.83, y)
            c.lineTo(x, y + h * 0.77)
            c.fill()
            for (let k = 0; k < 9; k++) {
              c.fillStyle = k % 2 ? '#040e1a1c' : '#0208190e'
              c.fillRect(x, y + (k * h) / 9, w, h / 16)
            }
            c.fillStyle = '#08101895'
            c.fillRect(x, y, w, h * 0.45)
            c.fillStyle = '#141d2398'
            c.fillRect(x, y, w, 8)
            c.fillStyle = '#c5d8d8'
            c.fillRect(62, y, 3, h)
            if (!tower) {
              c.fillStyle = '#fff'
              c.fillRect(x - 6, 128 - y, w + 12, 7)
              c.fillRect(x, 84, w, 3)
            }
            c.restore()
          }
      }),
      true
    ),
  })
}
function walls(b, x, z, w, d, base, h, color, scale) {
  for (let i = 0; i < 4; i++) {
    const r = (i * TAU) / 4,
      l = i % 2 ? d : w,
      v = (i % 2 ? w : d) * 0.5,
      dx = Math.cos(r) * l * 0.5,
      dz = -Math.sin(r) * l * 0.5
    const u = x + Math.sin(r) * v,
      t = z + Math.cos(r) * v
    b.face(
      V(u - dx, base, t - dz),
      V(u + dx, base, t + dz),
      V(u + dx, base + h, t + dz),
      V(u - dx, base + h, t - dz),
      color,
      Math.round(l / scale) / 4,
      scale === 5.9 ? 1 : Math.round(h / 3.2) / 4
    )
  }
}
function building(ctx, x, z, w, d, floors, col, tower, signID, shop = true) {
  const { solid: b, win, glass, signs, obstacle } = ctx
  const h = floors * 3.2 + 4.1,
    trim = pick(accents)
  obstacle(x, z, w, d, h)
  b.box(x, 2.05, z, w, 4.1, d, 0x21323a)
  walls(ctx.shop, x, z, w + 0.036, d + 0.036, 0.12, 3.2, white, 5.9)
  b.box(x, 0.19, z, w + 0.27, 0.16, d + 0.27, 0x544b46)
  b.box(x, 3.95, z, w + 0.85, 0.55, d + 0.85, col)
  walls(
    tower ? glass : win,
    x,
    z,
    w,
    d,
    4.1,
    h - 4.1,
    tower ? pick([0xbaf2ff, 0x92b2d3, 0x8ed7eb, 0xdde6ff, 0xffebdf]) : col,
    tower ? 2.3 : 3.45
  )
  b.box(x, h + 0.12, z, w + 0.6, 0.46, d + 0.6, white)
  b.box(x, h + 0.56, z, w + 0.22, 0.46, d + 0.22, col)
  b.box(x, h + 1.2, z, w * 0.62, 1.2, d * 0.64, 0xc1bdaf)
  if (tower) {
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        b.box(x + s * w * 0.48, h / 2, z + t * d * 0.48, w * 0.07, h + 1, d * 0.07, shell)
    if (floors >= 13) {
      b.box(x, h + 2, z, w * 0.68, 3.8, d * 0.68, 0x85a1b5)
      b.rod(V(x, h, z), V(x, h + 14, z), 0.46, 0.13, steel, 5)
    }
    for (let i = 4; i < floors; i += 6) b.box(x, 4 + i * 3.2, z, w + 0.32, 0.32, d + 0.32, shell)
  } else {
    for (let i = 1; i <= floors; i += 2) {
      const y = 4.08 + i * 3.2
      b.box(x, y, z, w + 0.38, 0.22, d + 0.38, white)
      if (floors >= 4) {
        b.box(x + w / 2 + 0.38, y, z, 0.98, 0.27, d * 0.9, col)
        b.box(x + w / 2 + 0.78, y + 0.49, z, 0.16, 0.78, d * 0.9, 0x85b3bf)
        b.box(x + w / 2 + 0.8, y + 0.96, z, 0.2, 0.14, d * 0.9, white)
      }
    }
    b.box(x, h + 0.28, z, w + 0.74, 0.18, d + 0.74, trim)
  }
  for (const s of [-1, 1]) {
    for (let j = -2; j <= 2; j++) {
      b.box(x + s * (w / 2 - 0.21), 1.9, z + j * d * 0.228, 0.7, 3.8, 0.51, col)
      b.box(x + j * w * 0.228, 1.9, z + s * (d / 2 - 0.21), 0.51, 3.8, 0.7, col)
    }
    b.box(x + s * (w / 2 + 0.67), 3.12, z, 1.47, 0.095, d * 0.91, 0x272831)
    b.box(x, 3.12, z + s * (d / 2 + 0.67), w * 0.91, 0.095, 1.47, 0x272831)
    b.box(x + s * (w / 2 + 0.57), 3.35, z, 1.32, 0.34, d * 0.88, trim)
    b.box(x, 3.35, z + s * (d / 2 + 0.57), w * 0.88, 0.34, 1.32, trim)
  }
  if (shop) {
    sign(signs, x + w / 2 + 0.56, 4.91, z, Math.min(9, d * 0.75), 2.35, TAU / 4, signID)
    sign(signs, x, 4.91, z + d / 2 + 0.56, Math.min(8, w * 0.8), 2.35, 0, (signID + 3) % 12)
    sign(signs, x - w / 2 - 0.56, 4.91, z, 7.4, 2.35, -TAU / 4, (signID + 2) % 12)
  }
  if (!tower && floors > 2 && shop) {
    const X = x + w / 2 + 0.65,
      Z = z + d * 0.39
    b.box(X, h - 1.5, Z, 1.28, 6.7, 1.65, trim)
    for (let i = 0; i < 3; i++) b.box(X, h + 1 - i * 0.42, Z, 1.44, 0.14, 1.8, white)
    sign(signs, X, h - 1.86, Z + 0.84, 1.23, 4.65, 0, signID)
  }
}
function palm(b, x, z, h, obstacle, leaves) {
  const dx = rand() * 0.9 - 0.45,
    dz = rand() * 0.9 - 0.45
  const crown = V(x + dx, h, z + dz)
  b.rod(V(x, 0, z), crown, 0.202, 0.105, 0x584b3f, 9)
  for (let i = 1; i <= 17; i++) {
    const p = V(x + (dx * i) / 18, (h * i) / 18, z + (dz * i) / 18)
    b.rod(p, p.clone().add(V(0, 0.056, 0)), 0.215 - 0.005 * i, 0.21 - 0.005 * i, 0x817365, 7)
  }
  b.rod(crown.clone().add(V(0, -0.86, 0)), crown, 0.26, 0.49, 0x71612f, 6)
  if (obstacle) obstacle(x, z, 0.38, 0.38, h)
  const a0 = rand() * TAU
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + a0,
      size = (0.8 + rand() * 0.35) * Math.min(h / 7, 1.26),
      l = (i < 8 ? 3.7 : 2.75) * size
    const rise = i < 8 ? 0.48 + rand() * 0.66 : 1.5 + rand() * 0.64,
      fall = i < 8 ? 1.55 + rand() : 0.15 + rand()
    const col = pick([0x315430, 0x637635, 0x586825, 0x2b5536, 0x787b41, 0x43542a])
    const pt = (u, width = 0) =>
      V(
        crown.x + Math.cos(a) * u * l + Math.sin(a) * width,
        h + rise * Math.sin(u * 2.33) - fall * u * u - Math.abs(width) * 0.16,
        crown.z + Math.sin(a) * u * l - Math.cos(a) * width
      )
    const width = size * (i < 8 ? 0.73 : 0.55)
    for (let j = 0; j < 7; j++) {
      const u = j / 7,
        v = (j + 1) / 7
      const edge = (t, side) => pt(t, side * width * (0.52 + 0.56 * Math.sin(t * 3.05)))
      leaves.face(edge(u, -1), edge(v, -1), edge(v, 1), edge(u, 1), col)
      leaves.t.splice(-8, 8, u, 0, v, 0, v, 1, u, 1)
    }
  }
}
const lamps = []
function streetLamp(b, x, z, s) {
  lamps.push({ x: x + s * 2.36, z })
  const p = V(x, 6.65, z)
  b.rod(V(x, 0, z), p, 0.105, 0.072, steel, 7)
  b.rod(V(x, 0, z), V(x, 0.75, z), 0.2, 0.14, steel, 7)
  b.rod(p, V(x + s * 1.15, 7.45, z), 0.085, 0.075, steel, 6)
  b.box(x + s * 1.94, 7.45, z, 1.7, 0.15, 0.31, steel)
  b.box(x + s * 2.36, 7.36, z, 0.86, 0.1, 0.33, 0xffecac)
}
function bench(b, x, z) {
  for (let i = 0; i < 3; i++) b.box(x - 0.22 + i * 0.22, 0.57, z, 0.18, 0.115, 2.15, 0xb77445)
  for (let i = 0; i < 2; i++) b.box(x + 0.32, 0.86 + i * 0.21, z, 0.11, 0.17, 2.15, 0xba7d54)
  for (const s of [-1, 1]) b.box(x, 0.33, z + s * 0.8, 0.57, 0.51, 0.12, steel)
}
function park(ctx, x, z) {
  const b = ctx.solid
  b.flat(x, 0.13, z, 53, 53, 0x85b45c)
  for (let i = -1; i <= 1; i += 2) {
    b.flat(x, 0.145, z + i * 9, 53, 3.4, 0xf5dfbe)
    b.flat(x + i * 9, 0.146, z, 3.4, 53, 0xf5dfbe)
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        palm(
          b,
          x + i * (14 + rand() * 9),
          z + s * (14 + rand() * 9),
          6 + rand() * 3,
          ctx.obstacle,
          ctx.leaves
        )
      bench(b, x + 6 * i, z + 4 * s)
    }
  }
  b.rod(V(x, 0, z), V(x, 0.85, z), 5.7, 5.7, shell, 20, true)
  b.rod(V(x, 0.86, z), V(x, 0.89, z), 5.1, 5.1, 0x3ebfd1, 20, true)
  b.rod(V(x, 0.8, z), V(x, 5, z), 1.35, 0.42, white, 7, true)
  ctx.obstacle(x, z, 10, 10, 4)
}
function freightYard(ctx, x, z) {
  const b = ctx.solid,
    red = 0xdd492b
  b.flat(x, 0.13, z, 51, 51, 0x8f8e90)
  for (const side of [-1, 1])
    for (const row of [-1, 0, 1]) {
      const X = x + side * 16,
        Z = z + row * 14,
        stack = 1 + Math.abs((x / 40 + z / 40 + row * 4 + side) % 3)
      ctx.obstacle(X, Z, 12.3, 4.2, stack * 3.6)
      for (let i = 0; i < stack; i++) {
        const base = i * 3.6 + 0.15,
          col = [0x238882, 0xc64c37, 0x336593, 0xe0ab43][(row * 3 + 6 + i + side) % 4]
        b.box(X, base + 1.8, Z, 12.3, 3.6, 4.2, col)
        for (const s of [-1, 1]) {
          for (let k = -7; k <= 7; k++) b.box(X + k * 0.78, base + 1.8, Z + s * 2.11, 0.12, 3.4, 0.15, col)
          for (const t of [-1, 1]) b.box(X + s * 6.17, base + 1.8, Z + t * 1.7, 0.18, 3.56, 0.14, steel)
          b.box(X + 4.43, base + 2.4, Z + s * 2.21, 1.54, 0.78, 0.08, white)
        }
      }
    }
  for (const side of [-1, 1]) {
    for (const t of [-1, 1]) {
      const X = x + side * 9,
        Z = z + t * 20
      b.box(X, 1, Z, 3, 2, 5, steel)
      ctx.obstacle(X, Z, 3, 5, 18)
      b.rod(V(X, 1, Z), V(x + side * 5, 20, Z), 1.22, 0.86, red, 4)
      b.rod(V(x + side * 5, 20, Z), V(x + side * 5, 28, Z), 0.5, 0.5, red, 4)
      b.rod(V(x + side * 5, 28, Z), V(x + side * 5, 20, z + t * 32), 0.11, 0.11, steel, 6)
      b.rod(V(x + side * 5, 28, Z), V(x + side * 5, 20, z), 0.11, 0.11, steel, 6)
    }
    b.box(x + side * 5, 19.7, z, 1.75, 2, 64, red)
    b.box(x + side * 5, 20.8, z, 1.78, 0.23, 64, white)
    b.rod(V(x + side * 4, 18, z - 3), V(x + side * 4, 11, z - 3), 0.082, 0.082, steel, 6)
  }
  b.box(x, 18.8, z - 3, 13, 2.6, 5, red)
  b.box(x, 11, z - 3, 10, 0.62, 3.4, yellow)
  b.box(x + 7, 17.5, z - 3, 3.2, 3, 4.6, white)
  b.box(x + 7, 17.6, z - 3, 3.35, 1.6, 4.7, 0x416a87)
}
function drawBlock(ctx, x, z) {
  const b = ctx.solid,
    area = district({ x, z })
  const roadHalf = 40 - edge
  b.box(x, 0.017, z, roadHalf * 2, 0.19, roadHalf * 2, 0x706d67)
  ctx.walkway.flat(x, 0.115, z, roadHalf * 2, roadHalf * 2, 0xc8bba9, 15, 15)
  for (const s of [-1, 1]) {
    b.flat(x + s * (roadHalf - 0.18), 0.117, z, 0.36, roadHalf * 2, 0xfaebd8)
    b.flat(x, 0.117, z + s * (roadHalf - 0.18), roadHalf * 2, 0.36, 0xfaebd8)
    for (let j = -8; j <= 8; j++) {
      b.flat(x + s * 28, 0.12, z + j * 3.6, 5.36, 0.022, 0x99968f)
      b.flat(x + j * 3.6, 0.12, z + s * 28, 0.022, 5.36, 0x99968f)
    }
    streetLamp(b, x + s * 29.65, z - 7, -s)
    for (const i of [-1, 1]) palm(b, x + s * 28.35, z + i * 19, 6 + rand() * 4, ctx.obstacle, ctx.leaves)
  }
  if (
    (x === -200 && z === -40) ||
    (x === -360 && z === -200) ||
    (x === -40 && z === -120) ||
    (x === -200 && z === 200)
  ) {
    park(ctx, x, z)
    return
  }
  if ((x === -360 && z === 120) || (x === -440 && z === 200) || (x === -120 && z === 280)) {
    freightYard(ctx, x, z)
    return
  }
  const industrial = area === 'The Foundry'
  const high = area === 'Midtown' || area === 'Marina Heights'
  const garage = garageSites.find((p) => Math.abs(p.x - x) < 40 && Math.abs(p.z - z) < 40)
  for (let i = 0; i < 4; i++) {
    const sx = i % 2 === 0 ? 1 : -1,
      sz = i < 2 ? 1 : -1
    const X = x + sx * 13,
      Z = z + sz * 13
    const tall = high && (rand() < 0.58 || (x === 40 && z === -200))
    let floors = tall
      ? Math.floor(rand() * 16 + 9)
      : industrial
        ? 1
        : Math.floor(rand() * (high ? 7 : 4) + 2)
    const c = pick(facades)
    const id =
      garage && Math.sign(garage.x - x) === sx
        ? 12
        : x === -40 && z === 120 && sx === 1
          ? sz === 1
            ? 1
            : 0
          : Math.floor(rand() * 12)
    if (x === -40 && z === 120 && sx === 1) floors = sz === 1 ? 4 : 3
    if (x === -40 && z === 40 && sx === 1) floors = 6
    building(
      ctx,
      X,
      Z,
      tall ? 19 + rand() * 4 : 24,
      tall ? 19 + rand() * 4 : 24,
      floors,
      industrial ? 0xc5bec2 : c,
      tall,
      id
    )
    if (industrial) b.box(X, 1.6, Z + 12.03, 14, 3, 0.11, 0x716b69)
  }
}
function makeRamps(scene) {
  const b = new Batch()
  for (const r of ramps) {
    const pt = (s, d, dy = 0) => {
      const p = offset(r, r.h, s, d)
      return V(p.x, 0.055 + (d + 5) * 0.233 + dy, p.z)
    }
    const quad = (left, right, d, e, c, y = 0) =>
      b.face(pt(left, d, y), pt(right, d, y), pt(right, e, y), pt(left, e, y), c)
    quad(-2.46, 2.46, -5, 5, steel)
    for (const s of [-1, 1]) {
      const a = pt(s * 2.46, -5),
        c = pt(s * 2.46, 5),
        d = pt(s * 2.46, 5, -2.33)
      b.face(a, s > 0 ? d : c, s > 0 ? c : d, null, 0xe36723)
      for (let i = 0; i < 10; i++)
        quad(s * 2.18 - 0.255, s * 2.18 + 0.255, i - 5, i - 4, i % 2 ? yellow : 0x212935, 0.017)
      for (const j of [-4.4, -1.6, 1.2]) {
        const p = pt(0, j + 1.28, 0.02),
          q = pt(s * 1.49, j, 0.02),
          u = pt(s * 1.49, j + 0.81, 0.02),
          v = pt(0, j + 2.09, 0.02)
        b.face(p, s > 0 ? q : v, u, s > 0 ? v : q, yellow)
      }
    }
    b.face(pt(2.46, 5, -2.33), pt(-2.46, 5, -2.33), pt(-2.46, 5), pt(2.46, 5), steel)
  }
  b.mesh(scene)
}
function makeRoads(scene, art, roadView) {
  const signals = Array.from({ length: 2 }, () => [new Batch(), new Batch(), new Batch()])
  const pavement = new Batch(),
    stripe = new Batch(),
    props = new Batch()
  const color = 0x626371
  for (const { x, z, vertical: v } of roads) {
    const length = 80 - edge * 2
    pavement.flat(x, 0.009, z, v ? edge * 2 : length, v ? length : edge * 2, color, v ? 1 : 3, v ? 3 : 1)
    const mark = (off, p, w, l, c) =>
      stripe.flat(x + (v ? off : p), 0.023, z + (v ? p : off), v ? w : l, v ? l : w, c)
    for (const s of [-1, 1]) {
      mark(s * 0.15, 0, 0.135, length - 4, 0xffc13c)
      mark(s * 8, 0, 0.125, length - 5, 0xfdf8de)
      for (let j = -3; j <= 3; j++) mark(s * 4, j * 7.8, 0.145, 3.45, 0xf9ede0)
      for (let k = -7; k <= 7; k++) mark(k * 1.12, s * (length / 2 - 1.54), 0.62, 2.4, 0xf6ecde)
      mark((v ? -1 : 1) * s * 4.2, s * (length / 2 - 3.54), 7.6, 0.33, white)
    }
  }
  for (const { x, z, links } of nodes) {
    pavement.flat(x, 0.009, z, edge * 2, edge * 2, color)
    if (links.length < 3) continue
    for (const s of [-1, 1]) {
      const X = x + 10 * s,
        Z = z - 10 * s
      props.rod(V(X, 0, Z), V(X, 5.85, Z), 0.12, 0.09, steel, 8)
      props.rod(V(X, 5.8, Z), V(x + 3 * s, 5.8, Z), 0.1, 0.08, steel, 7)
      props.rod(V(X, 5.8, Z), V(X, 5.8, z - 3 * s), 0.1, 0.08, steel, 7)
      for (let k = 0; k < 2; k++) {
        const xx = k ? X : x + 3.45 * s,
          zz = k ? z - 3.45 * s : Z
        props.box(xx, 5.25, zz, k ? 0.36 : 0.55, 1.32, k ? 0.55 : 0.36, 0x252934)
        for (let j = -1; j <= 1; j++) {
          const pt = V(xx + (k ? -s * 0.18 : 0), 5.22 + j * 0.38, zz + (k ? 0 : s * 0.18))
          signals[k][j + 1].rod(
            pt,
            pt.clone().add(V(k ? -s * 0.067 : 0, 0, k ? 0 : s * 0.067)),
            0.154,
            0.154,
            white,
            8,
            true
          )
        }
      }
    }
  }
  for (const batch of [pavement, stripe]) {
    for (let i = 0; i < batch.p.length / 3; i++) {
      batch.t[2 * i] = batch.p[3 * i] / 4.5
      batch.t[2 * i + 1] = batch.p[3 * i + 2] / 4.5
    }
  }
  pavement.mesh(scene, wetAsphalt(art, roadView), false).layers.set(1)
  const lines = new T.MeshLambertMaterial({
    map: art['asphalt-color'],
    vertexColors: true,
    color: new T.Color(3.1, 3.1, 2.95),
  })
  stripe.mesh(scene, lines, false).layers.set(1)
  props.mesh(scene)
  const lamps = signals.map((set) =>
    set.map((b, j) => {
      const m = new T.MeshBasicMaterial()
      b.mesh(scene, m, false, false)
      return m
    })
  )
  return (t) =>
    lamps.forEach((set, k) =>
      set.forEach((m, i) => {
        const lit = signalPhase(t, k) === i - 1
        m.color.set(lit ? [0x19ff8e, 0xffad16, 0xff1711][i] : 0x312829).multiplyScalar(lit ? 3.4 : 1)
      })
    )
}
function pier(scene, obstacle) {
  const b = new Batch(),
    x = 54,
    z = 0
  b.box(57, 0.015, z, 60, 0.19, 17, 0xc6936c)
  for (let i = 0; i < 60; i++) b.flat(27 + i, 0.115, z, 0.033, 17, 0x895942)
  for (const s of [-1, 1])
    for (let j = 0; j < 8; j++) {
      b.rod(V(32 + j * 7, -1, 8 * s), V(32 + j * 7, 1, 8 * s), 0.17, 0.17, 0x614334, 6)
    }
  const radius = 15
  const wheel = group(scene, x, 17.9, z),
    rim = new Batch()
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) b.rod(V(x + s * 6, 0.1, t * 2.3), V(x, 18, t * 1.9), 0.47, 0.26, white, 8)
    const point = (i, r) => V(r * Math.sin((i * TAU) / 32), r * Math.cos((i * TAU) / 32), s * 1.45)
    for (let j = 0; j < 32; j++) {
      for (const r of [radius, radius - 1.6]) rim.rod(point(j, r), point(j + 1, r), 0.153, 0.153, white, 5)
      rim.rod(point(j, radius), point(j + 1, radius - 1.6), 0.079, 0.079, 0xff6159, 5)
      if (j % 2 === 0) rim.rod(point(j, 0.5), point(j, radius), 0.088, 0.084, white, 5)
    }
  }
  for (let j = 0; j < 16; j++) {
    const px = radius * Math.sin((j * TAU) / 16),
      py = radius * Math.cos((j * TAU) / 16)
    rim.rod(V(px, py, -1.79), V(px, py, 1.79), 1.12, 1.12, [0xff6957, 0xffb933, 0x3ac6dc][j % 3], 10, true)
    rim.rod(V(px, py, -1.81), V(px, py, 1.81), 0.72, 0.72, 0x29496a, 10, true)
  }
  rim.rod(V(0, 0, -2.1), V(0, 0, 2.1), 2, 2, 0xf3644b, 12, true)
  obstacle(x, z, 13, 4.6, 18)
  rim.mesh(wheel)
  const bulbs = new Batch()
  for (let i = 0; i < 96; i++) {
    const a = (i * TAU) / 96
    bulbs.box(
      radius * Math.sin(a),
      radius * Math.cos(a),
      1.64,
      0.32,
      0.32,
      0.15,
      i % 3 ? 0xffb96a : 0xff5363
    )
    if (i % 6 === 0)
      for (let j = 3; j < 13; j++)
        bulbs.box(j * Math.sin(a), j * Math.cos(a), 1.57, 0.2, 0.2, 0.2, 0x6ac3ec)
  }
  const neon = bulbs.mesh(wheel, new T.MeshBasicMaterial({ vertexColors: true }), false, false)
  neon.name = 'neon'
  b.mesh(scene)
  return wheel
}
function coast(scene, obstacle, art, fronds, walkway) {
  const b = new Batch(),
    leaves = new Batch()
  b.flat(-240, 0, 0, 513, 672, 0xe2cbb2)
  b.flat(89, 0, -240, 148, 192, 0xe5d1b4)
  b.flat(170, 0, -240, 15, 192, 0xead6c9)
  const sand = new Batch()
  sand.flat(30, 0.005, 96, 32, 480, white, 6, 88)
  sand.mesh(scene, new T.MeshLambertMaterial({ map: art['lake-sand-color'] }), false)
  b.box(15, 0.009, 89, 11.4, 0.21, 491, 0x857e70)
  walkway.flat(15, 0.117, 89, 11.4, 491, 0xddd0c4, 3, 126)
  walkway.flat(16, 0.12, 88, 3.3, 492, 0xbd9279, 1, 132)
  for (let i = -47; i < 112; i++) {
    b.flat(15, 0.121, 3 * i, 11.36, 0.021, 0x574d44)
    b.flat(9.54, 0.123, 3 * i + 1.5, 0.41, 2.97, i % 5 === 0 ? 0x9d4836 : 0xa59b8e)
  }
  for (let i = -7; i <= 15; i++) {
    const z = i * 20
    palm(b, 11.63, z + 2, 7.5 + rand() * 3.7, obstacle, leaves)
    if (i % 2 === 0) streetLamp(b, 10.03, z - 6, -1)
    palm(b, 20.1, z - 7, 6.8 + rand() * 3, obstacle, leaves)
    bench(b, 18.8, z + 6)
    if (i === 0) continue
    for (const k of [-1, 1]) {
      const x = 31 + k * 5.4,
        Z = z + rand() * 6
      b.rod(V(x, 0.02, Z), V(x, 2.4, Z), 0.056, 0.056, white, 6)
      b.rod(V(x, 2, Z), V(x, 2.78, Z), 1.94, 0.08, pick([0xe84659, 0xffac28, 0x3199cb, 0x2cc69e]), 10, true)
      b.box(x + 1, 0.23, Z + 1.6, 1, 0.18, 2.3, white)
    }
  }
  for (let i = -5; i <= 14; i++) {
    const z = i * 22
    if (Math.abs(z) < 9) continue
    b.box(20.7, 0.42, z, 0.45, 0.72, 17, white)
    b.box(20.7, 0.83, z, 0.51, 0.1, 17, 0xffaf84)
  }
  b.mesh(scene)
  leaves.mesh(scene, fronds)
  const sea = new Batch()
  sea.flat(0, -0.48, 0, 2000, 2000, 0x356575, 58, 108)
  const seaMat = new T.MeshPhongMaterial({
    vertexColors: true,
    map: noiseTexture(767),
    normalMap: art['asphalt-normal'],
    normalScale: new T.Vector2(0.22, 0.48),
    shininess: 60,
    specular: 0x9bd4d6,
  })
  sea.mesh(scene, seaMat, false)
  const islands = new Batch()
  for (let i = 0; i < 65; i++) {
    const a = (i * TAU) / 65,
      x = -180 + Math.sin(a) * 661,
      z = Math.cos(a) * 624
    const rise = 15 + rand() * 25,
      width = 96 + rand() * 24,
      drift = rand() * 34
    const ridge = (j) => V(x + width * Math.cos((j * TAU) / 18), -1, z + width * Math.sin((j * TAU) / 18))
    for (let j = 0; j < 18; j++) {
      islands.face(ridge(j + 1), ridge(j), V(x + drift, rise, z), null, 0x7898ac)
    }
  }
  for (let i = 0; i < 14; i++) {
    const x = 80 + rand() * 200,
      z = -124 + rand() * 423
    islands.rod(V(x, -0.43, z), V(x, 1, z), 2, 3.3, white, 7, true)
    islands.rod(V(x, 1, z), V(x, 12, z), 0.125, 0.07, white, 6)
    islands.face(V(x, 1.8, z), V(x + 5.7, 1.8, z), V(x, 11.7, z), null, white)
  }
  const distant = islands.mesh(scene, paint, false)
  return { wheel: pier(scene, obstacle), seaMat, distant }
}
export function makeCity(scene, art, roadView) {
  const solids = [],
    windowMat = windowMaterial(false),
    glassMat = windowMaterial(true),
    signMat = signAtlas()
  const obstacle = (x, z, w, d, h) => solids.push({ x, z, w: w / 2, d: d / 2, h })
  lamps.length = 0
  const fronds = palmMaterial(),
    shops = shopWindows()
  const walkway = new Batch()
  const shore = coast(scene, obstacle, art, fronds, walkway)
  const signals = makeRoads(scene, art, roadView),
    harbor = waterfront(scene, art)
  makeRamps(scene)
  const sectors = []
  for (const { x, z } of blocks) {
    const g = group(scene),
      ctx = {
        obstacle,
        walkway,
        leaves: new Batch(),
        shop: new Batch(),
        solid: new Batch(),
        win: new Batch(),
        glass: new Batch(),
        signs: new Batch(),
      }
    drawBlock(ctx, x, z)
    ctx.solid.mesh(g)
    ctx.leaves.mesh(g, fronds)
    ctx.shop.mesh(g, shops, false)
    ctx.win.mesh(g, windowMat)
    ctx.glass.mesh(g, glassMat)
    ctx.signs.mesh(g, signMat, false, false)
    sectors.push({ g, x, z })
  }
  walkway.mesh(
    scene,
    new T.MeshLambertMaterial({ map: art['worn-concrete-color'], vertexColors: true }),
    false
  )
  const shopsOutside = sidewalks(scene, art, obstacle)
  const pools = new Batch(),
    bulbs = new Batch()
  for (const { x, z } of lamps) {
    pools.flat(x, 0.045, z, 14, 16, 0xffb663)
    pools.flat(x, 0.145, z, 12, 12, 0xffbc7b)
    bulbs.box(x, 7.3, z, 0.82, 0.05, 0.32, 0xfff4b4)
  }
  const bloom = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    map: texture(
      canvas(64, 64, (c) => {
        const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
        g.addColorStop(0, '#fff')
        g.addColorStop(0.5, '#ffffff61')
        g.addColorStop(1, '#ffffff00')
        c.fillStyle = g
        c.fillRect(0, 0, 64, 64)
      })
    ),
  })
  pools.mesh(scene, bloom, false, false)
  const bulbMat = new T.MeshBasicMaterial({ vertexColors: true })
  bulbs.mesh(scene, bulbMat, false, false)
  const lampFlares = new T.Points(
    new T.BufferGeometry().setFromPoints(lamps.map(({ x, z }) => V(x, 7.2, z))),
    new T.PointsMaterial({
      map: haloTexture(),
      size: 6.1,
      color: 0xffc276,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  )
  scene.add(lampFlares)
  return {
    solids,
    ground(p) {
      if (p.x > 20.7 && p.z > -144 && Math.abs(p.z) > 8.5) return 0.01
      return nearestRoad(p).d <= edge ? 0.023 : 0.12
    },
    update(time, p, day, fast = false) {
      shore.distant.visible = p.z > -318
      shopsOutside(p)
      signals(time)
      harbor(time)
      shops.emissive.setScalar(0.2 + (1 - day) * 1.7)
      bloom.opacity = 0.26 * (1 - day)
      signMat.color.setScalar(0.77 + (1 - day) * 0.88)
      bulbMat.color.setScalar(1 + (1 - day) * 8)
      lampFlares.material.opacity = (1 - day) * 0.88
      shore.wheel.rotation.z = time * 0.055
      shore.wheel.getObjectByName('neon').material.color.setScalar(1 + (1 - day) * 5)
      shore.seaMat.map.offset.set(time * 0.013, time * 0.024)
      for (const sec of sectors) sec.g.visible = dist(p, sec) < (fast ? 218 : 346)
      glassMat.emissive.setRGB(0.76, 0.83, 1).multiplyScalar(1 - day)
      windowMat.emissive.setRGB(1, 0.9, 0.83).multiplyScalar(1 - day)
    },
  }
}
