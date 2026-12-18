import { fitBody } from './proportions.js'
import { importedParts, skylineCabin } from './skyline.js'
import { cutDoors, openPanel } from './panels.js'
import { cabins } from './access.js'
import { specs, hubPosition, treadWidth } from './fleet.js'
import { coachwork, reshape } from './coachwork.js'
import { aero } from './aero.js'
import { instruments, consoleOffset } from './cluster.js'
import { haloTexture } from './particles.js'
import { T, V, group, blob, Batch, canvas, texture } from './render.js'
import { crush } from './damage.js'

// Bake the authored parts into one shell and four independent wheels. Packing
// surface properties per vertex avoids a hundred draw calls per vehicle.
function bakeCar(source, kind, base, low) {
  const model = specs[kind]
  kind = specs[kind].skin ?? kind
  const custom = kind >= 7
  const root = source.scene
  root.rotation.y = Math.PI
  root.updateMatrixWorld(true)
  const pieces = new Map()
  function piece(name, pivot = V()) {
    const part = {
      name,
      pivot,
      positions: [],
      normals: [],
      colors: [],
      surface: [],
      panels: [],
      indices: [],
    }
    pieces.set(name, part)
    return part
  }
  const body = piece('body'),
    point = V(),
    normal = V()
  root.traverse((m) => {
    if (!m.isMesh) return
    const mat = m.material,
      id = mat.name
    if (/^lens/.test(id)) return // reveal the emitting elements behind the lens
    let wheel = m
    while (wheel && !/^wheel_[FR][LR]$/.test(wheel.name)) wheel = wheel.parent
    if (
      custom &&
      ((wheel && /^rim/.test(id)) ||
        /^(light_front|light_rear|light_drl|projector|lamp_red|lamp_amber)/.test(id) ||
        ['bumper', 'hood_scoop', 'roof_rails', 'plates'].some((n) => m.name.startsWith(n)) ||
        ([7, 8, 13].includes(kind) && /handle_R/.test(m.name)))
    )
      return
    let part = body
    const pane = id === 'glass' || id === 'glass_clear'
    if (base !== 0 && /steering_wheel/.test(m.name)) return
    if (wheel) part = pieces.get(wheel.name) || piece(wheel.name, wheel.getWorldPosition(V()))
    else if (pane) part = pieces.get('glass') || piece('glass')
    const animated = ['wing', 'door_L', 'bonnet', 'boot', 'steering_wheel']
    let node = m
    while (node && !animated.includes(node.name)) node = node.parent
    let panel = node ? animated.indexOf(node.name) + 1 : 0
    for (let parent = m; parent; parent = parent.parent) {
      if (/^door_F?[LR]$/.test(parent.name) || /^mirror_[LR]$/.test(parent.name)) {
        panel = parent.name.endsWith('L') ? 2 : 6
        break
      }
    }
    const tint = mat.color.clone()
    let roughness = mat.roughness,
      metalness = mat.metalness,
      type = 0
    if (/^paint/.test(id) || (custom && id.startsWith('stripe'))) {
      tint.set(0xffffff)
      type = 1
      roughness = 0.23
      metalness = 0.51
    } else if (/^glass/.test(id)) {
      tint.set(0x152533)
      type = pane ? 4 : 0
      metalness = 0.54
      roughness = 0.12
    } else if (/^light_rear/.test(id)) {
      tint.set(0xbb0312)
      type = 2
    } else if (/^light_front|light_drl|projector/.test(id)) type = 3
    else if (/^lamp_red|reflector_red/.test(id)) tint.set(0x67040b)
    else if (/^carbon|^mesh/.test(id)) {
      tint.set(0x191b20)
      type = 5
    } else if (/^interior|^leather|^trim_matte/.test(id)) tint.set(0x181b20)
    else if (id === 'sign_glow') type = 6
    else if (/^tire/.test(id)) tint.set(0x191a1d)
    else if (/^rim_paint/.test(id)) tint.set(0x85868b)
    const g = m.geometry,
      { position, normal: n } = g.attributes
    const start = part.positions.length / 3
    const matrix = new T.Matrix3().getNormalMatrix(m.matrixWorld)
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld)
      if (custom && !wheel) reshape(point, kind, id, m.name)
      normal.fromBufferAttribute(n, i).applyNormalMatrix(matrix)
      const ao = Math.min(1, 0.45 + point.y * 0.79) * (0.89 + 0.11 * normal.y)
      point.sub(part.pivot)
      part.positions.push(point.x, point.y, point.z)
      part.normals.push(normal.x, normal.y, normal.z)
      part.colors.push(tint.r * ao, tint.g * ao, tint.b * ao)
      part.panels.push(panel)
      part.surface.push(roughness, metalness, type)
    }
    for (let i = 0; i < g.index.count; i++) part.indices.push(start + g.index.getX(i))
  })
  if (!low && [2, 5, 6].includes(base)) {
    for (const p of [body, pieces.get('glass')]) if (p) cutDoors(p, cabins[base])
  }
  if (custom) coachwork(pieces, kind, low, model)
  fitBody(pieces, model)
  return [...pieces.values()].map((p) => {
    const geo = new T.BufferGeometry()
    for (const [key, data] of Object.entries({
      position: p.positions,
      normal: p.normals,
      color: p.colors,
      surface: p.surface,
    }))
      geo.setAttribute(key, new T.Float32BufferAttribute(data, 3))
    geo.setAttribute('panelID', new T.Float32BufferAttribute(p.panels, 1))
    geo.setAttribute('wear', new T.BufferAttribute(new Float32Array(p.positions.length / 3), 1))
    geo.setIndex(p.indices)
    geo.computeBoundingSphere()
    return { geo, name: p.name, pivot: p.pivot }
  })
}

