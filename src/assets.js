import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

function bytes(name) {
  const data = atob(BAYLINE_FILES[name])
  const array = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i++) array[i] = data.charCodeAt(i)
  delete BAYLINE_FILES[name]
  return array.buffer
}

export async function loadArt(renderer) {
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) =>
    BAYLINE_FILES[url] ? 'data:application/octet-stream;base64,' + BAYLINE_FILES[url] : url
  )
  const ktx = new KTX2Loader(manager).detectSupport(renderer).setWorkerLimit(2)
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx)
  const art = {}
  const mobile = matchMedia('(pointer:coarse)').matches
  try {
    await Promise.all(
      Object.keys(BAYLINE_FILES).map(async (file) => {
        const name = file.split('.')[0]
        if (mobile && /^(family-sedan|suv|yellow-taxi|hatchback)-lod0$/.test(name)) {
          delete BAYLINE_FILES[file]
          return
        }
        if (file.endsWith('.height')) art[name] = new Uint16Array(bytes(file))
        if (file.endsWith('.glb')) art[name] = await loader.parseAsync(bytes(file), '')
        if (file.endsWith('.jpg')) {
          const sky = await new T.TextureLoader().loadAsync('data:image/jpeg;base64,' + BAYLINE_FILES[file])
          sky.colorSpace = T.SRGBColorSpace
          sky.wrapS = T.RepeatWrapping
          if (name.endsWith('-scan')) {
            sky.wrapT = T.RepeatWrapping
            sky.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
          }
          art[name] = sky
          delete BAYLINE_FILES[file]
        }
        if (file.endsWith('.ktx2')) {
          const map = await new Promise((ok, fail) => ktx.parse(bytes(file), ok, fail))
          map.wrapS = map.wrapT = T.RepeatWrapping
          map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          art[name] = map
        }
      })
    )
    return art
  } finally {
    ktx.dispose()
  }
}
