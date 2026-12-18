import { T, V } from './render.js'
import { clamp } from './streets.js'

// Same world-space placements at all LODs. Only the instance buffers change
// as the player moves. No mesh allocations at a distance threshold.
export function forest(scene, art) {
  const root = new T.Group()
  scene.add(root)
  const wind = { value: new T.Vector4() }
  const stands = {}
  for (const name of ['oak', 'pine', 'birch']) {
    const tree = art[name].scene
    const height = new T.Box3().setFromObject(tree, true).max.y
    const leaves = tree.getObjectByName('crown0').material
    leaves.alphaTest = 0.31
    leaves.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind
      shader.vertexShader =
        'uniform vec4 wind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       vec2 origin=instanceMatrix[3].xz;
       float bend=sin(origin.x*.52+origin.y*.8+wind.z*1.85+position.z);
       transformed.xz+=vec2(.008,.003)*bend*position.y*(1.+wind.w);
     `
        )
    }
    stands[name] = [0, 1, 2].map((lod) => {
      const limit = [72, 220, 850][lod]
      const meshes = ['wood', 'crown'].map((part) => {
        const m = tree.getObjectByName(part + lod)
        const mesh = new T.InstancedMesh(m.geometry, m.material, limit)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.count = 0
        mesh.receiveShadow = lod < 2
        mesh.name = name + '-' + part + '-' + lod
        root.add(mesh)
        return mesh
      })
      return { meshes, height, limit }
    })
  }
  const pos = new T.Object3D(),
    tint = new T.Color()
  let x = Infinity,
    z = Infinity,
    version
  return (sections, player, quality, time, rain, revision) => {
    wind.value.set(player.x, player.z, time, rain)
    root.visible = sections.size > 0
    if (!root.visible) return
    if (version === revision && Math.hypot(player.x - x, player.z - z) < 5) return
    version = revision
    x = player.x
    z = player.z
    for (const m of root.children) m.count = 0
    const low = quality < 0.75
    for (const chunk of sections.values())
      if (chunk.visible)
        for (const t of chunk.userData.trees) {
          const d = Math.hypot(t.p.x - x, t.p.z - z)
          if (d > (low ? 155 : 318)) continue
          const lod = d < (low ? 14 : 38) ? 0 : d < (low ? 47 : 95) ? 1 : 2
          if (lod === 2 && t.far && t.shade < 0.83) continue
          const { height, meshes, limit } = stands[t.species][lod]
          if (meshes[0].count === limit) continue
          pos.position.copy(t.p)
          pos.position.y -= t.h * (t.far ? 0.17 : 0.086)
          pos.rotation.set(t.tilt, t.angle, t.tilt * 0.47)
          pos.scale.set(t.width, 1, t.width).multiplyScalar(t.h / height)
          pos.updateMatrix()
          for (const mesh of meshes) {
            const i = mesh.count++
            mesh.setMatrixAt(i, pos.matrix)
            tint.setScalar(t.shade)
            if (mesh === meshes[1] && t.snow) tint.setRGB(1.42, 1.44, 1.65)
            mesh.setColorAt(i, tint)
          }
        }
    for (const mesh of root.children) {
      mesh.visible = !!mesh.count
      if (!mesh.visible) continue
      mesh.castShadow = !low && mesh.name.endsWith('-0')
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
}

// Bilinear Terrarium elevation sample, reflected at tile boundaries.
export function ridge(heights, u, x, side) {
  const repeat = (t) => 255 - Math.abs(255 - (((t % 510) + 510) % 510))
  const a = repeat(45 + x * 0.41 + u * 0.009 + side * 18),
    b = repeat(u * 0.158 + side * 85 + x * 0.04)
  const i = Math.min(254, Math.floor(a)),
    j = Math.min(254, Math.floor(b))
  const at = (k) => heights[k * 256 + i] * (1 - a + i) + heights[k * 256 + i + 1] * (a - i)
  return at(j) * (1 - b + j) + at(j + 1) * (b - j)
}
export function hillside(heights, u, x, s) {
  if (x <= 12) return 0
  const span = x - 12
  const cliff = clamp((Math.sin(u / 89 + s * 0.6) + 0.7 * Math.sin(u / 57) - 0.13) * 1.4, 0, 1)
  const rock = cliff * clamp((x - 14) / 11, 0, 1)
  const seam = Math.abs(Math.sin(u * 0.145 + x * 0.415 + 0.77 * Math.sin(u * 0.031)))
  const relief = ridge(heights, u, x, s) - ridge(heights, u, 12, s)
  const grade =
    (s > 0 ? 0.245 : 0.09) + 0.135 * Math.sin(u * 0.016) + 0.061 * Math.cos(u * 0.065 + x * 0.11)
  return (
    span * grade +
    relief * 0.24 * clamp(span * 0.2, 0, 1) +
    rock * (7 + 1.2 * seam + 1.1 * Math.sin(u * 0.32 + x * 0.67)) +
    clamp(span * 0.18, 0, 1) *
      (0.53 * Math.sin(u * 0.063 - x * 0.49) + 0.18 * Math.sin(u * 0.76 + x * 0.92)) +
    Math.max(0, x - 69) * (0.18 + 0.095 * Math.sin(u * 0.018 + s) + 0.061 * Math.sin(u * 0.071 + x * 0.113))
  )
}
export function verge(batch, place, random) {
  for (let k = 0; k < 16; k++) {
    const a = place(random() * 5, 9.34 + random() ** 1.7 * 4.8)
    const length = 0.11 + random() ** 2 * 0.46
    const shade = [0x989441, 0x648332, 0xa9a452, 0x526729][Math.floor(random() * 4)]
    for (let i = 0; i < 7; i++) {
      const theta = i * 2.4 + random(),
        r = length * (0.35 + 0.53 * random())
      const blade = V(Math.cos(theta), 0, Math.sin(theta))
      const start = a.clone().addScaledVector(blade, r * 0.16)
      const edge = start.clone().add(V(-blade.z * 0.035, 0, blade.x * 0.035))
      const tip = start
        .clone()
        .addScaledVector(blade, r)
        .add(V(0, length * (1.2 - 0.065 * i), 0))
      batch.face(start, tip, edge, null, shade)
    }
    if (k % 2 === 0) {
      const p = place(random() * 5, 7.94 + random() * 0.91)
      p.y += 0.083
      const leaf = V(random() * 0.1, 0.004, random() * 0.14)
      const mid = p.clone().addScaledVector(leaf, 0.53),
        tip = p.clone().add(leaf)
      const w = V(leaf.z * 0.27, 0.009, -leaf.x * 0.27)
      batch.face(p, mid.clone().sub(w), tip, mid.clone().add(w), k % 4 ? 0xad7935 : 0x937628)
    }
  }
}
