import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export function bytes(name) {
  if (Uint8Array.fromBase64) {
    const array = Uint8Array.fromBase64(BAYLINE_FILES[name])
    delete BAYLINE_FILES[name]
    return array.buffer
  }
  const data = atob(BAYLINE_FILES[name])
  const array = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i++) array[i] = data.charCodeAt(i)
  delete BAYLINE_FILES[name]
  return array.buffer
}

export async function loadArt(renderer, lightweight) {
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) =>
    BAYLINE_FILES[url] ? 'data:application/octet-stream;base64,' + BAYLINE_FILES[url] : url
  )
  const ktx = new KTX2Loader(manager).detectSupport(renderer).setWorkerLimit(lightweight ? 1 : 2)
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx)
  const art = {}
  const files = Object.keys(BAYLINE_FILES).values()
  // Share a queue so only a few decoded buffers and model parsers coexist.
  async function loadNext() {
    for (const file of files) {
      const name = file.split('.')[0]
      if (lightweight && /^(family-sedan|suv|yellow-taxi|hatchback)-lod0$/.test(name)) {
        delete BAYLINE_FILES[file]
        continue
      }
      if (file.endsWith('.height')) art[name] = new Uint16Array(bytes(file))
      if (file.endsWith('.glb')) {
        const asset = await loader.parseAsync(bytes(file), '')
        // A single refractive prop forces Three to redraw the entire opaque scene.
        if (lightweight) {
          asset.scene.traverse((node) => {
            const mat = node.material
            if (!(mat?.transmission > 0)) return
            mat.opacity *= 1 - 0.75 * mat.transmission
            mat.transmission = 0
            mat.transparent = true
            mat.depthWrite = false
            mat.forceSinglePass = true
          })
        }
        art[name] = asset
      }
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
    }
  }
  try {
    await Promise.all(Array.from({ length: lightweight ? 2 : 5 }, loadNext))
    return art
  } finally {
    ktx.dispose()
    delete BAYLINE_FILES['basis_transcoder.js']
    delete BAYLINE_FILES['basis_transcoder.wasm']
  }
}
