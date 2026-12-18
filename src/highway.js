import { T, V, group, Batch, canvas, texture, lit } from './render.js'
import { rng, clamp } from './streets.js'
import { ribbon, spur, bridge, tunnel, stopAt, surface, length, region } from './tour.js'
import { forest, hillside, verge } from './forest.js'
import { plant, foliage } from './grove.js'
import { defects, bumps, pools } from './contact.js'
import { wetAsphalt } from './surfaces.js'

// Average normals across the shared edges of the terrain grid. Keep hard
// surfaces, signage and vegetation out of the smoothing pass.
function smoothTerrain(batch) {
  const { p, n, c } = batch,
    shared = new Map(),
    vertices = []
  const normal = V(),
    stone = new T.Color(0x948779),
    paint = new T.Color()
  for (let i = 0; i < p.length; i += 3) {
    const key = p[i] + ',' + p[i + 1] + ',' + p[i + 2]
    let v = shared.get(key)
    if (!v) shared.set(key, (v = V()))
    v.add(normal.fromArray(n, i))
    vertices.push(v)
  }
  for (const v of shared.values()) v.normalize()
  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i]
    v.toArray(n, i * 3)
    paint
      .fromArray(c, i * 3)
      .lerp(stone, clamp((0.95 - Math.abs(v.y)) * 3.8, 0, 1))
      .toArray(c, i * 3)
  }
}
export function highway(scene, art, roadView) {
  const road = wetAsphalt(art, roadView, true)
  road.vertexColors = true
  road.color.set(0xffffff)
  const landscape = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, side: T.DoubleSide })
  const branches = foliage(),
    updateForest = forest(scene, art)
  let revision = 0
  landscape.onBeforeCompile = (shader) => {
    shader.uniforms.stone = { value: art['rock-scan'] }
    shader.vertexShader =
      'varying vec3 soil;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsoil=position;')
    shader.fragmentShader =
      `varying vec3 soil;
    uniform sampler2D stone;
    float hashSoil(vec2 p){return fract(sin(dot(p,vec2(41.3,19.73)))*4545.47);}
    float mottled(vec2 p){
      vec2 q=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
      return mix(mix(hashSoil(q),hashSoil(q+vec2(1,0)),f.x),mix(hashSoil(q+vec2(0,1)),hashSoil(q+1.),f.x),f.y);
    }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 uvSoil=soil.xz+soil.y*vec2(.64,.38);
      vec3 weights=abs(normalize(cross(dFdx(soil),dFdy(soil))));
      weights*=weights;
      vec3 rock=weights.x*texture2D(stone,soil.zy*.15).rgb+
                weights.y*texture2D(stone,soil.xz*.17).rgb+
                weights.z*texture2D(stone,soil.xy*.16).rgb;
      diffuseColor.rgb*=mix(vec3(1.),clamp(rock*5.1,.32,1.9),.78);
      diffuseColor.rgb*=.48+.47*mottled(uvSoil*.14)+.31*mottled(uvSoil*.83)+.22*mottled(uvSoil*6.);
    `
      )
  }
  const sea = new T.MeshPhongMaterial({ color: 0x338d99, normalMap: art['asphalt-normal'], shininess: 90 })
  const labels = new Map(),
    cache = new Map()
  function section(start) {
    const root = group(scene),
      rand = rng(start + 11),
      terrainBatch = new Batch(),
      ground = new Batch(),
      leaf = new Batch(),
      detail = new Batch(),
      pave = new Batch(),
      glow = new Batch(),
      water = new Batch()
    const trees = (root.userData.trees = [])
    function at(d, r, y = 0) {
      const p = ribbon(d, r)
      return V(p.x, p.y + y, p.z)
    }
    function strip(b, d, left, right, y, col, end = d + 5) {
      b.face(
        at(d, left, y),
        at(d, right, y),
        at(end, right, y),
        at(end, left, y),
        col,
        Math.abs(right - left) / 6,
        (end - d) / 6
      )
    }
    function box(b, d, r, y, w, h, l, color) {
      const p = ribbon(d, r)
      b.box(p.x, p.y + y, p.z, w, h, l, color, -p.h)
    }
    function sign(d, r, h, text) {
      if (!labels.has(text)) {
        const map = texture(
          canvas(768, 144, (c) => {
            c.fillStyle = '#103841'
            c.fillRect(0, 0, 768, 144)
            c.strokeStyle = '#d4e7dd'
            c.lineWidth = 6
            c.strokeRect(7, 7, 754, 130)
            c.font = '700 62px Cond'
            c.fillStyle = 'white'
            c.textAlign = 'center'
            c.fillText(text, 384, 94, 710)
          })
        )
        labels.set(text, new T.MeshBasicMaterial({ map }))
      }
      for (const side of [0, Math.PI]) {
        const mesh = new T.Mesh(new T.PlaneGeometry(8, 1.5), labels.get(text))
        mesh.position.copy(at(d, r, h))
        mesh.rotation.y = -ribbon(d).h + side
        root.add(mesh)
      }
    }
    for (let d = start; d < Math.min(start + 200, length); d += 5) {
      const span = bridge(d),
        bore = tunnel(d),
        snow = d >= 4250 && d < 6600,
        sand = d >= 6730 && d < 8160,
        coast = d >= 8160 && d < 9300,
        port = d >= 9740 && d < 10500,
        stop = stopAt(d)
      const branch = spur(d),
        nextBranch = spur(d + 5)
      if (branch && nextBranch) {
        const sideRoad = (b, l, r, y, color) =>
          b.face(
            at(d, branch + l, y),
            at(d, branch + r, y),
            at(d + 5, nextBranch + r, y),
            at(d + 5, nextBranch + l, y),
            color,
            1,
            1
          )
        sideRoad(pave, -4.5, 4.5, 0.009, 0xc59d72)
        for (const x of [-4.2, 4.2]) {
          sideRoad(detail, x, x + 0.12, 0.025, 0xf5e7c4)
          if (d % 15 === 0 && branch > 14) box(detail, d, branch + x, 0.42, 0.15, 0.84, 0.15, 0xf9de9e)
        }
      }
      if (d === 6690 || d === 7820) {
        box(detail, d, 11.5, 2.7, 0.24, 5.4, 0.24, 0x484d52)
        sign(d, 11.5, 4.8, 'CANYON TRAIL   /   GRAVEL')
      }
      const type = surface(d),
        loose = ['Dirt', 'Gravel'].includes(type)
      const turf = snow ? 0xe4edf1 : sand ? 0xcb8b5b : coast ? 0xe9d090 : port ? 0x868477 : 0x63804a
      const pavement = loose ? (type === 'Dirt' ? 0xb07d55 : 0x998e7b) : snow ? 0xb3b8bd : 0x979ba2
      strip(pave, d, -9, 9, 0, pavement)
      for (const [z, x] of pools)
        if (z === d) {
          const center = at(z, x, 0.016)
          const rim = Array.from({ length: 26 }, (_, j) => {
            const a = (j * 6.283) / 26,
              r = 0.94 + rand() * 0.14
            return at(z + 3.8 * r * Math.cos(a), x + 1.57 * r * Math.sin(a), 0.013)
          })
          for (let i = 0; i < 26; i++) pave.face(center, rim[(i + 1) % 26], rim[i], null, 0x293348)
        }
      if (stop) for (const s of [-1, 1]) strip(pave, d, s < 0 ? -16 : 9, s < 0 ? -9 : 16, 0, 0x999999)
      for (const [z, x, , size] of defects)
        if (d === z) {
          const center = at(z, x, 0.021)
          const edge = Array.from({ length: 17 }, (_, i) => {
            const a = (i * 6.283) / 17,
              r = size * (0.78 + rand() * 0.4)
            return at(z + r * Math.cos(a), x + r * Math.sin(a), 0.019)
          })
          for (let i = 0; i < 17; i++)
            ground.face(center, edge[i], edge[(i + 1) % 17], null, i % 3 ? 0x211e1c : 0x302e2c)
        }
      for (const z of bumps)
        if (z >= d && z < d + 5) {
          for (let k = -8; k < 8; k++)
            for (const side of [-1, 1]) {
              const a = z + 0.78 * side
              ground.face(
                at(a, k, 0.013),
                at(a, k + 1, 0.013),
                at(z, k + 1, 0.069),
                at(z, k, 0.069),
                k % 2 ? 0xcc9a31 : 0x272729
              )
            }
        }
      if (type !== 'Asphalt')
        for (let i = 0; i < 4; i++) {
          const x = rand() * 15 - 7.5
          strip(
            detail,
            d + rand() * 2,
            x,
            x + rand() * 0.8,
            0.012,
            loose ? 0x897465 : 0x383840,
            d + 2.1 + rand() * 2
          )
        }
      if (!loose)
        for (const s of [-1, 1]) {
          strip(detail, d, s * 0.14 - 0.055, s * 0.14 + 0.055, 0.025, 0xfdb946)
          strip(detail, d, s * 8 - 0.076, s * 8 + 0.076, 0.024, 0xefefe6)
          if (d % 10 === 0) strip(detail, d, s * 4 - 0.069, s * 4 + 0.069, 0.025, 0xf2eee1, d + 3.7)
        }
      if (span || coast || port) {
        water.flat(ribbon(d).x, -1, ribbon(d).z, 600, 15, 0xffffff, 34, 1)
      }
      for (const s of [-1, 1]) {
        const edge = stop ? 16 : 9
        if (!span) {
          const terrain = (u, x) => {
            const v = at(u, x * s),
              a = x < 19 ? 0 : x - 19
            v.y -= 0.06
            if (s === 1 && u >= 6710 && u <= 7800 && x <= 37) return v
            if (coast && s === 1) v.y -= a * 0.34
            else if (!port) {
              const fade = clamp((Math.min(u, length - u) - 85) / 180, 0, 1)
              v.y += hillside(art.kalaw, u, x, s) * fade
              if (x > 40) {
                // Keep the far slopes from folding into switchbacks.
                const side = u < 5400 ? 0 : u > 6200 ? Math.PI : ((u - 5400) * Math.PI) / 800
                const bend = at(u, 40 * s)
                v.x = bend.x + s * (x - 40) * Math.cos(side)
                v.z = bend.z + s * (x - 40) * Math.sin(side)
              }
              if (x < 22) v.y -= clamp((x - 9) * 0.45, 0, 1) * clamp((22 - x) * 0.2, 0, 1) * 0.32
              if (bore && x >= 18) v.y += 13
            }
            return v
          }
          const bands = [
            8.8, 9.3, 10, 11, 12, 14, 16, 18, 20, 22, 24, 27, 31, 35, 40, 46, 54, 63, 74, 88, 105, 126, 150,
            180, 217, 260,
          ]
          for (let j = 1; j < bands.length; j++) {
            const a = bands[j - 1],
              b = bands[j]
            const sub = b < 46 ? 2 : 1
            for (let n = 0; n < sub; n++) {
              const u = d + (5 * n) / sub,
                v = u + 5 / sub
              const pts = [terrain(u, a), terrain(u, b), terrain(v, b), terrain(v, a)]
              const color =
                b < 10
                  ? 0x998c76
                  : b > 84 && !snow && !sand && !coast && !port
                    ? b > 145
                      ? 0x455747
                      : 0x435e40
                    : turf
              if (s < 0) pts.reverse()
              terrainBatch.face(...pts, color)
            }
          }
          if (d >= 1070 && d < 1370 && s < 0 && d % 15 === 0 && !stop) {
            const x = -18,
              h = 3.4 + (rand() < 0.5 ? 3 : 0)
            box(detail, d, x, h / 2 - 0.6, 7, h + 1.2, 10, rand() < 0.5 ? 0xcbbd94 : 0xbda88c)
            for (const side of [-1, 1]) {
              const r = x + side * 4
              const roof = [
                at(d - 5.7, x, h + 1.65),
                at(d - 5.7, r, h - 0.1),
                at(d + 5.7, r, h - 0.1),
                at(d + 5.7, x, h + 1.65),
              ]
              if (side < 0) roof.reverse()
              ground.face(...roof, 0x984b31)
            }
            for (let j = 1; j < h; j += 3)
              for (const k of [-3, 0, 3]) {
                box(detail, d + k, -14.47, j + 0.3, 0.12, 1.54, 1.64, 0x634234)
                box(detail, d + k, -14.4, j + 0.3, 0.12, 1.28, 1.48, 0x344852)
                box(detail, d + k, -14.33, j + 0.3, 0.05, 1.28, 0.055, 0xffdda4)
              }
            box(detail, d, -14.4, 1, 0.21, 2, 1.18, 0x573622)
            box(detail, d, -13.7, 2.49, 2, 0.12, 8.5, 0x495453)
            for (const k of [-4, 4]) box(detail, d + k, -12.81, 1.2, 0.11, 2.55, 0.11, 0x76452b)
          }
          if (d > 900 && d < 2020 && s > 0 && !stop && d % 330 === 0) {
            const p = terrain(d, 39)
            for (let i = 0; i < 6; i++) {
              const a = p.clone().add(V(0, i * 2, 0))
              detail.rod(
                a,
                a.clone().add(V(0, 2, 0)),
                9 - i * 1.3,
                7.8 - i * 1.33,
                i % 2 ? 0xbd7922 : 0xf7cd56,
                12,
                true
              )
            }
            detail.rod(p.clone().add(V(0, 12, 0)), p.clone().add(V(0, 26, 0)), 2, 0.04, 0xffbf35, 12)
          }
          if (!bore && !stop && !port && d > 40 && d < length - 40 && !sand) {
            const village = s < 0 && d >= 1060 && d < 1380
            const scatter = rng(123 + Math.floor(d * 37) + s * 1701)
            for (let n = 0; n < 3 && !village; n++) {
              if ((coast && s > 0) || scatter() < (n === 0 ? 0.11 : 0.39)) continue
              const x = n === 0 ? 14 + scatter() * 7 : n === 1 ? 22 + scatter() * 18 : 43 + scatter() * 64
              const u = d + scatter() * 5
              if (coast && n === 0) {
                plant(detail, leaf, terrain(u, x), 7 + scatter() * 6, scatter, false, true)
                continue
              }
              const species = snow ? 'pine' : scatter() < 0.53 + 0.28 * Math.sin(d / 62) ? 'birch' : 'oak'
              const h = (species === 'oak' ? 7 : 5) + scatter() * (snow ? 11 : 7)
              trees.push({
                p: terrain(u, x),
                species,
                h,
                angle: scatter() * 6.283,
                tilt: scatter() * 0.15 - 0.075,
                shade: 0.68 + scatter() * 0.37,
                width: 0.78 + scatter() * 0.37,
                far: n === 2,
                snow,
              })
            }
            if (!snow && !coast) {
              verge(ground, (u, x) => terrain(d + u, x), scatter)
              for (let n = 0; n < 3; n++)
                plant(
                  detail,
                  leaf,
                  terrain(d + scatter() * 5, 10 + scatter() * 4),
                  0.45 + scatter() ** 2 * 1.27,
                  scatter,
                  false,
                  false,
                  true
                )
            }
          }
          if (port) {
            box(detail, d, s * 25, 2, 9, 4, 4.7, [0xb04f33, 0x3c617b, 0xd1ab65][(d / 5) % 3])
            if (d % 70 === 0) {
              box(detail, d, s * 32, 11, 2, 22, 2, 0xd97427)
              box(detail, d, s * 42, 22, 31, 1, 2, 0xe79b2d)
            }
          }
        }
        if (bore) {
          ground.face(at(d, s * 9), at(d, s * 9, 9), at(d + 5, s * 9, 9), at(d + 5, s * 9), 0x45474c)
          strip(ground, d, -9, 9, 9, 0x2c3236)
          strip(glow, d, s * 6 - 0.18, s * 6 + 0.18, 8.91, 0xffe5ac, d + 3)
          box(glow, d, s * 8.91, 1, 0.13, 0.2, 0.25, 0xffcc66)
        } else if (!stop && !(s === 1 && branch && branch < 15)) {
          const r = 8.9 * s
          const rail = [
            [0, 0.5],
            [-0.11, 0.57],
            [-0.03, 0.65],
            [-0.11, 0.73],
            [0, 0.8],
          ]
          for (let k = 1; k < rail.length; k++) {
            const a = rail[k - 1],
              b = rail[k]
            const point = (u, [x, y]) => at(u, r + s * x, y)
            const edge = [point(d, a), point(d, b), point(d + 5, b), point(d + 5, a)]
            if (s < 0) edge.reverse()
            detail.face(...edge, span ? 0xb04431 : k % 2 ? 0x8a949b : 0xc1cbcf)
          }
          box(detail, d, r, 0.37, 0.14, 0.74, 0.14, 0x666b71)
          if (d % 15 === 0) box(glow, d, r, 0.88, 0.17, 0.19, 0.16, 0xffbf45)
          if (span) {
            box(detail, d, r, -4, 0.83, 8, 0.82, 0x676d7b)
            if (d % 100 === 0) {
              box(detail, d, r, 13, 1.5, 36, 2.2, 0xb43422)
              box(detail, d, 0, 27, 19, 1.2, 1.5, 0xb43422)
              for (let n = -45; n <= 45; n += 9)
                if (n) detail.rod(at(d, r, 29), at(d + n, r, 1), 0.088, 0.088, 0xffedcd, 6)
            }
          }
          if (d % 35 === 0 && d > 25) {
            box(detail, d, r, 4, 0.14, 8, 0.15, 0x424953)
            box(detail, d, r * 0.84, 8, 3.2, 0.15, 0.16, 0x414956)
            box(glow, d, r * 0.72, 7.9, 1.07, 0.1, 0.36, 0xffecbc)
          }
        }
        if (stop && Math.abs(stop.d - d) < 2) {
          if (stop.service) {
            box(detail, d, s * 14.5, 2.6, 0.38, 5.2, 0.38, 0xeeeeee)
            box(detail, d, s * 13.9, 1, 0.86, 2, 1.4, 0x1d3949)
            box(glow, d, s * 13.9, 1.4, 0.92, 0.52, 0.93, 0x47fde4)
            box(detail, d, s * 13, 5.4, 7, 0.47, 23, 0x124453)
            box(glow, d, s * 13, 5.14, 7, 0.13, 23, 0x58ffdc)
            box(detail, d, s * 21, 2.3, 9, 4.6, 19, 0xe7c991)
            box(detail, d, s * 21, 4.7, 10, 0.57, 20, 0x934439)
            for (let k = -6; k <= 6; k += 3) box(detail, d + k, s * 16.42, 2, 0.21, 2.3, 2.5, 0x293945)
          } else {
            box(detail, d, s * 15, 0.53, 0.54, 0.53, 5, 0x734528)
            for (let k = -18; k <= 18; k += 4) box(detail, d + k, s * 12, 0.056, 6, 0.06, 0.114, 0xffffff)
          }
        }
      }
      if (d === 11490) {
        for (const r of [-8, 0, 8]) {
          box(detail, d, r, 3, 0.56, 6, 1.5, 0x435465)
          box(glow, d, r, 1, 0.61, 0.25, 1.6, 0xffad38)
        }
        box(detail, d, 0, 6.1, 21, 0.52, 8, 0x255064)
        for (const r of [-6, -2, 2, 6]) box(glow, d, r, 5.66, 1, 0.24, 7.6, 0x59ffc2)
        sign(d, 0, 7.25, 'WEST TOLL   /   EXPRESS')
      }
      if ((stop && stop.d === d) || d === 70 || d === 11540 || (d % 1000 === 0 && d > 0)) {
        for (const s of [-1, 1]) box(detail, d, s * 8.7, 3.5, 0.25, 7, 0.25, 0x525f63)
        box(detail, d, 0, 7, 17.6, 0.3, 0.25, 0x525f63)
        sign(d, 0, 6.5, stop?.name || region(d))
      }
    }
    const asphalt = pave.mesh(root, road, false)
    asphalt.layers.set(1)
    if (leaf.i.length) leaf.mesh(root, branches, false)

    smoothTerrain(terrainBatch)
    terrainBatch.mesh(root, landscape, false)
    ground.mesh(root, landscape, false)
    detail.mesh(root)
    glow.mesh(root, lit, false, false)
    water.mesh(root, sea, false, false)
    return root
  }
  return (trip, quality, player, time, rain) => {
    for (const mat of [branches]) {
      mat.userData.breeze.value.set(player.x, player.z, time, rain)
      mat.color.setScalar(1 - rain * 0.27)
    }
    const center = Math.floor((trip?.place?.d ?? (trip?.citySide ? length - 1 : 0)) / 200) * 200
    const range = quality < 0.75 ? 1 : 2
    for (const [d, o] of cache) {
      o.visible = !!trip && Math.abs(d - center) <= range * 200
      if (!trip || Math.abs(d - center) > 600) {
        scene.remove(o)
        o.traverse((m) => m.geometry?.dispose())
        cache.delete(d)
        revision++
      }
    }
    if (!trip) {
      updateForest(cache, player, quality, time, rain, revision)
      return
    }
    for (let i = -range; i <= range; i++) {
      const d = center + i * 200
      if (d >= 0 && d < length && !cache.has(d)) {
        cache.set(d, section(d))
        revision++
      }
    }
    updateForest(cache, player, quality, time, rain, revision + center + quality)
  }
}
