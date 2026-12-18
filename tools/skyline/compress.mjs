import * as T from 'three'
import fs from 'node:fs'
import { MeshoptSimplifier as simplify, MeshoptEncoder as encoder } from 'meshoptimizer'
await Promise.all([simplify.ready, encoder.ready])
export function batches(lod) {
  const result = {}
  function add(key, g, idx, style, door = false, ratio = 1) {
    const dest = (result[key] ??= { p: [], n: [], color: [], surface: [], panel: [], i: [] })
    const pos = g.attributes.position.array,
      norm = g.attributes.normal.array
    const [rgb, rough, metal, type] = style
    const color = new T.Color(rgb)
    let indices = Uint32Array.from(idx)
    // Drop UV seam duplicates before simplifying non-textured surfaces.
    const weld = new Map()
    if (ratio < 1)
      for (let j = 0; j < indices.length; j++) {
        const i = indices[j],
          k = i * 3
        const token =
          Math.round(pos[k] * 50000) +
          ' ' +
          Math.round(pos[k + 1] * 50000) +
          ' ' +
          Math.round(pos[k + 2] * 50000)
        if (!weld.has(token)) weld.set(token, i)
        indices[j] = weld.get(token)
      }
    const [map, n] = simplify.compactMesh(indices)
    const src = new Uint32Array(n),
      xyz = new Float32Array(n * 3)
    for (let i = 0; i < map.length; i++)
      if (map[i] < n) {
        src[map[i]] = i
        for (let j = 0; j < 3; j++) xyz[3 * map[i] + j] = pos[3 * i + j]
      }
    if (ratio < 1 && indices.length > 48) {
      const goal = Math.max(12, Math.round((indices.length * ratio) / 3) * 3)
      ;[indices] = simplify.simplify(indices, xyz, 3, goal, [0.015, 0.04, 0.092][lod], ['Prune'])
    }
    const ids = new Map()
    for (const v of indices) {
      if (!ids.has(v)) {
        const i = src[v] * 3
        const x = pos[i],
          y = pos[i + 1],
          z = pos[i + 2]
        ids.set(v, dest.p.length / 3)
        dest.p.push(x, y, z)
        dest.n.push(norm[i], norm[i + 1], norm[i + 2])
        const shade = type === 22 ? 0.61 + 0.35 * Math.cos(y * 720) ** 2 : 1
        dest.color.push(color.r * shade, color.g * shade, color.b * shade)
        dest.surface.push(rough, metal, type)
        dest.panel.push(door ? (x < 0 ? 2 : 6) : 0)
      }
      dest.i.push(ids.get(v))
    }
  }
  return { add, result }
}
// Meshopt-compressed GLB. Extra vertex fields match Bayline's damage and paint pipeline.
export function write(prefix, copyright, lod, parts) {
  const ext = 'EXT_meshopt_compression'
  const j = {
    asset: {
      version: '2.0',
      copyright,
    },
    extensionsUsed: [ext],
    extensionsRequired: [ext],
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    buffers: [],
    bufferViews: [],
    accessors: [],
  }
  const chunks = []
  let offset = 0,
    raw = 0
  const push = (b) => {
    chunks.push(b)
    offset += b.length
    if (offset % 4) {
      chunks.push(Buffer.alloc(4 - (offset % 4)))
      offset += 4 - (offset % 4)
    }
  }
  function stream(arr, size, type, components, mode = 'ATTRIBUTES', bounds = {}) {
    const count = arr.length / components
    const packed = encoder.encodeGltfBuffer(new Uint8Array(arr.buffer), count, size, mode)
    const view = {
      buffer: 1,
      byteOffset: raw,
      byteLength: arr.byteLength,
      extensions: {
        [ext]: { buffer: 0, byteOffset: offset, byteLength: packed.length, byteStride: size, mode, count },
      },
    }
    raw += arr.byteLength
    push(Buffer.from(packed))
    return (
      j.accessors.push({
        componentType: type,
        bufferView: j.bufferViews.push(view) - 1,
        count,
        type: ['', 'SCALAR', 'VEC2', 'VEC3', 'VEC4'][components],
        ...bounds,
      }) - 1
    )
  }
  for (const [name, o] of Object.entries(parts)) {
    if (!o.i.length) continue
    const ix = new Uint32Array(o.i),
      [map, n] = encoder.reorderMesh(ix, true, true)
    function pack(a, stride, q) {
      const f = new Float32Array(n * stride)
      for (let k = 0; k < map.length; k++)
        if (map[k] < n)
          for (let l = 0; l < stride; l++) f[map[k] * stride + l] = Math.round(a[k * stride + l] * q) / q
      return f
    }
    const p = pack(o.p, 3, 16384),
      b = new T.Box3().setFromArray(p)
    const attributes = {
      POSITION: stream(p, 12, 5126, 3, 'ATTRIBUTES', { min: b.min.toArray(), max: b.max.toArray() }),
      NORMAL: stream(pack(o.n, 3, 512), 12, 5126, 3),
      COLOR_0: stream(pack(o.color, 3, 4096), 12, 5126, 3),
      _SURFACE: stream(pack(o.surface, 3, 1024), 12, 5126, 3),
      _PANEL: stream(pack(o.panel, 1, 1), 4, 5126, 1),
    }
    const indices = stream(ix, 4, 5125, 1, 'TRIANGLES')
    const mesh = j.meshes.push({ name, primitives: [{ attributes, indices }] }) - 1
    j.scenes[0].nodes.push(j.nodes.push({ mesh, name }) - 1)
    console.log(lod, name, n, ix.length / 3)
  }
  j.buffers = [{ byteLength: offset }, { byteLength: raw, extensions: { [ext]: { fallback: true } } }]
  const text = Buffer.from(JSON.stringify(j)),
    js = Buffer.alloc((text.length + 3) & ~3, 32)
  text.copy(js)
  const u = (n) => {
    const b = Buffer.alloc(4)
    b.writeUInt32LE(n)
    return b
  }
  fs.writeFileSync(
    'assets/' + prefix + '-lod' + lod + '.glb',
    Buffer.concat([
      Buffer.from('glTF'),
      u(2),
      u(28 + js.length + offset),
      u(js.length),
      Buffer.from('JSON'),
      js,
      u(offset),
      Buffer.from('BIN\0'),
      ...chunks,
    ])
  )
}
