import { specs } from './fleet.js'
import { cabins } from './access.js'
import { T, V, texture, canvas } from './render.js'
import { offset, dist, clamp } from './streets.js'

function rearTire(c, side) {
  const m = specs[c.kind]
  return offset(c, c.h, (side * m.rearTrack) / 2, -m.bias - m.wheelbase / 2)
}
export function haloTexture() {
  return texture(
    canvas(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (const [r, a] of [
        [0, 1],
        [0.065, 0.75],
        [0.2, 0.32],
        [0.49, 0.092],
        [1, 0],
      ])
        g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    })
  )
}

export function roadEffects(scene) {
  const glow = haloTexture()
  const haze = []
  const puff = (p, y, smoke, spray, dust = false) => {
    const item = haze.find((a) => !a.sprite.visible)
    if (!item) return
    const m = item.sprite
    item.smoke = smoke
    item.drift.set(Math.random() * 0.65 - 0.21, smoke ? 1.36 : 0.6, Math.random() * 0.62 - 0.31)
    if (spray) {
      item.drift.x -= 0.16 * spray.v * Math.sin(spray.h)
      item.drift.z += 0.16 * spray.v * Math.cos(spray.h)
    }
    m.position.set(p.x, y, p.z)
    m.scale.setScalar(smoke ? 1.45 : 1.22)
    m.material.opacity = smoke ? 0.79 : spray ? 0.26 : 0.48
    m.material.color.set(dust ? 0xb58c65 : smoke ? 0x3e4349 : 0xe2e1dd)
    m.visible = true
  }
  for (let i = 0; i < 50; i++) {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: glow, depthWrite: false }))
    sprite.visible = false
    scene.add(sprite)
    haze.push({ sprite, drift: V() })
  }

  // Reuse a bounded set of fragments across crashes. Sparks die in flight,
  // heavier pieces tumble, bounce and come to rest before disappearing.
  const sparks = new T.MeshBasicMaterial({ color: new T.Color(5, 1.6, 0.28) })
  const paint = new T.MeshStandardMaterial({ metalness: 0.43, roughness: 0.52, side: T.DoubleSide })
  const glass = new T.MeshPhongMaterial({ color: 0x9cacb1, shininess: 91, side: T.DoubleSide })
  const shard = new T.TetrahedronGeometry(1),
    streak = new T.BoxGeometry(1, 1, 1)
  const debris = Array.from({ length: 64 }, (_, i) => {
    const spark = i % 3 !== 0
    const mesh = new T.Mesh(spark ? streak : shard, spark ? sparks : i % 2 ? paint : glass)
    mesh.visible = false
    scene.add(mesh)
    return { mesh, spark, velocity: V(), life: 0 }
  })
  const leaf = new T.MeshLambertMaterial({ color: 0x918039 }),
    stone = new T.MeshLambertMaterial({ color: 0x796358 })
  let nextTrail = 0
  function scatter(hit) {
    paint.color.set(hit.color)
    const speed = Math.min(1, hit.speed / 34)
    for (let i = 0; i < Math.ceil(speed * debris.length); i++) {
      const d = debris[i],
        m = d.mesh
      const side = (Math.random() - 0.5) * 13 * speed
      const out = 2 + Math.random() * 5 * speed
      m.material = d.spark ? sparks : i % 2 ? paint : glass
      d.ground = 0.058
      m.position.set(hit.x - hit.nx * 0.22, 0.35 + Math.random() * 0.54, hit.z - hit.nz * 0.22)
      d.velocity.set(
        side * hit.nz - out * hit.nx,
        (1 + Math.random() * 5) * speed,
        -side * hit.nx - out * hit.nz
      )
      d.life = d.spark ? 0.18 + Math.random() * 0.37 : 2 + Math.random() * 1.75
      m.visible = true
      if (d.spark) m.scale.set(0.013, 0.012, 0.04 + Math.random() * 0.14)
      else m.scale.set(0.029 + Math.random() * 0.085, 0.025, 0.04 + Math.random() * 0.07)
    }
    for (let i = 0; i < 5; i++) puff(hit, 0.38 + i * 0.14, false)
  }

  // Contact light behind the car, kept on the road as the chassis rolls.
  const brakeGlow = new T.Mesh(
    new T.PlaneGeometry(3.5, 3.45),
    new T.MeshBasicMaterial({
      map: glow,
      color: 0xff1504,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  )
  brakeGlow.rotation.x = -Math.PI / 2
  scene.add(brakeGlow)
  let last = null,
    nextMist = 0,
    nextSpray = 0,
    nextSmoke = 0
  return (s, dt) => {
    const c = s.car
    brakeGlow.visible = !!c && c.y < 0.16
    if (c) {
      const tail = offset(c, c.h, 0, -cabins[c.kind].length)
      brakeGlow.position.set(tail.x, c.y + 0.031, tail.z)
      brakeGlow.material.opacity = c.braking ? 0.49 : 0.025 + 0.14 * (1 - s.day)
    }
    if (s.collision && last !== s.collision) {
      last = s.collision
      if (s.time - last.time < 0.48) scatter(last)
    }
    if ((c?.braking || c?.slip > 6) && Math.abs(c.v) > 6 && s.time >= nextMist) {
      nextMist = s.time + 0.047
      for (const side of [-1, 1]) puff(rearTire(c, side), c.y + 0.19, false)
    }
    if (c && s.trip?.place && s.time > nextTrail && Math.abs(c.v) > 4 && !c.air) {
      const gravel = c.ride?.wheels.some((w) => ['Gravel', 'Dirt'].includes(w.type))
      const shoulder = Math.abs(s.trip.place.r) > 7.1
      const splash = c.ride?.wheels.some((w) => w.water)
      if (splash)
        for (const w of c.ride.wheels)
          if (w.water)
            for (let i = 0; i < 4; i++)
              puff(offset(c, c.h, w.x * (1 + i * 0.23), w.z), c.y + 0.15 + i * 0.115, false, c)
      nextTrail = s.time + (gravel || splash ? 0.055 : 0.15)
      for (const side of [-1, 1]) {
        const p = rearTire(c, side)
        if (gravel && s.rain < 0.2) puff(p, c.y + 0.14, false, c, true)
        if (!gravel && !shoulder) continue
        const d = debris.find((d) => !d.spark && !d.mesh.visible)
        if (!d) continue
        d.mesh.visible = true
        d.mesh.material = gravel ? stone : leaf
        d.mesh.position.set(p.x, c.y + 0.096, p.z)
        d.mesh.scale.set(0.063, gravel ? 0.045 : 0.01, gravel ? 0.045 : 0.121)
        d.velocity.set(
          side * 1.4 - c.v * 0.1 * Math.sin(c.h),
          1.4 + 2 * Math.random(),
          c.v * 0.1 * Math.cos(c.h)
        )
        d.life = 0.55
        d.ground = c.y + 0.03
      }
    }
    if (s.rain > 0.25 && s.time >= nextSpray) {
      nextSpray = s.time + 0.073
      for (const car of s.cars) {
        if (!car.active || car.air || Math.abs(car.v) < 9 || dist(car, s.player) > 29) continue
        for (const side of [-1, 1]) puff(rearTire(car, side), car.y + 0.146, false, car)
      }
    }
    if (s.time >= nextSmoke) {
      nextSmoke = s.time + 0.085
      for (const car of s.cars) {
        if (!car.active || car.hp > 58 || dist(s.player, car) > 37) continue
        const engine = offset(car, car.h, 0.22 * (Math.random() - 0.5), car.kind === 0 ? -1.49 : 1.42)
        puff(engine, car.y + (car.kind === 2 ? 1.17 : 0.9), true)
      }
    }
    for (const { sprite: m, drift, smoke } of haze) {
      if (!m.visible) continue
      m.position.addScaledVector(drift, dt)
      m.scale.addScalar((smoke ? 1.85 : 2.51) * dt)
      m.material.opacity -= (smoke ? 0.44 : 0.75) * dt
      if (m.material.opacity <= 0) m.visible = false
    }
    for (const d of debris) {
      const m = d.mesh,
        v = d.velocity
      if (!m.visible) continue
      d.life -= dt
      if (d.life <= 0) {
        m.visible = false
        continue
      }
      v.y -= 14 * dt
      m.position.addScaledVector(v, dt)
      if (m.position.y < d.ground) {
        m.position.y = d.ground
        v.y = Math.abs(v.y) * 0.32
        v.x *= 0.54
        v.z *= 0.54
      }
      if (d.spark) {
        m.quaternion.setFromUnitVectors(V(0, 0, 1), v.clone().normalize())
        m.scale.x = m.scale.y = 0.014 * clamp(d.life * 6, 0, 1)
      } else if (m.position.y > 0.06) {
        m.rotation.x += dt * 11
        m.rotation.y += dt * 6
      }
    }
  }
}

// Drops fall through a fixed world-space grid that wraps around the player.
// The camera can turn without dragging the rain across the street with it.
export function weather(scene) {
  const geometry = new T.BufferGeometry()
  const data = new Float32Array(2300 * 6)
  for (let i = 0; i < data.length; i += 6) {
    const x = Math.random() * 38,
      y = Math.random() * 13,
      z = Math.random() * 38
    data.set([x, y, z, x, y, z], i)
  }
  geometry.setAttribute('position', new T.BufferAttribute(data, 3))
  const uniforms = { center: { value: V() }, time: { value: 0 }, snow: { value: 0 }, amount: { value: 0 } }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float snow;uniform vec3 center;
      uniform float time;
      varying float alpha;
      void main() {
        vec3 p=position+time*mix(vec3(2.3,-14.,.57),vec3(.7,-2.,.22),snow);
        p.xz=mod(p.xz-center.xz,38.)+center.xz-19.;
        p.y=mod(p.y,13.)+center.y;
        float tip=mod(float(gl_VertexID),2.);
        p+=mix(vec3(.045,-.29,.012),vec3(.012,-.039,.018),snow)*tip;
        vec4 view=modelViewMatrix*vec4(p,1.);
        alpha=(.35+tip*.55)*smoothstep(0.,2.,-view.z)*(1.-smoothstep(10.,20.,-view.z));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform float amount; varying float alpha;
      void main(){gl_FragColor=vec4(.58,.69,.82,alpha*amount);}
    `,
  })
  const rain = new T.LineSegments(geometry, material)
  rain.frustumCulled = false
  rain.layers.set(1)
  scene.add(rain)
  return (s) => {
    // Draw once with zero opacity during loading to prepare the weather shader.
    rain.visible = s.time === 0 || (s.rain > 0.003 && !s.trip?.cover)
    uniforms.snow.value = s.trip?.sky === 7 ? 1 : 0
    uniforms.time.value = s.time
    uniforms.amount.value = s.rain * (uniforms.snow.value ? 1.7 : 0.13 + 0.11 * s.day)
    uniforms.center.value.set(s.player.x, s.trip?.place?.y || 0, s.player.z)
  }
}

export function skidMarks(scene) {
  const track = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ color: 0x0b1015, transparent: true, opacity: 0.49, depthWrite: false }),
    320
  )
  track.count = 0
  track.frustumCulled = false
  track.layers.set(1)
  scene.add(track)
  const stamp = new T.Object3D()
  let cursor = 0,
    last = null
  return (c) => {
    if (!c?.braking || Math.abs(c.v) < 7 || c.air || c.y > 0.058) {
      last = null
      return
    }
    if (last && dist(last, c) < 0.21) return
    if (last && dist(last, c) < 5) {
      for (const side of [-0.82, 0.82]) {
        const a = offset(last, last.h, side, -1.36),
          b = offset(c, c.h, side, -1.36)
        stamp.position.set((a.x + b.x) / 2, 0.032, (a.z + b.z) / 2)
        stamp.rotation.set(-Math.PI / 2, Math.atan2(b.x - a.x, b.z - a.z), 0, 'YXZ')
        stamp.scale.set(0.22, dist(a, b) + 0.034, 1)
        stamp.updateMatrix()
        track.setMatrixAt(cursor, stamp.matrix)
        track.count = Math.min(track.count + 1, 320)
        cursor = (cursor + 1) % 320
      }
      track.instanceMatrix.needsUpdate = true
    }
    last = { x: c.x, z: c.z, h: c.h }
  }
}