function finish(uniforms, glass = false) {
  const material = new T.MeshStandardMaterial({ vertexColors: true })
  if (glass) {
    material.transparent = true
    material.depthWrite = false
    material.side = T.DoubleSide
    material.forceSinglePass = true
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'attribute vec3 surface;attribute float panelID;uniform vec4 motion;uniform float steer; attribute float wear; varying vec4 panel; varying vec3 local;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        panel = vec4(surface,wear);
        local = position;
        float a=0.;
        vec2 axis=vec2(0.);
        if(panelID==1.){transformed.y+=motion.x*.18; a=-motion.x*.14;axis=vec2(.88,1.84);}

        if(panelID==3.){a=-motion.z*.23;axis=vec2(.55,-2.15);}
        if(panelID==4.){a=motion.w*.36;axis=vec2(1.095,.87);}
        if(a!=0.) transformed.yz=axis+mat2(cos(a),sin(a),-sin(a),cos(a))*(transformed.yz-axis);
        if(panelID==5.){
          vec2 center=vec2(-.365,.775);
          transformed.xy=center+mat2(cos(steer),sin(steer),-sin(steer),cos(steer))*(position.xy-center);
        }
      `
      )
    shader.fragmentShader =
      'varying vec4 panel; varying vec3 local; uniform vec3 coat;uniform samplerCube street;uniform vec2 cracks;uniform float daylight; uniform float cabinView; uniform float brakes; uniform float beams; uniform vec2 signals;\n' +
      shader.fragmentShader
        .replace(
          '#include <metalnessmap_fragment>',
          `
        roughnessFactor = panel.x;
        float metalnessFactor = panel.y;
        float scuffed = smoothstep(.05,.58,panel.w);
        if (abs(panel.z-1.) < .2) {
          diffuseColor.rgb *= coat;
          vec2 grit = vec2(local.x+local.z*.79,local.y+.084*local.z+.023*local.x);
          float scratch = fract(sin(dot(floor(grit*vec2(41.,333.)),vec2(37.1,58.8)))*18941.);
          scratch *= .5+.5*sin(grit.y*121.+2.1*sin(grit.x*19.));
          float chip = smoothstep(.38,.58,panel.w+.43*scratch);
          diffuseColor.rgb = mix(diffuseColor.rgb*(1.-.52*scuffed),vec3(.076,.074,.068)+.18*scratch,chip);
          metalnessFactor=mix(metalnessFactor,.82,chip);
          roughnessFactor += scuffed * .43;
        }
        if(abs(panel.z-5.)<.2){
          vec2 carbon = vec2(local.x+local.z*.52,local.y+local.z*.48)*272.;
          float weave=mod(floor(carbon.x)+floor(carbon.y),2.);
          diffuseColor.rgb*=.78+.66*weave;
          roughnessFactor=.37;metalnessFactor=.42;
        }
        if(abs(panel.z-6.)<.2)totalEmissiveRadiance=vec3(1.4,.84,.21);
        if(abs(panel.z-7.)<.2 && (local.x<0.?signals.x:signals.y)>.5)totalEmissiveRadiance=vec3(6.,1.42,.02);
        float connected = 1.-smoothstep(.1,.38,panel.w);
        if(abs(panel.z-22.)<.2){
          vec2 coord=vec2(abs(local.x),local.y);
          bool outer=coord.x>.505;
          float r=length((coord-(outer?vec2(.602,.853):vec2(.421,.828)))/(outer?.101:.068));
          float lamp=.08+.28*exp(-r*r*8.)+.19*smoothstep(.57,.63,r)*(1.-smoothstep(.74,.94,r));
          float lens=.62+.38*pow(cos(r*47.),2.);
          if(coord.x<.11)lamp=brakes>5.?.32:.003;
          totalEmissiveRadiance=vec3(.94,.009,.003)*lamp*lens*connected*max(.12,brakes-.99);
        }
        if(abs(panel.z-23.)<.2&&local.z>2.11){
          float opening=min(length(local.xy-vec2(-.437,.358)),length(local.xy-vec2(-.337,.358)));
          float soot=smoothstep(.031,.037,opening);
          diffuseColor.rgb*=.012+.988*soot;metalnessFactor*=soot;
        }
        if (abs(panel.z-2.) < .2) totalEmissiveRadiance = vec3(1.,.008,.002)*brakes*connected;
        if (abs(panel.z-3.) < .2) totalEmissiveRadiance = vec3(.91,.97,1.)*beams*connected;
      `
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float opacity=1.;
      if(abs(panel.z-1.)<.2 || abs(panel.z-4.)<.2){
        vec3 view=normalize(vViewPosition);
        vec3 reflection=inverseTransformDirection(reflect(-view,normal),viewMatrix);
        vec3 surroundings=textureCube(street,reflection).rgb;
        float edge=pow(1.-max(0.,dot(normal,view)),3.);
        float ambient=.19+.81*daylight;
        if(panel.z<2.){
          float fleck=fract(sin(dot(floor(local.xy*723.+local.z*269.),vec2(43.8,22.4)))*6028.);
          outgoingLight*=.75+.12*fleck;
          outgoingLight+=surroundings*(.055+.53*edge)*(1.-scuffed)*ambient;
          outgoingLight+=coat*(.05+.12*edge)*ambient;
        }else{
          float damage=local.z>.31?cracks.y:cracks.x;
          vec2 uv=vec2(local.x,(local.y+.45*local.z))-(local.z>.31?vec2(.22,1.64):vec2(-.36,.47));
          float r=length(uv);
          float a=atan(uv.y,uv.x);
          float spoke=a*6.+sin(a*4.)+sin(r*62.+a*11.)*.07+sin(a*7.)*.4;
          float radial=abs(sin(spoke))*r;
          float ring=abs(fract(r*13.+.25*sin(a*11.+r*15.)+.12*sin(a*19.))-.5);
          float web=min(radial,ring*.095+max(0.,r-.23)*.038);
          float cracked=(1.-smoothstep(.0009,.004,web))*(1.-smoothstep(.025,damage*1.21+.035,r))*smoothstep(.04,.5,damage);
          outgoingLight=vec3(.013,.026,.044)+surroundings*(.39+.48*edge)*ambient+vec3(.49,.59,.62)*cracked;
          opacity=cabinView>.5?.016:gl_FrontFacing?.39+.52*edge:.04;
          opacity+=cracked*.5;
        }
      }
      #include <opaque_fragment>
      gl_FragColor.a*=min(opacity,1.);
      `
        )
  }
  return material
}

