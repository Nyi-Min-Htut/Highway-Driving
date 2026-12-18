import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import fs from 'node:fs'
globalThis.self = globalThis
export async function inspect(name, log = false) {
  const b = fs.readFileSync('test-results/' + name + '.glb')
  if (b.length < b.readUInt32LE(8))
    throw new Error(name + ' incomplete ' + b.length + '/' + b.readUInt32LE(8))
  const end = 20 + b.readUInt32LE(12)
  const j = JSON.parse(b.subarray(20, end))
  for (const im of j.images || []) {
    const v = j.bufferViews[im.bufferView]
    const off = end + 8 + (v.byteOffset || 0)
    if (log) console.log(im.mimeType, b.readUInt32BE(off + 16), b.readUInt32BE(off + 20))
  }
  for (const mat of j.materials)
    for (const o of [mat, mat.pbrMetallicRoughness || {}])
      for (const k in o) if (k.endsWith('Texture')) delete o[k]
  const json = Buffer.from(JSON.stringify(j))
  b.fill(32, 20, end)
  json.copy(b, 20)
  const { scene } = await new GLTFLoader().parseAsync(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
    ''
  )
  scene.updateMatrixWorld(true)
  let nodes = []
  const ext = (m) => {
    const box = new T.Box3().setFromObject(m, true)
    return [...box.min.toArray(), ...box.max.toArray()].map((n) => +n.toFixed(4)).join(' ')
  }
  if (log) console.log(name, ext(scene))
  scene.traverse((m) => {
    if (!m.isMesh) return
    if (log)
      console.log(
        nodes.length,
        m.parent.name,
        m.material.name,
        m.material.color.getHexString(),
        m.geometry.index.count / 3,
        ext(m)
      )
    nodes.push(m)
  })
  return nodes
}
