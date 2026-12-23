import { cabins } from './access.js'
import { roadEffects, weather, skidMarks } from './particles.js'
import { T, group, Batch, V, lit } from './render.js'
import { garageSites, drops, dist, offset } from './streets.js'
function zone(scene, r, color) {
  const group1 = group(scene)
  const ring = new T.Mesh(
    new T.RingGeometry(r - 0.22, r, 60),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide })
  )
  ring.rotation.x = -Math.PI / 2
  group1.add(ring)
  const glow = new T.Mesh(
    new T.CylinderGeometry(r, r, 0.95, 60, 1, true),
    new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(color) } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader:
        'varying float fade;void main(){fade=1.-uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform vec3 tint; varying float fade; void main(){gl_FragColor=vec4(tint,.58*fade*fade);\n#include <colorspace_fragment>\n}',
    })
  )
  glow.position.y = 0.47
  group1.add(glow)
  return { g: group1, ring, glow }
}
export function makeEffects(scene) {
  const markers = group(scene)
  const dest = zone(markers, 4.4, 0xffdf40)
  const garages = []
  for (const p of garageSites) {
    const marker = zone(markers, 3.7, 0x2aefd9)
    marker.g.position.set(p.x, 0.15, p.z)
    const icon = new Batch()
    icon.rod(V(0, 1.3, 0), V(0, 2.45, 0), 0.089, 0.089, 0x44ffdd, 6)
    icon.box(0, 2.38, 0, 0.53, 0.17, 0.14, 0x44ffdd)
    for (const d of [-1, 1]) icon.box(d * 0.226, 2.56, 0, 0.128, 0.37, 0.161, 0x44ffdd)
    garages.push({ p, icon: icon.mesh(marker.g, lit, false, false) })
  }
  const boxes = drops.map((p) => {
    const mesh = group(markers),
      b = new Batch()
    b.box(0, 0, 0, 1.02, 0.64, 0.48, 0x174a45)
    b.box(0, 0.38, 0, 0.35, 0.15, 0.14, 0x141b26)
    for (const s of [-1, 1]) b.box(0.32 * s, 0, 0, 0.12, 0.66, 0.52, 0x5bffaa)
    b.box(0, 0.02, 0, 1.04, 0.064, 0.503, 0x5bffaa)
    b.mesh(mesh, lit, false, false)
    mesh.position.set(p.x, 0.7, p.z)
    return mesh
  })
  const lights = new T.SpotLight(0xffefc6, 100, 40, 0.54, 0.51, 1.24)
  scene.add(lights, lights.target)
  const boost = new T.MeshBasicMaterial({ color: 0x5cd8ff })
  const trails = [-1, 1].map(() => {
    const m = new T.Mesh(new T.ConeGeometry(0.145, 1, 7), boost)
    scene.add(m)
    return m
  })
  const particles = roadEffects(scene),
    rain = weather(scene),
    tracks = skidMarks(scene)
  return (s, dt, showcase) => {
    const t = s.target,
      c = s.car
    markers.visible = !s.cinematic && !showcase
    for (const garage of garages) garage.icon.visible = dist(garage.p, s.player) > 6
    dest.g.visible = !!t && s.ledger?.phase !== 'ambush'
    if (t) {
      dest.g.position.set(t.x, 0.15, t.z)
      dest.g.rotation.y = s.time
      dest.ring.material.color.set(s.gps ? 0xb484ff : 0xffdf40)
      dest.glow.material.uniforms.tint.value.copy(dest.ring.material.color)
      dest.g.scale.y = 1.24 + Math.sin(s.time * 3) * 0.21
    }
    boxes.forEach((b, i) => {
      b.visible = !s.save.found.includes(i) && dist(s.player, drops[i]) < 107
      b.rotation.y = s.time * 1.51
      b.position.y = 0.84 + Math.sin(s.time * 3) * 0.14
    })
    const dark = s.trip?.cover ? 1 : 1 - s.day * (1 - 0.74 * s.rain)
    // Changing the light count recompiles every lit material at dusk or in rain.
    lights.intensity = 0
    if (c && dark > 0.1 && c.nose < 0.85) {
      const a = offset(c, c.h, 0, cabins[c.kind].length + 0.11),
        b = offset(c, c.h, 1.5 * c.turn, 17)
      lights.position.set(a.x, c.y + 0.97, a.z)
      lights.target.position.set(b.x, c.y + 17 * c.pitch, b.z)
      lights.intensity = 165 * dark * (1 - c.nose * 0.81)
    }
    trails.forEach((m, i) => {
      m.visible = !!c?.boosting
      if (!m.visible) return
      const q = offset(c, c.h, (i ? 1 : -1) * (c.kind === 0 ? 0.09 : 0.61), -cabins[c.kind].length - 0.36)
      m.position.set(q.x, (c.kind === 0 ? 0.31 : 0.35) + c.y, q.z)
      m.rotation.order = 'YXZ'
      m.rotation.set(Math.PI / 2, -c.h, 0)
      m.scale.y = 1.05 + Math.sin(s.time * 49) * 0.3
    })
    particles(s, dt)
    rain(s)
    tracks(c)
  }
}
