import { actPose } from './poses.js'
import { wardrobe } from './jacket.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { T, V, group, blob, Batch } from './render.js'
import { clamp, approach } from './streets.js'
import { haloTexture } from './particles.js'

// Bind the two relaxed A-poses once. Coordinates below are in metres on a
// 1.83 m mannequin. Smooth weight transitions keep the elbows and knees soft.
const cache = new WeakMap()
const blend = T.MathUtils.smoothstep
const sides = [1, -1] // +X is the actor's left in the model's native +Z pose
function bind(source, small) {
  if (cache.has(source)) return cache.get(source)
  const original = source.scene.getObjectByProperty('isMesh', true)
  const geo = original.geometry.clone()
  geo.computeBoundingBox()
  const box = geo.boundingBox
  const size = 1.83 / (box.max.y - box.min.y)
  geo.translate(0, -box.min.y, 0).scale(size, size, size)
  const base = new T.Group()
  const bones = [],
    ids = {}
  function joint(name, parent, x, y, z) {
    const b = new T.Bone()
    b.name = name
    b.position.set(x, y, z)
    const root = parent ? bones[ids[parent]] : base
    if (parent) b.position.sub(root.userData.anchor)
    b.userData.anchor = V(x, y, z)
    root.add(b)
    ids[name] = bones.length
    bones.push(b)
  }
  joint('pelvis', null, 0, 0.925, -0.041)
  joint('waist', 'pelvis', 0, 1.075, -0.046)
  joint('spine', 'waist', 0, 1.281, -0.047)
  joint('neck', 'spine', 0, 1.515, -0.049)
  joint('head', 'neck', 0, 1.602, -0.016)
  for (const side of sides) {
    joint('arm' + side, 'spine', side * (small ? 0.163 : 0.19), 1.446, -0.063)
    joint('elbow' + side, 'arm' + side, side * (small ? 0.239 : 0.279), 1.164, -0.079)
    joint('wrist' + side, 'elbow' + side, side * (small ? 0.315 : 0.338), 0.912, 0.002)
    joint('fingers' + side, 'wrist' + side, side * (small ? 0.335 : 0.339), 0.835, 0.011)
    joint('thigh' + side, 'pelvis', side * 0.096, 0.913, -0.041)
    joint('knee' + side, 'thigh' + side, side * (small ? 0.133 : 0.147), 0.505, -0.018)
    joint('ankle' + side, 'knee' + side, side * (small ? 0.141 : 0.171), 0.102, -0.05)
  }
  const { position } = geo.attributes
  const indices = [],
    weights = [],
    colors = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      w = Math.abs(x),
      side = x > 0 ? 1 : -1
    const influence = []
    const split = (a, b, t, weight = 1) => {
      if (t < 1) influence.push([ids[a], (1 - t) * weight])
      if (t > 0) influence.push([ids[b], t * weight])
    }
    const line = small ? 0.185 - 0.29 * (y - 1.17) : 0.201 - 0.219 * (y - 1.186)
    const softness = 0.009 + 0.089 * blend(y, small ? 1.19 : 1.225, 1.48)
    const sleeve =
      blend(w, line - softness, line + softness) * blend(y, 0.687, 0.742) * (1 - blend(y, 1.47, 1.556))
    if (sleeve > 0) {
      if (y > 1.03) split('elbow' + side, 'arm' + side, blend(y, 1.07, 1.255), sleeve)
      else if (y > 0.87) split('wrist' + side, 'elbow' + side, blend(y, 0.87, 0.965), sleeve)
      else split('fingers' + side, 'wrist' + side, blend(y, 0.79, 0.867), sleeve)
    }
    if (sleeve < 1) {
      const core = 1 - sleeve
      if (y < 0.2) split('ankle' + side, 'knee' + side, blend(y, 0.057, 0.171))
      else if (y < 0.67) split('knee' + side, 'thigh' + side, blend(y, 0.39, 0.606))
      else if (y < 1.007) split('thigh' + side, 'pelvis', blend(y, 0.756, 0.997), core)
      else if (y < 1.184) split('pelvis', 'waist', blend(y, 1.01, 1.18), core)
      else if (y < 1.46) split('waist', 'spine', blend(y, 1.184, 1.38), core)
      else if (y < 1.56) split('spine', 'neck', blend(y, 1.46, 1.56), core)
      else split('neck', 'head', blend(y, 1.56, 1.647), core)
    }
    while (influence.length < 4) influence.push([0, 0])
    for (const [id, value] of influence) {
      indices.push(id)
      weights.push(value)
    }
    const cloth = blend(y, 0.92, 0.985) * (1 - blend(y, 1.525, 1.602))
    colors.push(1 - 0.6 * cloth, 1 - 0.55 * cloth, 1 - 0.48 * cloth)
  }
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const mesh = new T.SkinnedMesh(geo, original.material.clone())
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  base.add(mesh)
  base.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton(bones))
  cache.set(source, base)
  return base
}

