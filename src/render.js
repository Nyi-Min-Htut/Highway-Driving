import * as T from 'three'
import { specs } from './fleet.js'
import { TAU, rng } from './streets.js'
export { T }
export const V = (x, y, z) => new T.Vector3(x, y, z)
export function canvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  return c
}
export function texture(c, repeat = false) {
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
export const paint = new T.MeshLambertMaterial({ vertexColors: true })
export const lit = new T.MeshBasicMaterial({ vertexColors: true })
export const glossy = new T.MeshPhongMaterial({ vertexColors: true, shininess: 38, specular: 0x626474 })
const colors = new Map()
function rgb(c) {
  if (c.isColor) return c
  if (!colors.has(c)) colors.set(c, new T.Color(c))
  return colors.get(c)
}
const e1 = V(),
  e2 = V()
export class Batch {
  constructor() {
    this.p = []
    this.n = []
    this.c = []
    this.t = []
    this.i = []
  }
  face(a, b, c, d, col, u = 1, v = 1) {
    const normal = e1.subVectors(b, a).cross(e2.subVectors(c, a)).normalize(),
      color = rgb(col),
      k = this.p.length / 3
    this.i.push(k, k + 1, k + 2)
    if (d) this.i.push(k, k + 2, k + 3)
    this.t.push(0, 0, u, 0, u, v)
    if (d) this.t.push(0, v)
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      this.p.push(p.x, p.y, p.z)
      this.n.push(normal.x, normal.y, normal.z)
      this.c.push(color.r, color.g, color.b)
    }
  }
  box(x, y, z, w, h, l, c, rot = 0) {
    const co = Math.cos(rot),
      s = Math.sin(rot)
    const at = (i, j, k) =>
      V(x + (i * w * co + k * l * s) / 2, y + (j * h) / 2, z + (k * l * co - i * w * s) / 2)
    const a = at(-1, -1, 1),
      b = at(1, -1, 1),
      d = at(-1, 1, 1),
      e = at(1, 1, 1),
      f = at(-1, -1, -1),
      g = at(1, -1, -1),
      j = at(-1, 1, -1),
      k = at(1, 1, -1)
    this.face(a, b, e, d, c)
    this.face(g, f, j, k, c)
    this.face(b, g, k, e, c)
    this.face(f, a, d, j, c)
    this.face(d, e, k, j, c)
    this.face(f, g, b, a, c)
  }
  flat(x, y, z, w, l, c, u = 1, v = 1) {
    this.face(
      V(x - w / 2, y, z + l / 2),
      V(x + w / 2, y, z + l / 2),
      V(x + w / 2, y, z - l / 2),
      V(x - w / 2, y, z - l / 2),
      c,
      u,
      v
    )
  }
  rod(a, b, r, rt, c, n = 7, caps = false) {
    const axis = b.clone().sub(a).normalize()
    const side = axis
      .clone()
      .cross(Math.abs(axis.y) > 0.95 ? V(0, 0, 1) : V(0, 1, 0))
      .normalize()
    const up = axis.clone().cross(side)
    let last = a.clone().addScaledVector(side, r),
      top = b.clone().addScaledVector(side, rt)
    for (let i = 1; i <= n; i++) {
      const dir = side
        .clone()
        .multiplyScalar(Math.cos((i * TAU) / n))
        .addScaledVector(up, Math.sin((i * TAU) / n))
      const u = a.clone().addScaledVector(dir, r),
        v = b.clone().addScaledVector(dir, rt)
      this.face(last, u, v, top, c)
      if (caps) {
        this.face(b, top, v, null, c)
        this.face(a, u, last, null, c)
      }
      last = u
      top = v
    }
  }
  mesh(parent, material = paint, cast = true, receive = true) {
    if (!this.i.length) return
    const geo = new T.BufferGeometry()
    for (const [name, data, size] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['color', this.c, 3],
      ['uv', this.t, 2],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(data, size))
    geo.setIndex(this.i)
    geo.computeBoundingSphere()
    const obj = new T.Mesh(geo, material)
    obj.castShadow = cast
    obj.receiveShadow = receive
    parent.add(obj)
    return obj
  }
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
const blobMat = new T.MeshBasicMaterial({
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  map: texture(
    canvas(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, '#080a15')
      g.addColorStop(0.52, '#080a15d0')
      g.addColorStop(1, '#080a1500')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    })
  ),
})
const unitPlane = new T.PlaneGeometry(1, 1)
export function blob(parent, w, l) {
  const m = new T.Mesh(unitPlane, blobMat)
  m.rotation.x = -Math.PI / 2
  m.scale.set(w, l, 1)
  m.position.y = 0.061
  parent.add(m)
  return m
}
export function noiseTexture(seed = 7) {
  const rand = rng(seed)
  return texture(
    canvas(512, 512, (ctx, w, h) => {
      const im = ctx.createImageData(w, h)
      for (let i = 0; i < im.data.length; i += 4) {
        const v = 210 + rand() * 44
        im.data[i] = im.data[i + 1] = im.data[i + 2] = v
        im.data[i + 3] = 255
      }
      ctx.putImageData(im, 0, 0)
    }),
    true
  )
}
const skyFrag = `
varying vec3 vDir;
uniform float day;
uniform float rain;
uniform float hour;
uniform sampler2D sunset;
uniform sampler2D midnight;
void main(){
  vec3 d=normalize(vDir);
  float angle=atan(d.x,-d.z)/6.283185;
  float y=asin(clamp(d.y,0.,1.))/3.141593;
  vec3 late=texture2D(sunset,vec2(angle+.887,.516+y*.91)).rgb;
  vec3 night=texture2D(midnight,vec2(angle+.624,.506+y)).rgb;
  float noon=hour<0.?0.:max(0.,cos((hour-12.)*.262));
  vec3 solar=hour<0.?vec3(.43,.184,-1.):vec3(.46*sin((hour-12.)*.262),cos((hour-12.)*.262)*.99+.09,-1.);
  float sun=max(0.,dot(d,normalize(solar)));
  late=mix(late,late*vec3(.43,.78,1.1)+vec3(.035,.165,.32),noon);
  late=mix(late*1.36,vec3(.98,.65,.41),.44*exp(-y*16.));
  late+=vec3(1.,.59,.23)*(.5*pow(sun,13.)+1.8*pow(sun,130.)+3.8*pow(sun,1200.));
  late+=vec3(12.,9.,5.)*smoothstep(.99977,.99988,sun);
  vec3 col=mix(night*1.5+vec3(.006,.016,.04),late,day);
  vec3 horizon=mix(vec3(.037,.057,.099),vec3(.83,.63,.46),day);
  vec3 overcast = mix(vec3(.022,.035,.061),vec3(.32,.40,.49),day);
  vec3 clouds = overcast * (.57 + .49*late.b) * (1.-.49*d.y);
  gl_FragColor = vec4(mix(mix(horizon,col,smoothstep(-.02,.075,d.y)),clouds,rain),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// Work in linear light until the final frame. Mip levels give small, stable
// glow kernels for the sun, headlamps and signs without a chain of blur passes.
function filmPass(target) {
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { frame: { value: target.texture }, daylight: { value: 1 } },
    vertexShader: `varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform sampler2D frame;
      uniform float daylight;
      varying vec2 st;
      void main(){
        vec3 color=texture2D(frame,st).rgb;
        vec3 glow=textureLod(frame,st,3.2).rgb*.45+textureLod(frame,st,5.4).rgb*.55;
        color+=max(glow-.33,vec3(0.))*.19;
        color+=glow*(.06-.035*daylight);
        vec2 q=st-.5;
        color*=1.1-.6*dot(q,q);
        float luma=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(luma),color,.88);
        color=color*(2.2*color+.15)/(color*(2.1*color+.85)+.16);
        color+=vec3(.003,.008,.014)*clamp(1.-luma*2.,0.,1.);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
        gl_FragColor.rgb+=(grain-.5)*.019;
      }`,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  screen.frustumCulled = false
  const camera = new T.Camera()
  return (renderer, day) => {
    material.uniforms.daylight.value = day
    renderer.setRenderTarget(null)
    renderer.render(screen, camera)
  }
}

export function createRenderer(lightweight, initialScale = 1) {
  const renderer = new T.WebGLRenderer({
    powerPreference: 'high-performance',
    canvas: document.querySelector('#scene'),
  })
  if (lightweight) {
    renderer.toneMapping = T.ReinhardToneMapping
    renderer.toneMappingExposure = 1.15
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.075, 1120)
  camera.layers.enable(1)
  camera.layers.enable(2)
  const mirror = new T.PerspectiveCamera()
  const hdr = !lightweight && renderer.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  // Render directly into the canvas on smaller GPUs. Avoid HDR mipmaps and a full-screen pass.
  const frame = lightweight
    ? null
    : new T.WebGLRenderTarget(1, 1, {
        type,
        generateMipmaps: true,
        minFilter: T.LinearMipMapLinearFilter,
        samples: lightweight ? 0 : 2,
      })
  const reflected = new T.WebGLRenderTarget(1, 1, { type })
  const roadView = {
    reflection: { value: reflected.texture },
    resolution: { value: new T.Vector2() },
    reflectStrength: { value: 1 },
    wetness: { value: 0 },
  }
  const cube = new T.WebGLCubeRenderTarget(lightweight ? 64 : 256, { type })
  const probe = new T.CubeCamera(0.22, 1100, cube)
  const vehicles = group(scene)
  let face = 0,
    lastX = Infinity,
    lastZ = Infinity,
    lastLight = -1
  const rearCam = new T.PerspectiveCamera(27, 3.34, 0.1, 1120)
  const rearView = new T.WebGLRenderTarget(lightweight ? 240 : 480, lightweight ? 72 : 144, { type })
  rearCam.layers.enable(1)
  const finish = frame && filmPass(frame)
  scene.fog = new T.FogExp2(0xe6c5a7, 0.00445)
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const sky = new T.Mesh(
    new T.SphereGeometry(945, 42, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        day: { value: 1 },
        rain: { value: 0 },
        hour: { value: -1 },
        sunset: { value: null },
        midnight: { value: null },
      },
      vertexShader:
        'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: skyFrag,
    })
  )
  sky.renderOrder = -5
  scene.add(sky)
  const sun = new T.DirectionalLight(0xffc788, 3.4),
    hemi = new T.HemisphereLight(0xd2e2ff, 0x998578, 1.41)
  scene.add(hemi, sun, sun.target)
  sun.castShadow = true
  const sh = sun.shadow
  sh.mapSize.setScalar(lightweight ? 1024 : 2048)
  Object.assign(sh.camera, { left: -37, right: 37, bottom: -37, top: 37, near: 0.5, far: 285 })
  sh.normalBias = 0.021
  sh.bias = -0.00012
  let scale = initialScale
  let drawCount = 0,
    lastCockpit = false
  function resize(value = scale) {
    scale = value
    renderer.shadowMap.enabled = scale > 0.7
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    const ratio =
      Math.min(
        lightweight ? 1.25 : 1.6,
        devicePixelRatio,
        Math.sqrt((lightweight ? 920000 : 2200000) / (w * h))
      ) * scale
    if (
      camera.aspect === w / h &&
      renderer.domElement.width === Math.floor(w * ratio) &&
      renderer.domElement.height === Math.floor(h * ratio)
    )
      return
    renderer.setDrawingBufferSize(w, h, ratio)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const size = renderer.getDrawingBufferSize(roadView.resolution.value)
    frame?.setSize(size.x, size.y)
    reflected.setSize(Math.max(1, Math.floor(size.x * 0.4)), Math.max(1, Math.floor(size.y * 0.4)))
  }
  resize()
  window.addEventListener('resize', () => resize())
  const haze = new T.Color(0xe8cba9),
    dark = new T.Color(0x344362),
    sunlit = new T.Color(0xffc083),
    moon = new T.Color(0xadcaff)
  const storm = new T.Color(0x8fa7bd)
  function light(p, day, rain = 0) {
    roadView.wetness.value = rain
    sky.material.uniforms.rain.value = rain
    scene.fog.density = (lightweight && scale <= 0.7 ? 0.008 : 0.00425) + 0.0031 * rain
    sky.material.uniforms.day.value = day
    scene.fog.color
      .copy(dark)
      .lerp(haze, day)
      .lerp(storm, rain * day)
    scene.environmentIntensity = (0.23 + day * 0.83) * (1 - 0.44 * rain)
    const x = Math.round(p.x),
      z = Math.round(p.z)
    sun.position.set(x + 49, 44, z - 112)
    sun.target.position.set(x, 0, z)
    hemi.intensity = 0.54 + day * 0.85
    sun.intensity = (0.52 + day * 3.34) * (1 - 0.69 * rain)
    sun.color.copy(moon).lerp(sunlit, day * (1 - 0.81 * rain))
  }

  // Filter an initial environment for diffuse lighting and rough metal.
  function prepare(art, p) {
    sky.material.uniforms.sunset.value = art['golden-hour']
    sky.material.uniforms.midnight.value = art['moonlit-night']
    probe.position.set(p.x, 1.55, p.z)
    sky.position.copy(probe.position)
    light(p, 1)
    probe.update(renderer, scene)
    const pmrem = new T.PMREMGenerator(renderer)
    scene.environment = pmrem.fromCubemap(cube.texture).texture
    pmrem.dispose()
  }

  function draw(p, day, rain, cockpit, trip) {
    drawCount++
    const y = trip?.place?.y || 0
    const cloud = trip?.sky === 2 ? 0.48 : trip?.sky === 6 ? 0.72 : rain
    light(p, day, cloud)
    sky.material.uniforms.hour.value = trip ? trip.clock : -1
    roadView.wetness.value = rain
    if (trip) {
      const noon = Math.max(0, Math.cos(((trip.clock - 12) * Math.PI) / 12))
      sun.position.y = y + 23 + noon * 95
      sun.position.x = p.x + 50 * Math.sin(((trip.clock - 12) * Math.PI) / 12)
      sun.color.lerp(new T.Color(0xfff4ea), noon)
      scene.fog.color.lerp(new T.Color(0xb6d6ed), noon * (1 - cloud))
      sun.target.position.y = y
      if (trip.sky === 6) scene.fog.density = 0.019
      if (trip.sky === 5) scene.fog.density = 0.009
      if (trip.flash) hemi.intensity = 4
      if (trip.cover) {
        hemi.intensity = 0.36
        sun.intensity = 0.12
      }
    }
    // Mirror the camera across the asphalt. Layer 1 contains the road itself
    // and must never sample the reflection buffer while writing it.
    roadView.reflectStrength.value = scale > 0.7 ? 1 : 0
    if (roadView.reflectStrength.value && (!lightweight || drawCount % 2 === 1)) {
      mirror.projectionMatrix.copy(camera.projectionMatrix)
      mirror.position.copy(camera.position)
      mirror.position.y = 2 * y + 0.018 - camera.position.y
      mirror.rotation.set(-camera.rotation.x, camera.rotation.y, -camera.rotation.z, 'YXZ')
      sky.position.copy(mirror.position)
      renderer.setRenderTarget(reflected)
      renderer.render(scene, mirror)
      renderer.shadowMap.autoUpdate = false
    }
    // Refresh the sharp paint reflection a face at a time. Hide all materials
    // sampling this cube during the capture to prevent framebuffer feedback.
    if (
      face ||
      (scale > 0.7 &&
        (Math.hypot(p.x - lastX, p.z - lastZ) > 1.6 || Math.abs(day - 0.45 * rain - lastLight) > 0.12))
    ) {
      if (!face) {
        lastX = p.x
        lastZ = p.z
        lastLight = day - 0.45 * rain
        probe.position.set(p.x, y + 1.44, p.z)
        probe.updateMatrixWorld(true)
      }
      vehicles.visible = false
      sky.position.copy(probe.position)
      renderer.setRenderTarget(cube, face)
      renderer.render(scene, probe.children[face])
      vehicles.visible = true
      face = (face + 1) % 6
    }
    if (cockpit && (!lightweight || !lastCockpit || drawCount % 3 === 0)) {
      const back = specs[p.kind].length / 2 + 0.27
      rearCam.position.set(p.x - back * Math.sin(p.h), 1.32 + p.y, p.z + back * Math.cos(p.h))
      rearCam.rotation.set(-0.061, Math.PI - p.h, 0, 'YXZ')
      renderer.setRenderTarget(rearView)
      roadView.reflectStrength.value = 0
      sky.position.copy(rearCam.position)
      renderer.render(scene, rearCam)
      roadView.reflectStrength.value = scale > 0.7 ? 1 : 0
    }
    sky.position.copy(camera.position)
    lastCockpit = cockpit
    renderer.setRenderTarget(frame)
    renderer.render(scene, camera)
    renderer.shadowMap.autoUpdate = true
    if (finish) finish(renderer, day)
  }
  return {
    scene,
    camera,
    renderer,
    draw,
    resize,
    prepare,
    roadView,
    vehicles,
    streetCube: cube.texture,
    rearTexture: rearView.texture,
  }
}
