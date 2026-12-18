import { T, V, texture, canvas } from './render.js'
import { rng } from './streets.js'

// One reusable alpha cutout per biome. Model the larger branches separately.
export function foliage(pine = false) {
  const random = rng(pine ? 145 : 276)
  const map = texture(
    canvas(512, 512, (c) => {
      function twig(x, y, angle, len, n) {
        const a = x + len * Math.sin(angle),
          b = y - len * Math.cos(angle)
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(a, b)
        c.strokeStyle = '#786452'
        c.lineWidth = n * 1.4 + 1
        c.stroke()
        if (n > 0)
          for (let k = -1; k <= 1; k++)
            twig(
              a,
              b,
              angle * 0.9 + k * 0.63 + random() * 0.46 - 0.23,
              len * (0.67 + 0.12 * random()),
              n - 1
            )
        if (n < 3)
          for (let i = 0; i < 19; i++) {
            const v = random(),
              t = angle + (i % 2 ? 1 : -1) * random() * 1.45
            const l = 5 + random() * 10
            c.fillStyle = 'hsl(68,12%,' + (44 + random() * 49) + '%)'
            c.beginPath()
            c.ellipse(
              a * v + x * (1 - v) + Math.sin(t) * l,
              b * v + y * (1 - v) - Math.cos(t) * l,
              pine ? 2 : l * 0.56,
              pine ? 21 : l,
              t,
              0,
              Math.PI * 2
            )
            c.fill()
          }
      }
      for (const k of [-1, 0, 1]) twig(256, 510, k * 0.56, 113, 5)
    })
  )
  const mat = new T.MeshLambertMaterial({ map, alphaTest: 0.29, side: T.DoubleSide, vertexColors: true })
  const breeze = { value: new T.Vector4() }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = breeze
    shader.vertexShader =
      'uniform vec4 breeze;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   vec2 away=position.xz-breeze.xy;
   transformed.xz+=uv.y*(away*max(0.,1.-length(away)*.38)*.57+
     vec2(.12,.056)*sin(position.z*.45+position.x*.28+breeze.z*1.8)*(1.+breeze.w));
   `
      )
  }
  mat.userData.breeze = breeze
  return mat
}
export function plant(trunks, leaves, a, h, r, pine, palm, bush = false) {
  const lean = V(r() - 0.5, 0, r() - 0.5).multiplyScalar(h * 0.11)
  const p = (t) =>
    a
      .clone()
      .addScaledVector(lean, t)
      .add(V(0, h * t, 0))
  if (!bush) trunks.rod(p(-0.08), p(palm ? 0.88 : 0.91), h * 0.025, h * 0.007, 0x625044, 6)
  const count = bush ? 5 : pine ? 35 : 13
  const initial = r() * 6
  for (let i = 0; i < count; i++) {
    const u = i / count,
      angle = initial + 2.4 * i
    const axis = V(Math.sin(angle), 0, Math.cos(angle))
    const height = bush ? -0.16 : palm ? 0.85 : pine ? 0.19 + u * 0.72 : 0.34 + u * 0.41
    const length =
      h * (bush ? 0.48 : pine ? 0.25 - 0.17 * u : palm ? 0.31 : 0.32 - 0.17 * u) * (0.76 + r() * 0.46)
    const root = p(height)
    const tip = root.clone().addScaledVector(axis, length)
    tip.y += h * (bush ? 0.88 : palm ? r() * 0.27 - 0.14 : pine ? 0.123 : 0.16 + r() * 0.2)
    if (!bush && i % 2 === 0) trunks.rod(root, root.clone().lerp(tip, 0.61), h * 0.009, 0.011, 0x554032, 4)
    const width = V(Math.cos(angle), r() * 0.5 - 0.25, -Math.sin(angle)).multiplyScalar(
      (bush ? 0.57 : palm ? 0.075 : pine ? 0.18 - 0.07 * u : 0.195) * h
    )
    const color = pine
      ? i % 4 === 1
        ? 0xcfdee3
        : 0x426656
      : palm
        ? 0x79983f
        : bush
          ? 0x879d40
          : [0x466c34, 0x5c8335, 0x779638, 0x94ac4d][Math.floor(4 * u)]
    leaves.face(
      root.clone().sub(width),
      root.clone().add(width),
      tip.clone().add(width),
      tip.clone().sub(width),
      color
    )
  }
}