function updateDamage(body, original, dents) {
  if (body.geometry !== original) body.geometry.dispose()
  body.geometry = original
  if (!dents.length) return
  const geom = original.clone()
  const { position, wear } = geom.attributes
  crush(original.attributes.position.array, position.array, wear.array, dents)
  geom.computeVertexNormals()
  geom.computeBoundingSphere()
  body.geometry = geom
}

function plateMaterial(label) {
  const map = texture(
    canvas(384, 112, (c) => {
      c.fillStyle = '#d5cdb1'
      c.fillRect(0, 0, 384, 112)
      c.strokeStyle = '#27292b'
      c.lineWidth = 6
      c.strokeRect(4, 4, 376, 104)
      c.textAlign = 'center'
      c.fillStyle = '#9d3326'
      c.font = '800 21px Barlow'
      c.fillText('C A L D E R A', 192, 28)
      c.fillStyle = '#141d31'
      c.font = '700 82px Cond'
      c.fillText(label, 192, 98)
      for (const x of [30, 354]) c.fillRect(x, 15, 7, 7)
    })
  )
  return new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x686868 })
}
export function vehicleFactory(art, streetCube, rearTexture) {
  const glow = haloTexture()
  const beam = new T.PlaneGeometry(5.8, 12.4)
  const poolMat = new T.MeshBasicMaterial({
    map: glow,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    color: 0xffe3ae,
  })
  const plateGeo = new T.PlaneGeometry(0.465, 0.134)
  const plates = ['BAYLINE', '6RC 817', '4PY 105', 'METRO', '2SW 127', '5LJ 208'].map(plateMaterial)
  let serial = 0
  const mobile = matchMedia('(pointer:coarse)').matches
  const library = new Map()
  const platforms = ['supercar', 'family-sedan', 'suv', null, 'muscle-car', 'yellow-taxi', 'hatchback']
  function partsFor(id, base) {
    if (!library.has(id)) {
      if (specs[id].asset) {
        library.set(
          id,
          [0, 1, 2].map((lod) => importedParts(art[specs[id].asset + '-lod' + lod], specs[id]))
        )
        return library.get(id)
      }
      const name = platforms[base]
      library.set(
        id,
        [0, 1, 2].flatMap((level) => {
          const source = art[name + '-lod' + level]
          return source ? [bakeCar(source, id, base, level === 2)] : []
        })
      )
    }
    return library.get(id)
  }
  const length = [2.356, 2.452, 2.334, 2.452, 2.46, 2.54, 2.103]
  const tail = [0.785, 0.93, 1.06, 0.93, 0.655, 0.87, 0.97]
  const head = [0.57, 0.74, 0.86, 0.74, 0.56, 0.69, 0.755]
  return function carMesh(scene, id, color) {
    const model = specs[id],
      kind = model.base ?? id,
      base = kind === 3 ? 1 : kind
    const { sx = 1, sy = 1, sz = 1 } = model
    const g = group(scene),
      chassis = group(g),
      shadow = blob(g, 3.75, 6.9)
    const pool = new T.Mesh(beam, poolMat)
    pool.rotation.x = -Math.PI / 2
    pool.position.set(0, 0.042, -5.31)
    g.add(pool)
    g.scale.set(sx, sy, sz)
    const uniforms = {
      cabinView: { value: 0 },
      coat: { value: new T.Color(color) },
      brakes: { value: 1 },
      beams: { value: 1 },
      street: { value: streetCube },
      motion: { value: new T.Vector4() },
      steer: { value: 0 },
      signals: { value: new T.Vector2() },
      daylight: { value: 1 },
      cracks: { value: new T.Vector2() },
    }
    let dashboard, kit, steering
    // The simple traffic shells have a dashboard but no usable wheel.
    if (kind !== 0 && id !== 12) {
      const { y, z } = consoleOffset(id)
      steering = group(chassis, -0.365, 0.732 + y, -0.19 + z)
      const b = new Batch()
      const pt = (t) => V(Math.cos(t) * 0.157, Math.sin(t) * 0.157, 0)
      for (let i = 0; i < 24; i++)
        b.rod(pt((Math.PI * i) / 12), pt((Math.PI * (i + 1)) / 12), 0.016, 0.016, 0x15181d, 6)
      b.box(0, 0, 0, 0.29, 0.032, 0.025, 0x464648)
      b.box(0, 0, 0.005, 0.12, 0.084, 0.047, 0x14161a)
      b.rod(V(0, 0, -0.022), V(0, -0.09, -0.22), 0.041, 0.061, 0x252831)
      b.mesh(steering)
    }
    const material = finish(uniforms),
      windows = finish(uniforms, true)
    const tag = new T.Mesh(plateGeo, plates[kind === 3 ? 3 : 1 + (serial++ % 5)])
    tag.position.set(0, [0.608, 0.625, 0.738, 0.625, 0.529, 0.59, 0.57][kind], length[kind])
    if (id >= 7 && kind !== 0) {
      tag.position.z = model.length / (2 * sz) - 0.033
      if (id === 16) tag.position.z = model.length / (2 * sz) + 0.004
      tag.position.y = base === 4 ? 0.515 : 0.594
    }
    if (model.door) {
      material.side = T.DoubleSide
      tag.position.set(0, model.plate, model.length * 0.5 - 0.03)
      tag.scale.set(id === 7 ? 1 : 0.82, id === 7 ? 1 : 1.15, 1)
    }
    if (id === 12) {
      tag.position.set(0, 0.553, 2.276)
      tag.scale.set(0.74, 1.21, 1)
      material.side = T.DoubleSide
    }
    chassis.add(tag)
    const levels = partsFor(id, base).map((parts, levelIndex) => {
      const root = group(chassis)
      const wheels = []
      const controls = {}
      let body, glass
      for (const { geo, pivot, name } of parts) {
        const mesh = new T.Mesh(geo, name === 'glass' ? windows : material)
        mesh.name = name
        mesh.position.copy(pivot)
        mesh.castShadow = mesh.receiveShadow = true
        root.add(mesh)
        if (name === 'body') body = mesh
        else if (name === 'glass') {
          glass = mesh
          mesh.castShadow = false
        } else if (['steer', 'passenger', 'driver', 'mirrors'].includes(name)) {
          controls[name] = mesh
          if (name === 'mirrors') mesh.visible = false
        } else {
          // Correct the donor body's proportions in hub space. The tread
          // then spins inside the hub without stretching once per rotation.
          const hub = group(root)
          hub.name = name
          hub.userData.pivot = pivot
          if (!geo.boundingBox) geo.computeBoundingBox()
          const tread = geo.boundingBox.max.x - geo.boundingBox.min.x
          hub.userData.widthScale = treadWidth(model, pivot.z < 0) / (tread * sx)
          mesh.position.set(0, 0, 0)
          hub.add(mesh)
          if (model.asset) {
            mesh.scale.x = Math.sign(pivot.x)
            const brake = art[model.asset + '-lod0'].scene.getObjectByName('brake')
            if (!levelIndex && brake) {
              const caliper = new T.Mesh(brake.geometry, material)
              caliper.scale.x = mesh.scale.x
              hub.add(caliper)
            }
          }
          wheels.push(hub)
        }
      }
      return {
        root,
        controls,
        wheels,
        body,
        glass,
        glassOriginal: glass?.geometry,
        original: body.geometry,
        last: null,
      }
    })
    const halos = []
    for (const rear of [true, false]) {
      const sprites = new T.SpriteMaterial({
        map: glow,
        transparent: true,
        depthWrite: false,
        color: rear ? 0xff1b09 : 0xffedc9,
        blending: T.AdditiveBlending,
      })
      for (const side of [-1, 1]) {
        const sprite = new T.Sprite(sprites)
        const height = model.door
          ? rear
            ? model.tail
            : model.head
          : id === 12
            ? rear
              ? 0.849
              : 0.633
            : (rear ? tail : head)[kind]
        sprite.position.set(
          side * (model.door ? model.width * 0.36 : id === 12 ? 0.606 : 0.72),
          height,
          (rear ? 1 : -1) *
            (model.door
              ? model.length / 2 - 0.105
              : id === 12
                ? 2.21
                : length[kind] - (kind === 0 ? 0.065 : 0))
        )
        sprite.scale.set(rear ? 1.04 : 1.65, rear ? 0.51 : 1.21, 1)
        chassis.add(sprite)
        halos.push({ sprite, rear, side })
      }
    }
    const reversing = new Batch()
    for (const side of id === 12 ? [-1] : [-1, 1])
      reversing.box(
        side * (id === 12 ? 0.254 : 0.435),
        id === 12 ? 0.55 : tag.position.y + 0.028,
        id === 12 ? 2.298 : tag.position.z + 0.014,
        0.128,
        0.034,
        0.035,
        0xffffff
      )
    const white = reversing.mesh(chassis, new T.MeshBasicMaterial({ color: 0xeefaff }), false, false)
    const bars = []
    if (kind === 3) {
      for (const s of [-1, 1]) {
        const batch = new Batch()
        batch.box(0.28 * s, 1.51, 0.08, 0.53, 0.1, 0.23, 0xffffff)
        bars.push(batch.mesh(chassis, new T.MeshBasicMaterial({ color: s === 1 ? 0x146afa : 0xff181a })))
      }
    }
    const flashers = []
    if (!model.asset)
      for (const side of [-1, 1]) {
        const b = new Batch()
        const height = id === 13 ? 0.765 : tail[kind]
        const z = id >= 7 ? tag.position.z - 0.04 : length[kind] - 0.068
        for (const dir of [-1, 1]) {
          const at = dir > 0 ? height : head[kind]
          b.box(side * 0.791, at - 0.04, z * dir, 0.106, 0.031, 0.048, 0xffffff)
        }
        const mesh = b.mesh(
          chassis,
          new T.MeshBasicMaterial({ color: new T.Color(7, 1.21, 0.03) }),
          false,
          false
        )
        flashers.push({ side, mesh })
      }
    if (id === 12) dashboard = skylineCabin(levels[0], rearTexture)
    let panel
    g.rotation.order = 'YXZ'
    return {
      g,
      id,
      levels,
      update(car, time, day, distance, cockpit, occupied, rain, economy = false) {
        const pulse = (time + (car.flashOffset || 0)) % 0.79 < 0.393
        const active = car.curb || car.hazards > time || car.door > 0.05
        const blink = (side) => pulse && (active || car.indicator === side)
        uniforms.signals.value.set(+blink(-1), +blink(1))
        for (const { side, mesh } of flashers) mesh.visible = id !== 12 && distance < 53 && blink(side)
        if (car.personal && !kit && id === 0) kit = aero(chassis, scene)
        kit?.(car, time, distance < 34)
        if (cockpit && !dashboard) dashboard = instruments(chassis, rearTexture, id)
        dashboard?.(car, cockpit, time, rain)
        if (steering) {
          steering.visible = !cockpit && distance < 18
          steering.rotation.z = -car.turn * 1.12
        }
        g.position.set(car.x, car.y + 0.001, car.z)
        g.rotation.set(car.pitch, -car.h, 0)
        uniforms.cabinView.value = cockpit ? 1 : 0
        uniforms.daylight.value = day
        uniforms.cracks.value.fromArray(car.glass)
        if (kind === 0) {
          const deploy = Math.max(0, Math.min(1, (Math.abs(car.v) - 14) / 12))
          uniforms.motion.value.set(
            car.personal ? 0 : deploy * (1 - car.tail),
            0,
            Math.max(0, car.nose - 0.41),
            Math.max(0, car.tail - 0.36)
          )
          uniforms.steer.value = Math.PI - car.turn * 1.12
        } else uniforms.motion.value.set(0, 0, 0, 0)
        const [fl, fr, rl, rr] = car.hubs
        chassis.position.y = (car.ride?.heave || 0) / sy - car.axle * 0.054
        chassis.rotation.z = car.lean + (fl + rl - fr - rr) * 0.049
        chassis.rotation.x = car.suspension + (rl + rr - fl - fr) * 0.021
        pool.visible = distance > 1 && distance < 78 && occupied && car.nose < 0.65 && day < 0.84
        poolMat.opacity = (1 - day) * 0.65
        shadow.visible = !car.air
        if (car.personal) tag.material = plates[0]
        white.visible = occupied && car.v < -0.14 && distance < 42
        tag.visible = distance < 28 && !car.dents.some((d) => d.z > 1.5 && Math.abs(d.x) < 0.88)
        uniforms.coat.value.set(car.color)
        uniforms.brakes.value = car.braking ? 7.2 : occupied ? 1.65 + (1 - day) * 1.75 : 0.08
        uniforms.beams.value = occupied ? 0.55 + (1 - day) * 3 : 0
        for (const { sprite, rear, side } of halos) {
          const intensity = rear
            ? car.braking
              ? 0.83
              : (id === 12 ? 0.025 : 0.16) + (1 - day) * 0.41
            : (1 - day) * 0.68
          sprite.visible =
            occupied &&
            intensity > 0.02 &&
            distance < 65 &&
            !car.dents.some(
              (d) => (rear ? d.z > 1.35 : d.z < -1.35) && d.x * side > -0.29 && d.strength > 0.36
            )
          sprite.material.opacity = intensity
        }
        const far = distance > (mobile ? 22 : 35)
        const medium =
          levels.length === 3 && ((economy && !cockpit) || distance > (mobile ? 5 : 13)) && !car.door
        const current = levels[far ? levels.length - 1 : medium ? 1 : 0]
        for (const level of levels) level.root.visible = level === current
        const last = car.dents.at(-1) || null
        if (current.last !== last) {
          panel?.(false)
          panel = null
          updateDamage(current.body, current.original, car.dents)
          if (current.glass) updateDamage(current.glass, current.glassOriginal, car.dents)
          current.last = last
        }
        if (car.door && !panel && current === levels[0])
          panel = openPanel(current, car, model.asset ? id : base)
        if (panel) {
          panel(car.door > 0 && current === levels[0])
          if (!car.door || current !== levels[0]) panel = null
        }
        for (const wheel of current.wheels) {
          const pivot = wheel.userData.pivot
          const damage = car.hubs[(pivot.z > 0 ? 2 : 0) + (pivot.x > 0 ? 1 : 0)]
          const side = Math.sign(pivot.x)
          const front = pivot.z < 0
          const tire = car.ride?.wheels[(front ? 0 : 2) + (side > 0 ? 1 : 0)]
          const steering = tire ? -tire.steer : front ? -car.turn * 0.47 : 0
          wheel.position.copy(pivot)
          const hub = hubPosition(model, front, side)
          wheel.position.z = hub.z / sz
          wheel.position.x = hub.x / sx
          const radius = model.radius || pivot.y * sy
          wheel.position.y = (radius + (tire?.y || 0)) / sy
          wheel.position.x -= side * damage * 0.092
          wheel.position.z -= Math.sign(pivot.z) * damage * 0.137
          wheel.position.y -=
            chassis.position.y +
            chassis.rotation.z * wheel.position.x -
            chassis.rotation.x * wheel.position.z
          const size = (radius / pivot.y) * (1 - 0.096 * damage)
          wheel.scale.set(wheel.userData.widthScale, size / sy, size / sz)
          wheel.position.y -= damage * 0.029
          wheel.children[0].rotation.x = tire?.spin ?? car.wheelAngle
          wheel.rotation.set(
            0,
            steering + side * 0.16 * damage,
            -chassis.rotation.z + damage * (0.32 * side + 0.05 * Math.sin(car.wheelAngle)),
            'YZX'
          )
        }
        for (let i = 0; i < bars.length; i++) bars[i].visible = Math.floor(time * 8) % 2 === i
      },
    }
  }
}
