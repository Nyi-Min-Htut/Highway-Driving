import { T, V, Batch, group } from './render.js'

// Use bind coordinates for detail that follows the skin through all poses.
export function wardrobe(material, bones, rival) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 bindPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    bindPos=position;`
      )
    shader.fragmentShader =
      'varying vec3 bindPos;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    float x=abs(bindPos.x),y=bindPos.y,z=bindPos.z;
    if(y>1.52||x>.27&&y<.96){
      float beard=smoothstep(1.57,1.595,y)*(1.-smoothstep(1.61+.52*x,1.635+.6*x,y));
      float lip=smoothstep(1.633,1.643,y)*(1.-smoothstep(1.644,1.651,y))*(1.-smoothstep(.019,.038,x));
      beard=max(beard,lip*.59)*smoothstep(.008,.049,z)*(1.-smoothstep(.064,.078,x));
      float stubble=fract(sin(dot(floor(bindPos.xy*1180.),vec2(11.77,9.49)))*1728.);
      float hair=smoothstep(1.748+.015*cos(43.*x),1.78,y);
      diffuseColor.rgb*=vec3(.71,.56,.47)*(1.-beard*(.37+.15*stubble))*(1.-hair*.72);
    }else if(y>.978){
      float seam=sin(y*138.+3.4*sin(z*31.+bindPos.x*18.));
      float fabric=sin(y*1450.+x*100.)*cos(x*1008.+z*1105.);
      diffuseColor.rgb*=.79+.041*seam+.069*fabric;
    }
    `
      )
  }
  aviators(group(bones.head, 0, 0.046, 0.032), rival)
  const watch = new Batch()
  watch.rod(V(-0.007, 0.03, 0), V(-0.014, 0.063, -0.011), 0.046, 0.046, 0x221914, 18, true)
  watch.rod(V(0.029, 0.045, -0.005), V(0.039, 0.045, -0.005), 0.023, 0.023, 0xb9854f, 20, true)
  watch.rod(V(0.039, 0.045, -0.005), V(0.04, 0.045, -0.005), 0.02, 0.02, 0x121922, 20, true)
  watch.mesh(bones.wrist1)
}

// The glasses follow the head bone, including the idle and greeting clips.
export function aviators(head, rival) {
  const frame = new Batch()
  const lensMaterial = new T.MeshStandardMaterial({
    color: rival ? 0x131211 : 0x251e18,
    roughness: 0.13,
    metalness: 0.59,
  })
  const metal = 0x836a44
  const lens = new T.SphereGeometry(1, 24, 16)
  for (const side of [-1, 1]) {
    const m = new T.Mesh(lens, lensMaterial)
    m.scale.set(0.0305, 0.021, 0.005)
    m.position.set(0.036 * side, 0.049, 0.097)
    m.rotation.y = side * 0.14
    head.add(m)
    const rim = (a) =>
      V(side * (0.036 + 0.0305 * Math.cos(a)), 0.049 + 0.021 * Math.sin(a), 0.098 - 0.0045 * Math.cos(a))
    for (let j = 0; j < 28; j++)
      frame.rod(rim((j * Math.PI) / 14), rim(((j + 1) * Math.PI) / 14), 0.0017, 0.0017, metal, 5)
    frame.rod(V(side * 0.066, 0.052, 0.094), V(side * 0.079, 0.057, -0.019), 0.0026, 0.0029, 0x201b19)
  }
  frame.rod(V(-0.01, 0.062, 0.104), V(0.01, 0.062, 0.104), 0.002, 0.002, metal, 6)
  frame.rod(V(-0.015, 0.067, 0.102), V(0.015, 0.067, 0.102), 0.0014, 0.0014, metal, 6)
  frame.mesh(head)
}
