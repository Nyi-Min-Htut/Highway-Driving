import { T, texture, canvas } from './render.js'
import { rng } from './streets.js'

export function wetAsphalt(art, roadView, highway = false) {
  const road = new T.MeshPhongMaterial({
    map: highway ? art['road-scan'] : art['asphalt-color'],
    normalMap: art['asphalt-normal'],
    normalScale: new T.Vector2(0.56, 0.56),
    color: 0xc5c3bf,
    shininess: 29,
    specular: 0x474541,
  })
  if (highway) road.defines = { USE_UV: '' }
  road.customProgramCacheKey = () => (highway ? 'highway' : 'city')
  road.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, roadView)
    shader.vertexShader =
      'varying vec2 street;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      street=position.xz;
    `
      )
    if (highway) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vMapUv=position.xz*.154;
        vNormalMapUv=position.xz*.224;
      `
      )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
        vec3 fine=texture2D(map,vMapUv.yx*2.1).rgb;
        diffuseColor.rgb*=clamp(.75+fine*3.3,.72,1.65);
      `
        )
        .replace(
          '#include <specularmap_fragment>',
          `#include <specularmap_fragment>
        specularStrength*=mix(.25+patches(street*.66)*.52,1.,wetness);
      `
        )
    }
    shader.fragmentShader =
      `
      varying vec2 street;
      uniform sampler2D reflection;
      uniform vec2 resolution;
      uniform float reflectStrength;
      uniform float wetness;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float patches(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 cells=abs(mod(street+40.,80.)-40.);
      float across=${highway ? 'abs(vUv.x*6.-9.)' : 'min(cells.x,cells.y)'};
      float lane=abs(mod(across,4.)-2.);
      float wheelpath=1.-smoothstep(.08,.46,abs(lane-.84));
      if (reflectStrength < .01) {
        ${highway ? 'if(vColor.r<.04){if(wetness<=.18)discard;outgoingLight*=2.5;}' : ''}
        outgoingLight*=.98-.16*wheelpath-.24*wetness;
      } else {
      float wet=patches(street*.38)*.55+patches(street*.97)*.29+patches(street*3.4)*.16;
      float pools=smoothstep(.54,.69,wet+wetness*.146-.09*wheelpath+.1*smoothstep(7.,9.,across));
      ${highway ? 'if(vColor.r<.04){if(wetness<=.18)discard;pools=1.;outgoingLight*=2.5;}' : ''}
      vec2 smear=texture2D(normalMap,vNormalMapUv*.42).xy-.5;
      vec2 coord=gl_FragCoord.xy/resolution;
      coord.y=1.-coord.y;
      coord+=smear*vec2(.078,.27)*(1.05-.97*pools);
      vec3 mirrored=texture2D(reflection,clamp(coord,.001,.999)).rgb;
      float grazing=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),3.);
      float shine=${highway ? '(.055+.945*wetness)*' : ''}(.013+.135*grazing+.305*pools+wetness*(.036+.16*grazing))*reflectStrength;
      outgoingLight*=.85+.31*patches(street*.15)-.18*wheelpath-.25*pools-.11*wetness;
      outgoingLight=mix(outgoingLight,mirrored,shine);
      }
      #include <opaque_fragment>
    `
      )
  }
  return road
}

export function palmMaterial() {
  const random = rng(3124)
  const map = texture(
    canvas(512, 256, (c) => {
      const spine = c.createLinearGradient(0, 0, 512, 0)
      spine.addColorStop(0, '#5f593b')
      spine.addColorStop(0.5, '#bab36e')
      spine.addColorStop(1, '#dad284')
      c.strokeStyle = spine
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(0, 128)
      c.lineTo(512, 128)
      c.stroke()
      for (const side of [-1, 1])
        for (let j = 0; j < 52; j++) {
          const x = j * 9.4 + random() * 5
          const height =
            side * (0.76 + random() * 0.24) * (25 + 101 * Math.sin(((j + 3) * Math.PI) / 56) ** 0.57)
          const end = Math.min(512, x + 45 + 26 * random())
          const light = 54 + random() * 38
          c.fillStyle = 'hsl(' + (50 + random() * 28) + ',31%,' + light + '%)'
          c.beginPath()
          c.moveTo(x, 128)
          c.quadraticCurveTo(x + 17, 128 + height * 0.54, end, 128 + height)
          c.quadraticCurveTo(x + 32, 128 + height * 0.43, x + 10, 128)
          c.fill()
        }
    })
  )
  return new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, alphaTest: 0.38 })
}

export function shopWindows() {
  const random = rng(712)
  const map = texture(
    canvas(1024, 256, (c) => {
      for (let i = 0; i < 4; i++) {
        c.save()
        c.translate(i * 256, 0)
        const glass = c.createLinearGradient(0, 0, 0, 256)
        glass.addColorStop(0, '#111917')
        glass.addColorStop(0.28, '#384d57')
        glass.addColorStop(0.52, '#202e33')
        glass.addColorStop(1, '#455253')
        c.fillStyle = glass
        c.fillRect(0, 0, 256, 256)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = '#191c22'
          c.fillRect(24, 97 + j * 22, 207, 6)
          for (let k = 0; k < 17; k++) {
            c.fillStyle = ['#96634b', '#726055', '#374048', '#b7986b'][Math.floor(random() * 4)]
            c.fillRect(24 + k * 12.5, 97 + j * 22, 6 + random() * 4, -random() * 16)
          }
        }
        for (let j = 0; j < 4; j++) {
          c.fillStyle = '#ffdb91'
          c.fillRect(18 + j * 62, 48, 34, 3)
          c.fillRect(30 + j * 62, 57, 11, 2)
        }
        c.fillStyle = '#88c2ce30'
        c.fillRect(0, 59, 256, 67)
        c.fillStyle = '#1f272b'
        for (let j = 0; j <= 4; j++) c.fillRect(j * 64 - 2, 0, 5, 256)
        for (const j of [0, 62, 221, 249]) c.fillRect(0, j, 256, 7)
        c.fillStyle = '#0f1417'
        c.fillRect(92, 63, 72, 185)
        c.fillStyle = '#34454b'
        c.fillRect(97, 68, 29, 173)
        c.fillRect(130, 68, 29, 173)
        c.fillStyle = '#e0bb7c'
        for (let x of [121, 133]) c.fillRect(x, 139, 2, 35)
        c.restore()
      }
    }),
    true
  )
  return new T.MeshPhongMaterial({ map, emissiveMap: map, shininess: 58, specular: 0x414457 })
}
