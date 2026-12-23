import { enableOfflinePlay } from './mobile.js'
import { convoy } from './convoy.js'
import { attempt } from './melee.js'
import { highway } from './highway.js'
import { locate } from './tour.js'
import { planner, startTrip, journeyHUD } from './itinerary.js'
import { consoleOffset } from './cluster.js'
import { specs } from './fleet.js'
import { collection } from './showroom.js'
import { seated, cabins } from './access.js'
import { actor } from './actor.js'
import { startLedger, trace, fire, toggleSidearm, reload, targetRival } from './ledger.js'
import { makeEncounter } from './streetlife.js'
import { T, createRenderer } from './render.js'
import { makeCity } from './city.js'
import { vehicleFactory } from './models.js'
import { distantCrowd, person } from './people.js'
import { loadArt } from './assets.js'
import { Game, defaultSave, colors } from './sim.js'
import { garageSites, angle, approach, dist, clamp, offset } from './streets.js'
import { setupUI, updateHUD, menu, mapClick, $ } from './ui.js'
import { AudioMix } from './audio.js'
import { makeEffects } from './effects.js'

const storage = 'bayline.save.v1'
function load() {
  try {
    return { ...defaultSave(), ...JSON.parse(localStorage.getItem(storage)) }
  } catch {
    return defaultSave()
  }
}
const keymap = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'fast',
  ShiftRight: 'fast',
  Space: 'brake',
  KeyZ: 'shoot',
  KeyB: 'look',
}
const actions = {
  Digit1: 'punch',
  Digit2: 'kick',
  Digit3: 'block',
  Digit4: 'dodge',
  KeyL: 'collection',
  KeyY: 'tour',
  KeyO: 'wipe',
  KeyE: 'weapon',
  KeyK: 'ledger',
  KeyX: 'reload',
  KeyF: 'interact',
  KeyM: 'map',
  Escape: 'pause',
  KeyP: 'pause',
  KeyH: 'horn',
  KeyR: 'recover',
  KeyG: 'garage',
  KeyC: 'camera',
  KeyQ: 'radio',
  KeyT: 'time',
  KeyN: 'rain',
  KeyJ: 'jobs',
  KeyV: 'mute',
  KeyI: 'showcase',
  KeyU: 'cinematic',
}
async function run() {
  enableOfflinePlay()
  const mobile = matchMedia('(pointer:coarse)').matches
  const lightweight = mobile || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4
  const nativeQuality = lightweight ? 0.62 : 1
  const tripQuality = [lightweight ? 0.5 : 0.62, Math.min(nativeQuality, 0.82), 1]
  await Promise.all(
    ['16px Script', '700 16px Cond', '800 16px Barlow', '16px Race', '600 16px Barlow'].map((f) =>
      document.fonts.load(f)
    )
  )
  const {
    scene,
    camera,
    draw,
    renderer,
    resize,
    prepare,
    roadView,
    vehicles: fleet,
    streetCube,
    rearTexture,
  } = createRenderer(lightweight, nativeQuality)
  const art = await loadArt(renderer, lightweight)
  const carMesh = vehicleFactory(art, streetCube, rearTexture, lightweight)
  const city = makeCity(scene, art, roadView),
    effects = makeEffects(scene),
    audio = new AudioMix()
  let keys = {},
    mode = '',
    view = 0,
    pitch = 0,
    pan = 0,
    cam = 0,
    shopping = false,
    showcase = false,
    zoom = 1,
    drag = null,
    orbitTime = 0,
    cameraReach = 1
  let tip = 1,
    started = false,
    slow = 0,
    smooth = 0,
    quality = nativeQuality
  const game = new Game(city.solids, load(), (name) => {
    if (name === 'save') {
      try {
        localStorage.setItem(storage, JSON.stringify(game.save))
      } catch {
        game.announce('Storage unavailable', 'Progress lasts for this session')
      }
    } else if (name === 'frameDoor') {
      cam = 0
      pitch = pan = 0
    } else if (name === 'camera') {
      view = game.player.h
      pan = 0
      pitch = 0
      cam = 0
    } else audio.play(name, game.car?.kind)
  })
  city.update(0, game.player, game.day)
  prepare(art, game.player)
  const scenery = highway(scene, art, roadView)
  const drawPeers = convoy(game, carMesh, fleet)
  const hero = person(scene, art)
  const guards = [actor(scene, art, 'rival', 1), actor(scene, art, 'rival', 2)]
  const encounter = makeEncounter(scene, art, hero, guards)
  const crowd = lightweight ? distantCrowd(scene, game.people.length + game.cars.length) : null
  const people = []
  const vehicles = new Map()
  const shop = collection(game),
    personalModels = new Map()
  const drivers = new Map()
  function driverFor(p) {
    if (!drivers.has(p)) drivers.set(p, actor(fleet, art, 'pedestrian', p.look))
    return drivers.get(p)
  }
  setupUI()
  function open(next) {
    keys = {}
    drag = null
    mode = next
    $('hud').hidden = !!mode || game.cinematic
    menu(mode, game, audio, view)
    audio.update(game, !!mode)
  }
  function act(name, input) {
    audio.start()
    if (shopping) {
      if (name === 'previousCar' || name === 'nextCar') {
        shop.browse(name === 'nextCar' ? 1 : -1)
        frame(0)
        return
      }
      if (name === 'chooseCar' && !shop.drive()) return
      if (!['leaveCollection', 'chooseCar', 'collection', 'pause', 'showcase'].includes(name)) return
      shopping = showcase = false
      $('collection').hidden = true
      $('hud').hidden = game.cinematic
      keys = {}
      drag = null
      view = game.player.h
      pitch = pan = cam = 0
      frame(0)
      return
    }
    if (name === 'tour' && !game.access) {
      showcase = false
      open('tour')
      planner(game)
      return
    }
    if (mode === 'tour' && (name === 'depart' || name === 'applyTour')) {
      if (startTrip(game, name === 'applyTour')) {
        if (name === 'depart') {
          tip = 0
          cam = [1, 1, 0, 0, 3, 0, 0, 0][game.trip.mood]
          if (game.trip.mood === 0) audio.channel = 3
        }
        quality = tripQuality[game.trip.quality]
        slow = smooth = 0
        resize(quality)
        open('')
        frame(0.01)
      }
      return
    }
    if (
      !mode &&
      game.car?.kind === 12 &&
      game.trip?.mood === 6 &&
      ['lowerGear', 'raiseGear'].includes(name)
    ) {
      game.car.requestGear = name === 'lowerGear' ? -1 : 1
      return
    }
    if (name === 'wipe') {
      game.wipe = ((game.wipe || 0) + 1) % 5
      return
    }
    if (mode === 'tour' && name !== 'jobs') {
      if (name === 'pause' || name === 'close') open('')
      return
    }
    if (name === 'collection' && !game.resetTime && !game.access) {
      if (mode) open('')
      if (!shop.begin()) return
      shopping = showcase = true
      keys = {}
      drag = null
      zoom = 1
      pan = 2.37
      pitch = 0.067
      $('hud').hidden = true
      $('collection').hidden = false
      frame(0)
      return
    }
    if (showcase) {
      showcase = false
      keys = {}
      drag = null
      $('hud').hidden = game.cinematic
      pan = 0
      pitch = 0
      if (['showcase', 'pause', 'cinematic'].includes(name)) return
    } else if (name === 'showcase' && !mode && !game.access && game.car && !game.resetTime) {
      showcase = true
      keys = {}
      zoom = 1
      pan = -0.93
      pitch = 0.055
      orbitTime = 0
      $('hud').hidden = true
      audio.update(game, true)
      return
    }
    if (name === 'close' || (name === 'pause' && mode && input !== 'pauseMenu')) {
      open('')
      return
    }
    if (name === 'pause') {
      open('pause')
      return
    }
    if (name === 'map' && game.trip?.place) {
      open('tour')
      planner(game)
      return
    }
    if (name === 'map') {
      open(mode === 'map' ? '' : 'map')
      return
    }
    if (mode === 'map') {
      if (name === 'clearGPS') {
        game.setGPS(null)
        open('')
      }
      if (name === 'garageGPS') {
        game.setGPS([...garageSites].sort((a, b) => dist(a, game.player) - dist(b, game.player))[0])
        open('')
      }
      return
    }
    if (mode === 'garage') {
      if (['fix', 'engine', 'armor', 'paint'].includes(name)) {
        if (name === 'paint' && game.car.color === colors[Number(input.dataset.index)]) return
        const done = game.purchase(name, Number(input?.dataset?.index))
        $('purchase').textContent = done
          ? 'Purchase applied'
          : done === false
            ? 'Not enough cash'
            : 'Already at maximum'
        menu(mode, game, audio, view)
      } else if (name === 'garage') open('')
      return
    }
    if (name === 'time') {
      if (game.trip) game.trip.clock = game.night ? 9 : 22
      game.night = !game.night
      game.announce(game.night ? 'Nightfall' : 'Daylight', 'Caldera City')
    }
    if (name === 'rain') {
      if (game.trip) game.trip.weather = game.raining ? 1 : 4
      game.raining = !game.raining
      game.announce(game.raining ? 'Rainfall' : 'Clearing skies', 'Caldera City')
    }
    if (name === 'radio') {
      audio.channel = (audio.channel + 1) % 4
      game.announce(audio.station, 'Bayline Radio')
    }
    if (name === 'mute') {
      audio.muted = !audio.muted
      game.announce(audio.muted ? 'Muted' : 'Sound on')
    }
    if (
      game.access &&
      ['ledger', 'jobs', 'garage', 'weapon', 'camera', 'horn', 'fire', 'reload'].includes(name)
    )
      return
    if (name === 'ledger') {
      if (game.trip) {
        game.toggleJob()
        quality = nativeQuality
        resize(quality)
      }
      startLedger(game)
      open('')
      tip = 0.94
      return
    }
    if (name === 'jobs') {
      if (game.trip) {
        quality = nativeQuality
        resize(quality)
      }
      game.toggleJob()
      open('')
      return
    }
    if (name === 'recover' && !game.resetTime) {
      game.recover()
      open('')
      return
    }
    if (mode) {
      menu(mode, game, audio, view)
      return
    }
    if (name === 'cinematic') {
      game.cinematic = !game.cinematic
      $('hud').hidden = game.cinematic
    }
    if (game.resetTime) return
    if (['punch', 'kick', 'block', 'dodge'].includes(name)) attempt(game, name)
    if (name === 'weapon' && game.car) {
      game.announce('Sidearm', 'Exit the car to draw your pistol')
      return
    }
    if (name === 'weapon') {
      toggleSidearm(game)
      if (game.hero.armed) {
        cam = 0
        pitch = 0
        focus()
      }
    }
    if (name === 'reload') reload(game)
    if (name === 'aim') focus()
    if (name === 'fire') shoot()
    if (name === 'interact') {
      game.interact()
      tip = 0.9
      started = true
    }
    if (name === 'horn') game.greet()
    if (name === 'garage') {
      if (game.garage) {
        $('purchase').textContent = ''
        open('garage')
      } else game.announce('Find a garage', 'Press M and select the nearest garage')
    }
    if (name === 'camera' && !game.hero.armed) {
      cam = (cam + 1) % (game.car ? 4 : 3)
      pan = 0
      pitch = 0
    }
  }
  window.addEventListener('keydown', (e) => {
    if (mode === 'tour' && e.code !== 'Escape') return
    if (shopping && ['ArrowRight', 'ArrowLeft', 'KeyA', 'KeyD', 'Enter'].includes(e.code)) {
      e.preventDefault()
      if (!e.repeat)
        act(
          e.code === 'Enter'
            ? 'chooseCar'
            : ['ArrowRight', 'KeyD'].includes(e.code)
              ? 'nextCar'
              : 'previousCar'
        )
      return
    }
    if (!mode && game.trip?.mood === 6 && game.car && ['BracketLeft', 'BracketRight'].includes(e.code)) {
      if (!e.repeat) game.car.requestGear = e.code === 'BracketLeft' ? -1 : 1
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey || !(e.code in keymap || e.code in actions)) return
    e.preventDefault()
    if (e.repeat) return
    audio.start()
    if (keymap[e.code] && !mode && !showcase) {
      keys[keymap[e.code]] = true
      started = true
    }
    if (actions[e.code]) act(actions[e.code])
  })
  window.addEventListener('keyup', (e) => {
    if (keymap[e.code]) keys[keymap[e.code]] = false
  })
  window.addEventListener('blur', () => {
    keys = {}
    drag = null
    if (showcase) act('showcase')
    if (started && !mode) open('pause')
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && showcase) act('showcase')
    if (document.hidden && !mode) open('pause')
  })
  document.querySelectorAll('[data-do]').forEach((el) =>
    el.addEventListener('click', () => {
      const name = el.dataset.do
      act(name, name === 'pause' && mode === 'map' ? 'pauseMenu' : el)
      el.blur()
    })
  )
  const fingers = new Map()
  function touchKey(id, key) {
    const old = fingers.get(id)
    if (old === key) return
    if (key) fingers.set(id, key)
    else fingers.delete(id)
    if (old) keys[old] = [...fingers.values()].includes(old)
    if (key) keys[key] = true
  }
  document.querySelectorAll('[data-key]').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId)
      touchKey(e.pointerId, el.dataset.key)
      started = true
      audio.start()
    })
    el.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId)) return
      const next = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-key]')
      if (next?.parentElement === el.parentElement) touchKey(e.pointerId, next.dataset.key)
    })
    el.addEventListener('lostpointercapture', (e) => touchKey(e.pointerId, null))
  })
  $('prompt').onclick = () => act(game.garage ? 'garage' : 'interact')
  $('world').onclick = (e) => {
    mapClick(e, game)
    menu(mode, game, audio, view)
  }
  const canvas = $('scene')
  function focus() {
    const a = targetRival(game)
    if (!game.hero.armed || !a) return
    const distance = dist(game.hero, a)
    view = Math.atan2(a.x - game.hero.x, game.hero.z - a.z) - Math.asin(Math.min(0.9, 0.46 / distance))
    pitch = Math.atan2(0.32, distance + 1.37) - 0.026
    game.hero.h = view
    cameraStep(0)
  }
  function shoot() {
    if (mode || !game.hero.armed) return
    cameraStep(0)
    fire(game, camera.position, camera.getWorldDirection(camera.position.clone()))
  }
  canvas.onwheel = (e) => {
    if (showcase) zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.75, 1.77)
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerup = (e) => {
    if (!mode && game.hero.armed && drag && drag.travel < 6 && e.button === 0) shoot()
  }
  canvas.onpointerdown = (e) => {
    audio.start()
    if (e.button === 2) focus()
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, travel: 0 }
  }
  canvas.onpointermove = (e) => {
    if (!drag || mode) return
    drag.travel += Math.hypot(e.clientX - drag.x, e.clientY - drag.y)
    const dx = (e.clientX - drag.x) * (game.hero.armed ? 0.0024 : 0.005)
    if (game.car) pan += dx
    else view += dx
    pitch = clamp(pitch + (e.clientY - drag.y) * 0.003, -0.13, 0.48)
    drag.x = e.clientX
    drag.y = e.clientY
    orbitTime = game.time + 1.6
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  function cameraStep(dt) {
    const c = shopping ? shop.car : game.car,
      p = game.player,
      pace = c ? Math.abs(c.v) : 0
    if (game.access && game.access.stage !== 'approach') {
      const { car, side, driver } = game.access
      const center = offset(car, car.h, side * (driver ? 1.26 : 0.87), -cabins[car.kind].edge)
      const h = car.h - side * (driver ? 1.16 : 0.96)
      const length = (driver ? 3.42 : 4.08) + Math.max(0, 1.26 - camera.aspect) * 3.4
      const pos = offset(center, h, 0, -length)
      let y = car.y + 1.69 + length * 0.101
      const origin = { x: center.x, y: car.y + 1.08, z: center.z }
      const dir = camera.position.clone().set(pos.x - center.x, y - origin.y, pos.z - center.z)
      const len = dir.length()
      const block = trace(game, origin, dir.normalize(), false, car)
      if (block.length < len) {
        const d = Math.max(1.25, block.length - 0.14)
        pos.x = center.x + d * dir.x
        pos.z = center.z + d * dir.z
        y = car.y + 1.48 + dir.y * d
      }
      camera.position.set(pos.x, y + game.hit * 0.081 * Math.sin(game.time * 80), pos.z)
      camera.lookAt(center.x, car.y + 0.93, center.z)
      camera.fov = driver ? 43 : 45
      camera.updateProjectionMatrix()
      return h
    }
    if (showcase) {
      const h = c.h + pan
      const y = clamp(pitch + 0.104, 0.06, 0.72)
      const r =
        (5.72 + Math.max(0, 1.4 - camera.aspect) * 5.3) *
        zoom *
        (shopping ? Math.max(1.09, cabins[c.kind].length / 2.08) : 1)
      const end = offset(c, h, 0, -r * Math.cos(y))
      camera.position.set(end.x, 0.6 + c.y + Math.sin(y) * r, end.z)
      camera.lookAt(c.x, c.y + (shopping ? 0.81 : 0.64), c.z)
      camera.fov = 39
      camera.updateProjectionMatrix()
      return h
    }
    if (!c && p.armed) {
      let q = offset(p, view, 0.46, -1.37)
      const eye = { x: p.x, y: 1.67 + p.jump, z: p.z }
      const direction = camera.position.clone().set(q.x - p.x, 0, q.z - p.z)
      const max = direction.length()
      const block = trace(game, eye, direction.normalize(), false)
      if (block.length < max) {
        const len = Math.max(0.01, block.length - 0.13)
        q = { x: p.x + direction.x * len, z: p.z + direction.z * len }
      }
      const aimTilt = pitch + 0.026
      camera.position.set(q.x, 1.67 + p.jump, q.z)
      camera.rotation.set(-aimTilt + Math.max(0, 0.11 - game.time + p.fired) * 0.23, -view, 0, 'YXZ')
      camera.fov = approach(camera.fov, 44, 16, dt)
      camera.updateProjectionMatrix()
      return view
    }
    if (c) {
      view = angle(view + angle(c.h - view) * (1 - Math.exp(-dt * (cam === 2 ? 24 : 6.6))))
      if (!drag && game.time > orbitTime) {
        pan = approach(angle(pan), 0, 4, dt)
        pitch = approach(pitch, 0, 4, dt)
      }
    }
    const h = view + pan + (keys.look ? Math.PI : 0)
    const portrait = Math.max(0, 1.16 - camera.aspect)
    if (c && cam === 3 && !keys.look) {
      cameraReach = 1
      const { sx = 1, sy = 1, sz = 1 } = specs[c.kind]
      const { y, z } = consoleOffset(c.kind)
      const skyline = c.kind === 12
      const right = skyline ? 0.314 : -0.365
      const eye = offset(c, c.h, right * sx, -(0.178 + z) * sz)
      camera.position.set(
        eye.x,
        c.y +
          (0.968 +
            y +
            (c.ride?.heave || 0) * 0.65 -
            c.axle * 0.054 -
            -right * c.lean -
            (0.178 + z) * (c.pitch + c.suspension)) *
            sy,
        eye.z
      )
      camera.rotation.set(
        c.pitch + c.suspension - (skyline ? 0.145 : 0.069) - pitch,
        -c.h - pan,
        c.lean * 0.42,
        'YXZ'
      )
      camera.fov = approach(camera.fov, (skyline ? 65 : 68) + pace * 0.064, 10, dt)
      camera.updateProjectionMatrix()
      return c.h + pan
    }
    const hood = c && cam === 2
    let length, y, tilt
    if (hood) {
      length = -1.16
      y = (game.trip?.place ? 0 : c.y) + cabins[c.kind].hip + 0.99
      tilt = 0.055
    } else {
      if (c) {
        length = (cam === 1 ? 10.9 : 6.54) + pace * 0.021
        y = (cam === 1 ? 5.25 : 2.26) + (game.trip?.place ? 0 : c.y * 0.79)
        tilt = cam === 1 ? 0.277 : 0.098
      } else {
        length = [3.28, 5.6, 1.56][cam]
        y = [1.68, 2.28, 1.56][cam] + game.hero.jump * (cam === 2 ? 0.94 : 0.65)
        tilt = [0.154, 0.17, 0.097][cam]
      }
      length += portrait * 3.9
      y += portrait * 1.69
    }
    if (pitch && !hood) {
      const newDist = length * Math.cos(pitch) - (y - 1.2) * Math.sin(pitch)
      y = 1.2 + length * Math.sin(pitch) + (y - 1.2) * Math.cos(pitch)
      length = newDist
      tilt += pitch
    }
    const begin = offset(p, h, c ? 0 : [0.49, 0.2, 0.322][cam], 0)
    // Clip the camera continuously against walls so turning doesn't jump between samples.
    const dx = -length * Math.sin(h)
    const dz = length * Math.cos(h)
    const radius = Math.abs(length)
    let reach = 1
    for (const b of city.solids) {
      if (
        b.w < 0.6 ||
        Math.abs(begin.x - b.x) > b.w + radius + 0.23 ||
        Math.abs(begin.z - b.z) > b.d + radius + 0.23
      )
        continue
      const x = b.x - begin.x,
        z = b.z - begin.z
      const w = b.w + 0.23,
        d = b.d + 0.23
      const nearX = dx ? (x - Math.sign(dx) * w) / dx : -Infinity
      const farX = dx ? (x + Math.sign(dx) * w) / dx : Infinity
      const nearZ = dz ? (z - Math.sign(dz) * d) / dz : -Infinity
      const farZ = dz ? (z + Math.sign(dz) * d) / dz : Infinity
      if ((!dx && Math.abs(x) > w) || (!dz && Math.abs(z) > d)) continue
      const entry = Math.max(0, nearX, nearZ)
      if (entry < Math.min(reach, farX, farZ) && 1.4 + (y - 1.4) * entry < b.h + 0.14) reach = entry
    }
    // Pull in immediately, then ease back out after passing an obstruction.
    cameraReach = c && !hood && dt ? Math.min(reach, approach(cameraReach, 1, 8, dt)) : reach
    const point = offset(begin, h, 0, -length * cameraReach)
    y = 1.4 + (y - 1.4) * cameraReach
    if (!c && game.hero.jump === 0) {
      y += Math.sin(p.cycle * 2) * 0.018 * p.move
      tilt += 0.002 * Math.cos(p.cycle) * p.move
    }
    if (hood) y += (c.ride?.heave || 0) * 0.18
    const shake = game.hit * 0.06
    camera.position.set(
      point.x + shake * Math.sin(game.time * 68),
      y + shake * Math.sin(game.time * 99),
      point.z
    )
    camera.rotation.order = 'YXZ'
    camera.rotation.set(-tilt, -h, 0)
    const fov =
      (c ? 53 : cam === 2 ? 47 : 52) + pace * (game.trip?.mood === 2 ? 0.13 : 0.08) + (c?.boosting ? 2 : 0)
    camera.fov = approach(camera.fov, fov, 5, dt)
    camera.updateProjectionMatrix()
    return h
  }
  const frustum = new T.Frustum(),
    projection = new T.Matrix4(),
    bounds = new T.Sphere()
  function outsideView(p, radius) {
    bounds.center.set(p.x, (p.y || 0) + 1, p.z)
    bounds.radius = radius
    return !frustum.intersectsSphere(bounds)
  }
  function frame(dt) {
    const p = game.player
    if (game.trip) game.trip.citySide = p.x < -240 ? 1 : 0
    const h = cameraStep(dt)
    const inside = game.car && cam === 3 && !keys.look && !showcase
    if (game.trip?.place && !inside && !showcase && (!game.access || game.access.stage === 'approach')) {
      const q = game.trip.place
      camera.position.y += q.y
      const slope = q.grade * Math.cos(h - q.h)
      camera.position.y -=
        slope * ((p.x - camera.position.x) * Math.sin(h) - (p.z - camera.position.z) * Math.cos(h))
      camera.rotation.x += slope
    }
    const fast = lightweight && quality <= 0.7
    // The mirror needs objects behind us. Only cull against a single camera in exterior views.
    const cull = fast && !inside
    if (cull) {
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      )
    }
    scenery(game.trip, quality, game.player, game.time, game.rain)
    $('shifter').hidden = !(game.trip?.mood === 6 && game.car?.kind === 12)
    if (game.car) game.car.clock = game.trip?.clock
    if (game.car) game.car.wipe = game.wipe
    for (const model of personalModels.values()) model.g.visible = false
    for (const driver of drivers.values()) driver.root.visible = false
    drawPeers(dt, driverFor)
    for (const worldCar of game.cars) {
      const c = shopping && worldCar === game.car ? shop.car : worldCar
      const distance = dist(c, p)
      const vis =
        c.active && distance < (fast ? 104 : 161) && (!cull || c === game.car || !outsideView(c, 5))
      let m = vehicles.get(worldCar)
      if (!vis) {
        if (m) m.g.visible = false
        continue
      }
      if (!m || m.id !== c.kind) {
        if (c.personal) m = personalModels.get(c.kind)
        m ??= carMesh(fleet, c.kind, c.color)
        if (c.personal) personalModels.set(c.kind, m)
        vehicles.set(worldCar, m)
      }
      m.g.visible = true
      m.update(
        c,
        game.time,
        game.trip?.cover ? 0.14 : game.day * (1 - game.rain * 0.67),
        distance,
        cam === 3 && game.car === c && !keys.look && !showcase,
        !c.parked || c === game.car || c === game.access?.car || (shopping && c === shop.car),
        game.trip?.cover ? 0 : game.rain,
        lightweight && quality <= 0.7 && !shopping && !showcase && !game.access && c === game.car
      )
      if (c.driver && !c.parked && distance < (fast ? 12 : 23)) {
        const driver = driverFor(c.driver)
        driver.root.visible = true
        const pose = c.driver.pose ? c.driver : seated(c)
        driver.move(pose, game.time, dt, city.ground(pose))
      }
    }
    hero.root.visible = !game.car || !!game.access || (!shopping && cam !== 3)
    if (hero.root.visible) {
      const pose = game.car && !game.access ? seated(game.car) : game.hero
      hero.move(pose, game.time, dt, game.trip ? (locate(pose)?.y ?? city.ground(pose)) : city.ground(pose))
    }
    crowd?.begin()
    for (let i = 0; i < game.people.length; i++) {
      const a = game.people[i]
      const distance = dist(a, p)
      if (distance >= (fast ? 49 : 64) || (cull && outsideView(a, 2))) {
        if (people[i]) people[i].root.visible = false
        continue
      }
      if (fast && distance > 14 && !a.pose && !a.down) {
        if (people[i]) people[i].root.visible = false
        crowd.add(a, i, city.ground(a))
        continue
      }
      const m = (people[i] ??= a.look ? driverFor(a) : person(scene, art, i))
      m.root.visible = true
      m.move(a, game.time, dt, city.ground(a))
    }
    crowd?.finish()
    encounter(game, dt)
    city.update(game.time, p, game.day * (1 - game.rain * 0.46), fast)
    effects(game, dt, showcase)
    draw(p, game.day, game.rain, inside, game.trip)
    if (!game.cinematic && !showcase) updateHUD(game, camera, h, tip > 0, fast)
    if (!game.cinematic && !showcase) journeyHUD(game, inside)
    $('melee').hidden = !!(game.car || game.hero.armed || game.access || showcase)
    $('stamina').value = game.hero.stamina ?? 100
    audio.update(game, showcase, !!inside)
  }
  let last = performance.now()
  function step(dt) {
    if (mode) return
    if (showcase) {
      frame(0)
      return
    }
    const n = Math.max(1, Math.ceil(dt * 75))
    for (let i = 0; i < n; i++) game.tick(dt / n, keys, view)
    if (keys.shoot && game.hero.armed) shoot()
    if (started) tip -= dt / 7
    frame(dt)
  }
  function loop(now) {
    const dt = Math.max(0.001, (now - last) / 1000)
    last = now
    if (showcase && !mode) {
      frame(0)
      if (!drag && !shopping) pan += 0.135 * Math.min(dt, 0.08)
    } else if (!mode) {
      // Ignore one-off loading stalls. Only resize after sustained changes in frame time.
      const limit = game.trip ? tripQuality[game.trip.quality] : nativeQuality
      const floor = lightweight ? 0.44 : 0.62
      slow = dt > (lightweight ? 0.027 : 0.034) && game.time > 1 ? slow + 1 : Math.max(0, slow - 1)
      smooth = dt < 0.023 ? smooth + 1 : 0
      if ((slow >= 20 && quality > floor) || (smooth >= 245 && quality < limit)) {
        quality = slow >= 20 ? Math.max(floor, quality - 0.14) : Math.min(limit, quality + 0.07)
        resize(quality)
        slow = smooth = 0
      }
      step(Math.min(0.085, dt))
    }
    requestAnimationFrame(loop)
  }
  // Warm the cabin and rear-view shaders while the loading screen is still up.
  if (lightweight && game.car) {
    const initialCamera = cam
    cam = 3
    frame(0)
    cam = initialCamera
  }
  frame(0)
  $('loading').remove()
  $('hud').hidden = false
  if (TEST_MODE) {
    window.testGame = {
      game,
      audio,
      step,
      act,
      renderer,
      camera,
      hero,
      vehicles,
      scene,
      view: () => view,
      mode: () => mode,
      shop,
      drivers,
    }
    if (location.search === '?manual') return
  }
  requestAnimationFrame(loop)
}
run().catch((e) => {
  console.error(e.stack)
  $('loadStatus').textContent = 'Unable to start  •  Enable WebGL 2 and reload in a current browser.'
})
