import { actor } from './actor.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { T, group, blob, Batch, V } from './render.js'
import { approach, clamp, TAU } from './streets.js'

const crowd = ['hiker', 'casual-walker', 'dog-walker', 'cyclist', 'road-worker', 'dog-walker', 'hiker']
const outfits = [0xffffff, 0x9bb2c5, 0xdeb6a1, 0x919ca2, 0xf3e7d9]

export function person(scene, art, index = -1) {
  if (index === -1) return actor(scene, art)
  if (index % 5 < 2) return actor(scene, art, 'pedestrian', index)
  const model = art[crowd[index % crowd.length] + '-lod1']
  const root = group(scene),
    avatar = clone(model.scene)
  root.add(avatar)
  const shade = blob(root, 1.1, 0.91)
  const scale = 0.965 + ((index * 17) % 12) * 0.007
  avatar.scale.set(scale * 0.948, scale, scale)
  avatar.traverse((m) => {
    if (!m.isSkinnedMesh) return
    m.castShadow = m.receiveShadow = true
    m.frustumCulled = false
    m.material = m.material.clone()
    m.material.color.set(outfits[index % outfits.length])
    m.material.roughness = 0.89
  })
  const mixer = new T.AnimationMixer(avatar)
  const clip = (name) => mixer.clipAction(T.AnimationClip.findByName(model.animations, name)).play()
  const idle = clip('idle'),
    walk = clip('walk'),
    look = clip('look_around'),
    wave = clip('wave')
  const bones = {}
  for (const name of [
    'hips',
    'head',
    'spine',
    'chest',
    'thigh_L',
    'thigh_R',
    'calf_L',
    'calf_R',
    'upperarm_L',
    'upperarm_R',
    'forearm_L',
    'forearm_R',
    'foot_L',
    'foot_R',
  ]) {
    bones[name] = avatar.getObjectByName(name)
  }
  const fingers = []
  for (const side of ['L', 'R'])
    for (const digit of ['index', 'middle', 'ring', 'pinky']) {
      for (let j = 1; j <= 3; j++) {
        const name = digit + '_0' + j + '_' + side
        bones[name] = avatar.getObjectByName(name)
        fingers.push(bones[name])
      }
    }
  let running = 0,
    airborne = 0,
    movement = 0
  // Preserve the unmodified clip pose before applying additive motion. Some
  // channels are constant in the source animation and aren't keyed each frame.
  const layers = Object.values(bones).map((bone) => ({
    bone,
    q: bone.quaternion.clone(),
    p: bone.position.clone(),
  }))
  function move(p, time, dt, ground) {
    const speed = p.speed || 0
    movement = approach(movement, clamp(speed / 1.25, 0, 1), 15, dt)
    running = approach(running, clamp((speed - 1.95) / 2.2, 0, 1), 11, dt)
    airborne = approach(airborne, p.jump > 0 ? 1 : 0, 14, dt)
    root.position.set(p.x, ground, p.z)
    root.rotation.y = Math.PI - p.h
    avatar.position.y = p.jump || 0
    shade.position.y = 0.018
    const glance = 0.5 - 0.5 * Math.cos((time + index * 2.21) * 0.54)
    for (const { bone, q, p } of layers) {
      bone.quaternion.copy(q)
      bone.position.copy(p)
    }
    idle.time = (time + index + 6) % idle.getClip().duration
    look.time = (time + index + 6) % look.getClip().duration
    walk.time = ((p.cycle / TAU) % 1) * walk.getClip().duration
    const greeting = time - (p.wave ?? -10)
    wave.time = clamp(greeting, 0, wave.getClip().duration)
    wave.weight =
      clamp(Math.min(greeting, wave.getClip().duration - greeting) * 5, 0, 1) *
      (1 - movement) *
      (1 - airborne)
    walk.weight = movement
    idle.weight = (1 - movement - wave.weight) * (1 - glance)
    look.weight = (1 - movement - wave.weight) * glance
    mixer.update(0)
    for (const { bone, q, p } of layers) {
      q.copy(bone.quaternion)
      p.copy(bone.position)
    }
    if (p.pose) {
      const { guard = 0, strike = 0, recoil = 0, fall = 0 } = p.pose
      bones.spine.rotateX(fall * 0.77 - recoil * 0.47)
      bones.chest.rotateY(0.5 * strike - 0.4 * recoil)
      bones.hips.position.y -= fall * 0.28
      for (const side of ['L', 'R']) {
        const hit = side === 'L' ? strike : 0
        bones['upperarm_' + side].rotateX(guard * 0.97 + hit * 0.94)
        bones['forearm_' + side].rotateX(guard * 1.87 * (1 - hit))
        bones['calf_' + side].rotateX(-fall * 1.43)
        bones['thigh_' + side].rotateX(fall * 0.74)
      }
    }
    const run = running * (1 - airborne)
    for (const joint of fingers) joint.rotateX(-(0.36 + run * 0.29) * (1 - wave.weight))
    bones.spine.rotateX(0.055 + 0.22 * run + 0.2 * airborne)
    bones.head.rotateX(-0.045 - 0.13 * run)
    const atRest = (1 - movement) * (1 - airborne)
    bones.chest.rotateY(0.13 * Math.sin(p.cycle) * run + 0.064 * atRest)
    bones.hips.rotateZ(0.028 * atRest)
    bones.spine.rotateZ(-0.044 * atRest)
    bones.head.rotateY(0.09 * atRest * Math.sin(1.1 * time + index))
    bones.thigh_L.rotateX(0.17 * atRest)
    bones.thigh_L.rotateZ(0.045 * atRest)
    bones.thigh_R.rotateZ(-0.05 * atRest)
    bones.calf_L.rotateX(-0.115 * atRest)
    bones.thigh_R.rotateX(-0.059 * atRest)
    bones.hips.position.y += (0.015 - 0.038 * Math.sin(2 * p.cycle)) * run
    for (const side of ['L', 'R']) {
      const dir = side === 'L' ? 1 : -1
      const phase = p.cycle + (dir < 0 ? Math.PI : 0)
      const lift = Math.max(0, -Math.sin(phase))
      const swing = Math.cos(phase)
      const thigh = bones['thigh_' + side],
        calf = bones['calf_' + side]
      thigh.rotateX(run * (0.25 * swing + 0.4 * lift) + airborne * (dir > 0 ? 0.83 : 0.1))
      calf.rotateX(-run * (0.23 + 0.78 * lift) - airborne * (dir > 0 ? 0.68 : 1.12))
      bones['foot_' + side].rotateX(run * (0.17 - 0.31 * swing))
      bones['upperarm_' + side].rotateX(
        (-0.22 + 0.1 * dir) * atRest * (1 - wave.weight) +
          run * (-0.38 - 0.47 * swing) +
          airborne * (-dir * 0.65 - 0.3)
      )
      const free = 1 - wave.weight
      // Leave room between the sleeves and the waist. Relax the wrists
      // inward and let the elbows drift with the character's breathing.
      bones['upperarm_' + side].rotateZ(
        dir * free * (0.07 + 0.045 * run + atRest * (0.025 + 0.012 * Math.sin(time * 1.65 + index)))
      )
      bones['forearm_' + side].rotateZ(-dir * free * (0.094 + 0.04 * run))
      bones['forearm_' + side].rotateX(-0.055 * atRest * free + 0.85 * run + 0.56 * airborne)
    }
  }
  return { root, move }
}

