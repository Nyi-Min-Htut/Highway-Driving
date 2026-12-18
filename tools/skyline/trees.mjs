// Bake static transforms, downsample bark maps and share UVs across tree LODs.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptSimplifier as reduce } from 'meshoptimizer'
import fs from 'node:fs'
import { createRequire } from 'node:module'
const { PNG, jpegjs } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
await reduce.ready
const tile = PNG.sync.read(fs.readFileSync('test-results/kalaw.png'))
const alt = new Uint16Array(tile.width * tile.height)
for (let i = 0; i < alt.length; i++) alt[i] = tile.data[i * 4] * 256 + tile.data[i * 4 + 1] - 32768
fs.writeFileSync('assets/kalaw.height', Buffer.from(alt.buffer))
for (const model of ['oak', 'pine', 'birch']) {
  const b = fs.readFileSync('test-results/' + model + '.glb')
  const end = 20 + b.readUInt32LE(12)
  const src = JSON.parse(b.subarray(20, end))
  const parsed = { ...src, materials: [{}, {}] }
  const meta = Buffer.from(JSON.stringify(parsed))
  b.fill(32, 20, end)
  meta.copy(b, 20)
  const { scene } = await new GLTFLoader().parseAsync(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
    ''
  )
  scene.updateMatrixWorld(true)
  const j = {
    asset: src.asset,
    buffers: [],
    bufferViews: [],
    accessors: [],
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    images: [],
    textures: [],
  }
  let bytes = 0
  const chunks = []
  const view = (buf) => {
    const n = j.bufferViews.push({ buffer: 0, byteOffset: bytes, byteLength: buf.length }) - 1
    chunks.push(buf)
    bytes += buf.length
    if (bytes % 4) {
      const f = 4 - (bytes % 4)
      chunks.push(Buffer.alloc(f))
      bytes += f
    }
    return n
  }
  function data(a, size, extra = {}) {
    const i = view(Buffer.from(a.buffer, a.byteOffset, a.byteLength))
    return (
      j.accessors.push({
        bufferView: i,
        componentType: a instanceof Uint16Array ? 5123 : 5126,
        count: a.length / size,
        type: ['', 'SCALAR', 'VEC2', 'VEC3'][size],
        ...extra,
      }) - 1
    )
  }
  function image(n, width) {
    const v = src.bufferViews[src.images[n].bufferView],
      start = end + 8 + v.byteOffset
    let buf = b.subarray(start, start + v.byteLength)
    if (width) {
      const source = PNG.sync.read(buf),
        scale = source.width / width,
        h = source.height / scale
      const data = Buffer.alloc(width * h * 4)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < width; x++)
          for (let k = 0; k < 3; k++) {
            let a = 0
            for (let i = 0; i < scale; i++)
              for (let j = 0; j < scale; j++)
                a += source.data[4 * ((y * scale + i) * source.width + x * scale + j) + k]
            data[4 * (y * width + x) + k] = a / scale ** 2
          }
      buf = jpegjs.encode({ width, height: h, data }, 87).data
    }
    const source =
      j.images.push({ bufferView: view(buf), mimeType: width ? 'image/jpeg' : 'image/png' }) - 1
    return { index: j.textures.push({ source }) - 1 }
  }
  const meshes = []
  scene.traverse((o) => {
    if (o.isMesh) meshes.push(o)
  })
  for (const [id, m] of meshes.entries()) {
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld)
    g.computeBoundingBox()
    const attributes = {
      POSITION: data(g.attributes.position.array, 3, {
        min: g.boundingBox.min.toArray(),
        max: g.boundingBox.max.toArray(),
      }),
      NORMAL: data(g.attributes.normal.array, 3),
      TEXCOORD_0: data(g.attributes.uv.array, 2),
    }
    const mat = {
      pbrMetallicRoughness: {
        baseColorTexture: image(id * 3, id ? 0 : 512),
        metallicFactor: 0,
        roughnessFactor: 0.91,
      },
    }
    if (!id) mat.normalTexture = image(2, 512)
    else Object.assign(mat, { doubleSided: true, alphaMode: 'MASK', alphaCutoff: 0.29 })
    j.materials.push(mat)
    for (const level of [0, 1, 2]) {
      let ix = Uint32Array.from(g.index.array)
      if (level) {
        const goal =
          Math.round((ix.length * (id ? (level === 1 ? 0.64 : 0.29) : level === 1 ? 0.19 : 0.048)) / 3) * 3
        ;[ix] = reduce.simplify(ix, g.attributes.position.array, 3, goal, level === 1 ? 0.058 : 0.17, [
          'Prune',
        ])
      }
      console.log(model, id, level, ix.length / 3)
      const indices = data(Uint16Array.from(ix), 1)
      const mesh = j.meshes.push({ primitives: [{ attributes, indices, material: id }] }) - 1
      j.scenes[0].nodes.push(j.nodes.push({ name: (id ? 'crown' : 'wood') + level, mesh }) - 1)
    }
  }
  j.buffers.push({ byteLength: bytes })
  const text = Buffer.from(JSON.stringify(j)),
    js = Buffer.alloc((text.length + 3) & ~3, 32)
  text.copy(js)
  const u = (n) => {
    const b = Buffer.alloc(4)
    b.writeUInt32LE(n)
    return b
  }
  fs.writeFileSync(
    'assets/' + model + '.glb',
    Buffer.concat([
      Buffer.from('glTF'),
      u(2),
      u(28 + js.length + bytes),
      u(js.length),
      Buffer.from('JSON'),
      js,
      u(bytes),
      Buffer.from('BIN\0'),
      ...chunks,
    ])
  )
}
