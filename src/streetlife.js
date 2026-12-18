import { Batch, group, T, V, blob } from './render.js'
import { dist, offset, TAU } from './streets.js'
import { club } from './ledger.js'
import { haloTexture } from './particles.js'

export function makeEncounter(scene, art, hero, guards) {
  const broker = group(scene, club.x, 0.122, club.z)
  const suit = art['man-in-business-suit'].scene
  const box = new T.Box3().setFromObject(suit)
  suit.scale.setScalar(0.96)
  suit.position.y = -0.96 * box.min.y
  suit.traverse((m) => {
    if (m.isMesh) m.castShadow = true
  })
  broker.add(suit)
  blob(broker, 1, 1).position.y = 0.004
  const bag = group(scene, 14.4, 0.345, 108)
  const leather = new Batch()
  leather.box(0, 0, 0, 0.54, 0.406, 0.146, 0x301f1a)
  for (const sign of [-1, 1]) {
    leather.box(0.168 * sign, 0, 0, 0.038, 0.415, 0.155, 0x784126)
    leather.box(0.168 * sign, 0.107, 0.078, 0.049, 0.054, 0.008, 0xffbd58)
    leather.box(0.068 * sign, 0.229, 0, 0.02, 0.075, 0.022, 0xaf8545)
  }
  leather.box(0, 0.266, 0, 0.155, 0.023, 0.024, 0x3c2c23)
  leather.mesh(bag)
  const lines = Array.from({ length: 8 }, () => {
    const points = new T.BufferGeometry().setFromPoints([V(), V()])
    const line = new T.Line(
      points,
      new T.LineBasicMaterial({ color: new T.Color(5, 2.7, 0.77), transparent: true, depthWrite: false })
    )
    line.frustumCulled = false
    scene.add(line)
    const spark = new T.Sprite(
      new T.SpriteMaterial({
        map: haloTexture(),
        color: new T.Color(6, 3.2, 0.8),
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    )
    scene.add(spark)
    return { line, spark }
  })
  const lamp = new T.PointLight(0xffac57, 0, 4)
  scene.add(lamp)
  const muzzle = V()
  return (s, dt) => {
    bag.visible = s.ledger?.phase === 'case'
    broker.visible = dist(s.player, club) < 68
    broker.rotation.y = Math.PI / 2 + 0.24 * Math.sin(s.time * 0.8)
    suit.rotation.z = 0.014 * Math.sin(s.time * 1.31)
    for (const [i, g] of guards.entries()) {
      const a = s.rivals[i]
      g.root.visible = !!a && dist(s.player, a) < 78
      if (g.root.visible) g.move(a, s.time, dt, 0.123)
    }
    lamp.intensity = 0
    for (const [i, { line, spark }] of lines.entries()) {
      const shot = s.bullets[i]
      const age = s.time - shot?.time
      const actor = shot?.from === s.hero ? hero : guards[s.rivals.indexOf(shot?.from)]
      line.visible = spark.visible = age < 0.096 && !!actor?.root.visible
      if (!line.visible) continue
      actor.pistol.muzzle.getWorldPosition(muzzle)
      const p = line.geometry.attributes.position
      p.setXYZ(0, muzzle.x, muzzle.y, muzzle.z)
      p.setXYZ(1, shot.x, shot.y, shot.z)
      p.needsUpdate = true
      line.material.opacity = 0.7 * (1 - age / 0.096)
      spark.position.set(shot.x, shot.y, shot.z)
      spark.scale.setScalar(0.25 + age * 2)
      if (shot.from === s.hero) {
        lamp.position.copy(muzzle)
        lamp.intensity = 8 * (1 - age / 0.096)
      }
    }
  }
}

export function waterfront(scene, art) {
  const heli = art['light-helicopter-lod2'].scene
  const main = heli.getObjectByName('main_rotor'),
    tail = heli.getObjectByName('tail_rotor')
  const beacon = new T.Sprite(
    new T.SpriteMaterial({
      map: haloTexture(),
      color: new T.Color(12, 0.08, 0.01),
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  )
  beacon.scale.setScalar(2.3)
  beacon.position.set(0, 2.3, -3.9)
  heli.add(beacon)
  scene.add(heli)
  const boats = [1, -1, 1].map((sign, i) => {
    const boat = group(scene)
    const model = art['speedboat-lod2'].scene.clone()
    boat.add(model)
    const wake = new Batch()
    for (const side of [-1, 1]) {
      wake.face(V(side * 0.8, 0, -2.8), V(side * 4.8, 0, -20), V(side * 3.7, 0, -17), V(0, 0, -2), 0xdfedfe)
    }
    const wash = wake.mesh(
      boat,
      new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.43, side: T.DoubleSide }),
      false,
      false
    )
    return { boat, model, sign, i, wash }
  })
  return (t) => {
    const orbit = t * 0.093 - 1.16
    heli.position.set(-63 + Math.cos(orbit) * 137, 40 + Math.sin(t * 0.27) * 5, Math.sin(orbit) * 160 + 78)
    heli.rotation.set(0.055, Math.atan2(-137 * Math.sin(orbit), 160 * Math.cos(orbit)), 0.118, 'YXZ')
    if (main) main.rotation.y = t * 26
    if (tail) tail.rotation.x = t * 33
    beacon.visible = t % 0.94 < 0.16
    for (const { boat, model, sign, i, wash } of boats) {
      const phase = t * (9 + i * 2) + 40 + i * 150
      boat.position.set(113 + i * 36 + Math.sin(t * 0.17) * 8, -0.426, sign * ((phase % 548) - 149))
      boat.rotation.y = (sign === 1 ? 0 : Math.PI) + 0.08 * Math.cos(t * 0.17) * sign
      model.position.y = -0.24 + 0.083 * Math.sin(3 * t + i)
      model.rotation.x = -0.03 + 0.023 * Math.sin(2.61 * t + i)
      wash.scale.x = 1 + 0.1 * Math.sin(4.3 * t + i)
    }
  }
}

// Street furniture faces the curb. Keep the walking strip free between
// the shop fronts and the stalls. Cull each group by block.
export function sidewalks(scene, art, obstacle) {
  const props = []
  const add = (name, x, z, face = -1) => {
    const obj = art[name + '-lod' + (name === 'fire-hydrant' ? 2 : 1)].scene.clone()
    obj.rotation.y = (face * Math.PI) / 2
    const bounds = new T.Box3().setFromObject(obj)
    const dims = bounds.getSize(V())
    const at = bounds.getCenter(V())
    obj.position.set(x - at.x, 0.124 - bounds.min.y, z - at.z)
    obj.traverse((m) => {
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
      }
    })
    scene.add(obj)
    obstacle(x, z, dims.x * 0.93, dims.z * 0.93, dims.y)
    props.push({ obj, x, z })
  }
  for (const z of [-120, -40, 40, 120, 200, 280]) {
    add('bus-stop', 10.12, z, 1)
    add('street-recycling-bin', 10.23, z - 4.4)
    add('fire-hydrant', -10.04, z - 5, 1)
    add('fire-hydrant', 10.04, z + 16)
    add('plaza-bistro-set', -14.1, z + 3, 1)
    add('plaza-bistro-set', -14.1, z + 6, 1)
    add(z % 160 === 120 ? 'street-food-stall-cart' : 'newsstand-kiosk', 18.52, z - 4)
    add('street-recycling-bin', 18.4, z - 1.6)
  }
  for (const x of [-80, -160, -240, -320, -400]) {
    for (const z of [-200, -40, 120, 280]) {
      add('fire-hydrant', x - 10.25, z + 10, 1)
      add('bus-stop', x + 10.17, z - 13, 1)
      add('street-recycling-bin', x + 10.4, z - 15)
    }
  }
  return (p) => {
    for (const prop of props) prop.obj.visible = dist(p, prop) < 67
  }
}