// Distant pedestrians share three draws instead of a skeleton and materials per person.
export function distantCrowd(scene, capacity) {
  const pose = new T.Object3D()
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  function instances(batch, n) {
    const geometry = batch.mesh(new T.Group()).geometry
    const mesh = new T.InstancedMesh(geometry, material, n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.count = 0
    scene.add(mesh)
    return mesh
  }
  const torso = new Batch(),
    leg = new Batch(),
    arm = new Batch()
  torso.rod(V(0, 0.76, 0), V(0, 1.43, 0), 0.17, 0.22, 0xffffff, 7, true)
  torso.rod(V(0, 1.43, 0), V(0, 1.69, 0), 0.1, 0.125, 0xe6b690, 6, true)
  torso.rod(V(0, 1.64, 0), V(0, 1.75, 0), 0.135, 0.09, 0x382922, 6, true)
  leg.rod(V(), V(0, -0.75, 0), 0.092, 0.06, 0x394250, 5)
  leg.box(0, -0.77, -0.055, 0.14, 0.1, 0.24, 0x252226)
  arm.rod(V(), V(0, -0.59, 0), 0.072, 0.045, 0xb78864, 5, true)
  const bodies = instances(torso, capacity),
    legs = instances(leg, capacity * 2),
    arms = instances(arm, capacity * 2)
  const colors = [0xeaa482, 0x83b9d4, 0xb0c299, 0xeeeadd, 0xa898bc].map((c) => new T.Color(c))
  const meshes = [bodies, legs, arms]
  return {
    begin() {
      for (const mesh of meshes) mesh.count = 0
    },
    add(p, i, ground) {
      pose.position.set(p.x, ground, p.z)
      pose.rotation.set(0, -p.h, 0, 'YXZ')
      pose.updateMatrix()
      bodies.setColorAt(bodies.count, colors[i % colors.length])
      bodies.setMatrixAt(bodies.count++, pose.matrix)
      const stride = Math.sin(p.cycle) * Math.min(p.speed * 0.24, 0.55)
      const x = Math.cos(p.h),
        z = Math.sin(p.h)
      for (const side of [-1, 1]) {
        pose.position.set(p.x + side * x * 0.095, ground + 0.82, p.z + side * z * 0.095)
        pose.rotation.x = side * stride
        pose.updateMatrix()
        legs.setMatrixAt(legs.count++, pose.matrix)
        pose.position.set(p.x + side * x * 0.21, ground + 1.38, p.z + side * z * 0.21)
        pose.rotation.x = -side * stride
        pose.updateMatrix()
        arms.setMatrixAt(arms.count++, pose.matrix)
      }
    },
    finish() {
      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
      }
      if (bodies.visible) bodies.instanceColor.needsUpdate = true
    },
  }
}