function sidearm(hand) {
  const root = group(hand, 0, -0.075, 0.025),
    b = new Batch()
  const alloy = 0x36393f,
    grip = 0x271d1b,
    black = 0x0f1013
  b.box(0, 0.052, 0.064, 0.037, 0.043, 0.226, alloy)
  b.box(0, 0.026, 0.086, 0.034, 0.017, 0.165, black)
  b.rod(V(0, 0.054, 0.16), V(0, 0.054, 0.183), 0.012, 0.012, 0x66686c, 14, true)
  b.rod(V(0, 0.054, 0.181), V(0, 0.054, 0.184), 0.008, 0.008, black, 14, true)
  b.rod(V(0, -0.074, -0.024), V(0, 0.034, 0.008), 0.028, 0.025, grip, 8, true)
  b.box(0, 0.079, -0.035, 0.031, 0.012, 0.019, black)
  b.box(0, 0.078, 0.154, 0.007, 0.011, 0.018, black)
  b.box(0, 0.085, 0.146, 0.004, 0.005, 0.008, 0xe7b769)
  for (const i of [-1, 1]) {
    b.box(i * 0.019, 0.059, 0.079, 0.002, 0.003, 0.166, 0x868383)
    for (let j = 0; j < 7; j++) b.box(i * 0.019, 0.045, -0.039 + j * 0.006, 0.002, 0.026, 0.003, black)
  }
  b.box(0, 0.003, 0.059, 0.006, 0.04, 0.006, alloy)
  b.box(0, -0.018, 0.032, 0.006, 0.006, 0.056, alloy)
  b.mesh(root, new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.65, roughness: 0.29 }))
  const muzzle = group(root, 0, 0.054, 0.195)
  const flash = new T.Sprite(
    new T.SpriteMaterial({
      map: haloTexture(),
      color: new T.Color(12, 5, 0.8),
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  )
  muzzle.add(flash)
  flash.scale.setScalar(0.49)
  return { root, muzzle, flash }
}

export function actor(scene, art, role = 'driver', index = 0) {
  const small = role === 'pedestrian' && index % 2 === 0
  const source = art[small ? 'realistic-female-character' : 'realistic-male-character']
  const root = group(scene),
    body = clone(bind(source, small))
  const skin = body.getObjectByProperty('isSkinnedMesh', true)
  const bones = Object.fromEntries(skin.skeleton.bones.map((b) => [b.name, b]))
  skin.material = skin.material.clone()
  skin.material.vertexColors = true
  if (role === 'pedestrian') {
    // Tint in the bind pose so a driver's clothes keep their color when
    // their arms move and when they join the crowd after leaving the car.
    const shirt = new T.Color([0xc75835, 0x4ba4c1, 0xe1bb78, 0x4b9571, 0xa883b9][index % 5])
    shirt.multiplyScalar(small ? 1.25 : 3.4)
    skin.material.color.set([0xf5ead7, 0xd6b9a5, 0xae8067, 0xfff2e7][index % 4])
    skin.material.onBeforeCompile = (shader) => {
      shader.uniforms.shirt = { value: shirt }
      shader.vertexShader =
        'uniform vec3 shirt;\n' +
        shader.vertexShader.replace(
          '#include <color_vertex>',
          `#include <color_vertex>
        float cloth = smoothstep(0.952, 1.012, position.y) * (1.0 - smoothstep(1.485, 1.536, position.y));
        vColor.rgb = mix(vec3(1.0), shirt, cloth);`
        )
    }
  } else {
    skin.material.color.set(role === 'rival' ? (index === 1 ? 0xc17b6f : 0xaab5bc) : 0xffffff)
    wardrobe(skin.material, bones, role === 'rival')
  }
  skin.material.normalScale.set(1, 1)
  body.scale.setScalar(small ? 0.927 : role === 'rival' ? 0.984 : 1)
  root.add(body)
  const shade = blob(root, 1.04, 0.83)
  shade.position.y = 0.018
  const pistol = role !== 'pedestrian' ? sidearm(bones['wrist-1']) : null
  const phone =
    role === 'pedestrian'
      ? new T.Mesh(new T.BoxGeometry(0.069, 0.132, 0.011), new T.MeshStandardMaterial({ color: 0x19212d }))
      : null
  if (phone) {
    bones['wrist-1'].add(phone)
    phone.position.set(0.025, -0.061, 0.02)
  }
  let motion = 0,
    sprint = 0,
    jump = 0,
    aim = 0,
    down = 0
  function move(p, time, dt, ground) {
    const speed = p.speed || 0
    motion = approach(motion, clamp(speed / 1.36, 0, 1), 17, dt)
    sprint = approach(sprint, clamp((speed - 2) / 2, 0, 1), 13, dt)
    jump = approach(jump, p.jump > 0 ? 1 : 0, 16, dt)
    aim = approach(aim, p.armed ? 1 : 0, 18, dt)
    down = approach(down, p.down ? 1 : 0, 6, dt)
    const step = p.cycle || 0,
      breath = Math.sin(time * 2.66 + index),
      still = 1 - motion
    const waveTime = time - (p.wave ?? -30)
    const wave = clamp(Math.min(waveTime * 3, (2.38 - waveTime) * 3), 0, 1) * still * (1 - aim)
    const fire = time - (p.fired ?? -10)
    const flinch = clamp(((p.stagger || 0) - time) * 3, 0, 1)
    const kick = Math.max(0, 1 - fire * 5) ** 2
    const loading = Math.sin(Math.PI * clamp((p.reload || 0) / 1.28, 0, 1))
    root.position.set(p.x, p.pose?.base ?? ground, p.z)
    root.rotation.y = Math.PI - p.h
    body.position.y = (p.jump || 0) + 0.002
    bones.pelvis.position.y = 0.925 + motion * (0.023 * Math.cos(2 * step) - 0.017) - down * 0.474
    bones.pelvis.position.x = 0.009 * still * breath + 0.02 * motion * Math.sin(step)
    bones.pelvis.rotation.set(
      0,
      0.1 * Math.cos(step) * motion,
      0.018 * still + 0.03 * motion * Math.sin(step)
    )
    bones.waist.rotation.set(
      0.024 + 0.17 * sprint + 0.22 * jump + 0.46 * down + 0.07 * aim,
      -0.155 * motion * Math.cos(step) * (1 - aim) - 0.12 * aim,
      0.014 * breath
    )
    bones.spine.rotation.set(
      0.018 * breath - 0.05 * kick + 0.12 * down - 0.29 * flinch,
      -0.09 * motion * Math.cos(step) * (1 - aim) + 0.04 * still - 0.14 * aim,
      -0.022 * still
    )
    bones.neck.rotation.set(-0.074 * sprint + 0.35 * down, 0.17 * aim, 0)
    bones.head.rotation.set(
      -0.034 - 0.09 * sprint + 0.013 * breath + 0.65 * down,
      0.16 * still * Math.sin(time * 0.92 + index) * (1 - aim) + 0.1 * aim,
      -0.034 * still
    )
    for (const s of sides) {
      const cycle = step + (s === 1 ? 0 : Math.PI),
        swing = Math.cos(cycle)
      const heel = Math.max(0, -Math.sin(cycle)),
        stance = Math.max(0, Math.sin(cycle))
      const thigh = bones['thigh' + s],
        knee = bones['knee' + s]
      thigh.rotation.set(
        -motion * (0.395 + 0.28 * sprint) * swing -
          0.075 -
          motion * heel * (0.17 + 0.42 * sprint) -
          jump * (s === 1 ? 0.81 : 0.1) -
          down * 0.42 +
          0.082 * s * still,
        0,
        -s * (0.043 + 0.084 * motion)
      )
      knee.rotation.x =
        0.12 +
        motion * (heel * (0.57 + 0.94 * sprint) + stance * 0.06) +
        jump * (s === 1 ? 0.88 : 1.2) +
        down * 1.66
      bones['ankle' + s].rotation.x =
        -(thigh.rotation.x + knee.rotation.x) * (0.8 - 0.56 * heel) + 0.32 * heel * motion
      const arm = bones['arm' + s],
        elbow = bones['elbow' + s],
        wrist = bones['wrist' + s]
      const salute = s === -1 ? wave : 0
      const grip = aim * (1 - down)
      const angle =
        -0.03 + motion * (0.31 + 0.5 * sprint) * swing + 0.26 * sprint - 0.05 * s * still + 0.43 * s * jump
      arm.rotation.set(
        angle * (1 - grip) +
          grip * (-1.406 + loading * 0.64 - 0.11 * kick + (s === 1 ? 0.26 : 0)) -
          0.38 * salute,
        grip * (s === 1 ? -0.32 : 0.32),
        s * ((small ? -0.045 : -0.114) + 0.023 * breath + 0.9 * salute + grip * 0.113 + 0.26 * down),
        'YXZ'
      )
      elbow.rotation.set(
        -0.087 -
          0.91 * sprint -
          0.3 * jump -
          1.85 * salute -
          grip * (s === 1 ? 0.62 : 0.26) -
          loading * 0.52 -
          0.12 * kick,
        0,
        -s * (0.035 + 0.066 * motion + grip * 0.17)
      )
      wrist.rotation.set(
        grip * (1.632 + loading * 0.25) - 0.06,
        -s * 0.045,
        s * (0.021 + 0.26 * salute * Math.sin(11 * time))
      )
      bones['fingers' + s].rotation.z = -s * (0.26 + 0.7 * grip)
    }
    shade.visible = true
    const calling = p.call > time && !(p.panic > time)
    if (phone) phone.visible = calling
    if (p.pose || calling || p.talk > time) {
      const ear = calling ? bones.head.localToWorld(V(-0.121, 0.031, 0.051)) : null
      actPose(bones, body.scale.x, shade, p.pose || {}, ear, p.talk > time ? 1 : 0, time + index)
    }
    if (pistol) {
      pistol.root.visible = !!p.armed && !p.down
      pistol.flash.visible = fire < 0.073
    }
  }
  return { root, move, pistol }
}
