import { ribbon, stops, spur } from './tour.js'
import { modelName } from './fleet.js'
import { V } from './render.js'
import {
  TAU,
  clamp,
  dist,
  street,
  district,
  roads,
  blocks,
  districts,
  garageSites,
  drops,
  ramps,
  nearestRoad,
} from './streets.js'
import { specs, colors } from './sim.js'
export const $ = (id) => document.getElementById(id)
const put = (id, s) => {
  const e = $(id)
  if (e.textContent !== s) e.textContent = s
}
const html = (id, s) => {
  const e = $(id)
  if (e._last !== s) {
    e.innerHTML = s
    e._last = s
  }
}
const money = (value) => '$' + value.toLocaleString('en-US')
const key = (s, b) => s + ' <kbd>' + b + '</kbd>'
const scale = 1200 / 760
const mapCenter = { x: -160, z: 0 }
export function mapClick(e, s) {
  const rect = $('world').getBoundingClientRect()
  const q = {
    x: ((e.clientX - rect.left) / rect.width) * 760 - 540,
    z: ((e.clientY - rect.top) / rect.height) * 760 - 380,
  }
  const item = [...garageSites, ...ramps, ...drops.filter((_, i) => !s.save.found.includes(i))].find(
    (p) => dist(p, q) < 15
  )
  const r = nearestRoad(q)
  s.setGPS(item || { x: r.x, z: r.z })
}
function drawMap(s, h, big) {
  const c = $(big ? 'world' : 'mini').getContext('2d')
  const p = s.player,
    center = big ? mapCenter : p,
    a = big ? 0 : h,
    m = big ? scale : 2.06,
    half = big ? 600 : 224
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.fillStyle = big ? '#21536d' : '#256384'
  c.fillRect(0, 0, half * 2, half * 2)
  c.translate(half, half)
  c.rotate(-a)
  c.scale(m, m)
  c.translate(-center.x, -center.z)
  c.fillStyle = '#1a2734'
  c.fillRect(-496, -336, 512, 672)
  c.fillRect(16, -336, 161, 192)
  c.fillRect(16, -144, 29, 479)
  c.fillRect(45, -8, 41, 16)
  c.fillStyle = '#918878'
  c.fillRect(20, -144, 25, 479)
  c.fillStyle = '#49705e'
  for (const b of blocks)
    if (
      (b.x === -200 && [-40, 200].includes(b.z)) ||
      (b.x === -360 && b.z === -200) ||
      (b.x === -40 && b.z === -120)
    )
      c.fillRect(b.x - 27, b.z - 27, 54, 54)
  if (!big && s.trip) {
    const d = s.trip.place?.d ?? (p.x < -240 ? 11600 : 0)
    c.beginPath()
    for (let i = Math.max(0, d - 190); i <= Math.min(11600, d + 190); i += 5) {
      const q = ribbon(i)
      c.lineTo(q.x, q.z)
    }
    c.strokeStyle = '#738a95'
    c.lineWidth = 18
    c.stroke()
    c.strokeStyle = '#ffda76'
    c.lineWidth = 1
    c.stroke()
    if (d > 6500 && d < 8000) {
      c.strokeStyle = '#e5a764'
      c.lineWidth = 7
      c.beginPath()
      for (let i = 6720; i <= 7790; i += 5) {
        const a = ribbon(i, spur(i))
        c.lineTo(a.x, a.z)
      }
      c.stroke()
    }
    for (const q of stops)
      if (Math.abs(q.d - d) < 160) {
        const a = ribbon(q.d, 12)
        c.fillStyle = q.service ? '#51edcc' : '#ffcf70'
        c.fillRect(a.x - 3, a.z - 3, 6, 6)
      }
  }
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.strokeStyle = '#5f7081'
  c.beginPath()
  for (const r of roads) {
    c.moveTo(r.a.x, r.a.z)
    c.lineTo(r.b.x, r.b.z)
  }
  c.lineWidth = big ? 13 : 16
  c.stroke()
  c.strokeStyle = '#8995a1'
  c.lineWidth = big ? 1.3 : 1
  c.stroke()
  if (big) {
    c.font = 'italic 700 17px Cond'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#cddcef'
    for (const d of districts) {
      c.fillText(d.name.toUpperCase(), d.x, d.z - 9)
    }
  }
  const dest = s.target,
    col = s.gps ? '#cd92ff' : '#ffdb48'
  if (dest && s.route.length) {
    c.beginPath()
    c.moveTo(p.x, p.z)
    for (const q of s.route.slice(1)) c.lineTo(q.x, q.z)
    c.strokeStyle = '#04122482'
    c.lineWidth = big ? 8 : 6
    c.stroke()
    c.strokeStyle = col
    c.lineWidth = big ? 5 : 3.7
    c.stroke()
  }
  function symbol(q, color, txt, edge = false) {
    const r = big ? 10.6 : 8.8,
      d = dist(q, center),
      k = !big && d > 94 ? 94 / d : 1
    if (!edge && k < 1) return
    c.save()
    c.translate(center.x + (q.x - center.x) * k, center.z + (q.z - center.z) * k)
    c.rotate(a)
    c.fillStyle = color
    c.strokeStyle = '#0e1723'
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(0, 0, r, 0, TAU)
    c.fill()
    c.stroke()
    c.fillStyle = '#131e2c'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = '800 ' + r * 1.51 + 'px Barlow'
    c.fillText(txt, 0, 0)
    c.restore()
  }
  for (const ramp of ramps) symbol(ramp, '#ffa363', '▲')
  for (const g of garageSites) symbol(g, '#45e6d1', 'G')
  drops.forEach((d, i) => {
    if (!s.save.found.includes(i)) symbol(d, '#7ff1a0', '$')
  })
  if (!s.car) {
    for (const car of s.cars)
      if (car.parked && car.active && (dist(p, car) < 80 || car === s.home)) symbol(car, '#fefefe', 'P')
  }
  for (const c1 of s.patrol) if (c1.active) symbol(c1, s.time % 1 > 0.5 ? '#61a8ff' : '#ff5a6d', '!')
  for (const a of s.rivals) if (!a.down) symbol(a, '#ff6149', '!')
  if (dest) symbol(dest, col, s.gps ? '◆' : '⚑', true)
  c.save()
  c.translate(p.x, p.z)
  c.rotate(h)
  c.beginPath()
  c.moveTo(0, -13)
  c.lineTo(9, 10)
  c.lineTo(0, 6)
  c.lineTo(-9, 10)
  c.closePath()
  c.fillStyle = '#fff'
  c.lineWidth = 2
  c.strokeStyle = '#16202c'
  c.stroke()
  c.fill()
  c.restore()
  if (!big) {
    c.setTransform(1, 0, 0, 1, 224, 224)
    c.translate(-Math.sin(h) * 193, -Math.cos(h) * 193)
    c.fillStyle = '#131b27'
    c.beginPath()
    c.arc(0, 0, 21, 0, TAU)
    c.fill()
    c.fillStyle = 'white'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = '800 28px Barlow'
    c.fillText('N', 0, 1)
  }
}
const controls = [
  ['Drive / walk', 'W A S D'],
  ['Enter, exit or take car', 'F'],
  ['Block a driver’s shove', 'F'],
  ['Car collection', 'L'],
  ['Free Drive / wipers', 'Y | O'],
  ['Handbrake / jump', 'Space'],
  ['Boost / sprint', 'Shift'],
  ['Camera / rear view', 'C | B'],
  ['Car showcase / return', 'I'],
  ['Orbit camera', 'Drag'],
  ['Garage nearby', 'G'],
  ['Horn / wave on foot', 'H'],
  ['Black Ledger job', 'K'],
  ['Draw or holster pistol', 'E'],
  ['Aim / fire / reload', 'Right click | Z | X'],
  ['Hide or show HUD', 'U'],
  ['Sound on / off', 'V'],
]
export function setupUI() {
  html(
    'controls',
    controls
      .map(
        ([a, b]) =>
          '<div>' +
          a +
          '<span>' +
          b
            .split(' | ')
            .map((v) => '<kbd>' + v + '</kbd>')
            .join('') +
          '</span></div>'
      )
      .join('')
  )
  html(
    'stars',
    '<svg viewBox="0 0 26 26"><path d="M13 1.4 16.6 9.1 25 10.1 18.8 16 20.4 24.3 13 20.2 5.6 24.3 7.2 16 1 10.1 9.4 9.1Z"/></svg>'.repeat(
      5
    )
  )
  html('tach', '<i></i>'.repeat(18))
  const names = ['Vermilion', 'Lagoon', 'Citrus', 'Cobalt', 'Frost', 'Iris', 'Rose', 'Carbon']
  html(
    'paints',
    colors
      .map(
        (v, i) =>
          '<button data-do="paint" data-index="' +
          i +
          '" aria-label="' +
          names[i] +
          '" style="background:#' +
          v.toString(16).padStart(6, '0') +
          '"></button>'
      )
      .join('')
  )
}
export function menu(mode, s, audio, view) {
  $('overlay').hidden = !mode
  for (const name of ['map', 'pause', 'garage', 'tour']) $(name + 'Menu').hidden = mode !== name
  if (!mode) return
  const save = s.save
  if (mode === 'tour') return
  if (mode === 'pause') {
    put('pauseTitle', s.ledger ? 'Black Ledger' : s.running ? s.job.name : 'Free roam')
    put(
      'summary',
      s.ledger
        ? s.objective.text + '  •  $1,850 reward'
        : s.running
          ? s.objective.text + '  •  ' + money(s.job.fee) + ' reward'
          : 'Explore the city, find hidden cash or pick up a contract.'
    )
    html('blackLedger', key(s.ledger ? 'Leave Black Ledger' : 'Black Ledger  /  Palm Club', 'K'))
    $('jobs').hidden = !!s.ledger
    html('jobs', key(s.running ? 'Leave contract' : 'Start ' + s.job.name, 'J'))
    html('time', key(s.night ? 'Switch to day' : 'Switch to night', 'T'))
    html('rain', key(s.raining ? 'Clear skies' : 'Start rain', 'N'))
    html('radio', key('Radio  /  ' + audio.station, 'Q'))
    html('mute', key(audio.muted ? 'Enable sound' : 'Mute sound', 'V'))
    put(
      'progress',
      save.job +
        ' contracts completed  •  ' +
        save.found.length +
        ' / ' +
        drops.length +
        ' stashes  •  ' +
        Object.keys(save.stunts).length +
        ' / ' +
        ramps.length +
        ' jumps'
    )
  } else if (mode === 'map') {
    drawMap(s, view, true)
    put(
      'mapTitle',
      s.gps ? 'Waypoint set' : s.ledger ? 'Black Ledger' : s.running ? s.job.name : 'Free roam'
    )
    put(
      'mapDetails',
      s.timer
        ? 'Race in progress. Waypoints are disabled.'
        : s.gps
          ? Math.round(dist(s.player, s.gps)) + ' m away. A custom waypoint pauses your current route.'
          : 'Select a street or icon to set a waypoint. Follow the route on your radar.'
    )
  } else {
    put('garageTitle', specs[s.car.kind].name)
    put('funds', money(save.money) + '  •  ' + Math.ceil(s.car.hp) + '% condition')
    html('fix', 'Repair & recover <b>' + (s.car.hp === 100 && s.hero.hp === 100 ? 'Full' : '$200') + '</b>')
    for (const t of ['engine', 'armor']) {
      html(
        t,
        (t === 'engine' ? 'Engine' : 'Armor') +
          '  /  ' +
          save[t] +
          ' of 3 <b>' +
          (save[t] === 3 ? 'Max' : money((t === 'engine' ? 600 : 500) + save[t] * 450)) +
          '</b>'
      )
    }
    Array.from($('paints').children).forEach((e, i) =>
      e.classList.toggle('current', colors[i] === s.car.color)
    )
  }
}
function targetHUD(s, camera) {
  const t = s.target,
    p = s.player,
    e = $('target')
  e.hidden = !!s.access || !t || s.ledger?.phase === 'ambush'
  if (e.hidden) return
  const d = dist(t, p)
  const pos = V(t.x, 2.65, t.z).project(camera)
  const x = innerWidth * (0.5 + 0.5 * pos.x),
    y = innerHeight * (0.5 - 0.5 * pos.y)
  e.hidden = pos.z > 1 || pos.z < -1 || x < 20 || x > innerWidth - 20 || d < 5
  e.style.left = x + 'px'
  e.style.top = clamp(y - 11 + Math.sin(s.time * 3) * 4, 105, innerHeight * 0.7) + 'px'
  e.style.color = s.gps ? '#cd92ff' : '#ffdb48'
  put('meters', Math.round(d) + ' m')
}
export function updateHUD(s, camera, view, showKeys) {
  const p = s.player,
    t = s.objective,
    c = s.car
  drawMap(s, view, false)
  targetHUD(s, camera)
  const waypoint = s.gps,
    free = !s.running && !s.ledger
  $('badge').style.background = waypoint ? '#cb92fc' : free ? '#45e6d1' : ''
  put('title', waypoint ? 'Waypoint' : s.ledger ? 'Black Ledger' : free ? 'Free roam' : s.job.name)
  put('instruction', waypoint ? 'Follow the purple route' : free ? 'Explore Caldera City' : t.text)
  html('cash', '<b>$</b>' + s.save.money.toLocaleString('en-US'))
  $('stars').hidden = !s.heat
  for (let i = 0; i < 5; i++) $('stars').children[i].classList.toggle('on', s.heat > i)
  put(
    'escape',
    s.heat
      ? s.busted > 0.1
        ? 'BUSTED IN ' + (3.2 - s.busted).toFixed(1) + 's'
        : 'IN PURSUIT  /  ' + Math.ceil(s.seen) + 's'
      : ''
  )
  $('damage').style.opacity = String(s.hit * 1.46)
  put('street', street(p))
  put('district', district(p))
  $('hp').style.width = s.hero.hp + '%'
  $('condition').style.width = (c || s.home).hp + '%'
  $('fleetButton').hidden = c !== s.home || !!s.heat || !!s.timer || !!s.access || Math.abs(c?.v) > 0.8
  $('speed').hidden = !c
  if (c) {
    const v = Math.round(Math.abs(c.v) * 3.6),
      str = String(v)
    put(
      'carname',
      modelName(c.kind) +
        (c.axle > 0.35 ? '  /  AXLE' : '') +
        (c.hp < 99.5 ? '  /  ' + Math.ceil(c.hp) + '% BODY' : '')
    )
    $('carname').classList.toggle('critical', c.hp < 55)
    html('digits', '<em>' + '0'.repeat(Math.max(0, 3 - str.length)) + '</em>' + str)
    put(
      'gear',
      v === 0
        ? 'N'
        : c.v < 0
          ? 'R'
          : specs[c.kind].engine === 'Electric'
            ? 'D'
            : String(Math.max(1, c.gear))
    )
    const rpm = Math.round((18 * c.rpm) / 8200)
    for (let i = 0; i < 18; i++) $('tach').children[i].classList.toggle('lit', i < rpm)
    $('nos').lastElementChild.firstElementChild.style.width = s.boost + '%'
  }
  const armed = s.hero.armed
  $('reticle').hidden = $('pistolHUD').hidden = !armed
  $('reticle').classList.toggle('hit', s.hero.confirm > s.time)
  $('touchView').hidden = armed || !!s.access
  $('touchGun').hidden = !!c || !!s.access
  $('touchAim').hidden = $('touchShoot').hidden = !armed
  put('touchGun', armed ? 'STOW' : 'DRAW')
  for (const [i, el] of [...$('hostiles').children].entries()) {
    const a = s.rivals[i]
    el.hidden = true
    if (!a || a.down || dist(a, p) > 53) continue
    const v = V(a.x, 2.15, a.z).project(camera)
    if (v.z >= 1) continue
    el.hidden = false
    el.style.left = 50 + v.x * 50 + '%'
    el.style.top = 50 - v.y * 50 + '%'
    el.style.setProperty('--health', a.hp * 50 + '%')
  }
  if (armed) {
    put(
      'magazine',
      s.hero.reload ? 'RELOADING' : 'PISTOL   ' + String(s.hero.ammo).padStart(2, '0') + ' / 10'
    )
    put('aimNote', 'RIGHT CLICK TO FOCUS   •   CLICK TO FIRE   •   X RELOAD')
  }
  const a = s.access,
    car = s.nearby
  const counter = a?.stage === 'resist' && !a.blocked
  const prompt = a
    ? a.stage === 'approach'
      ? key('Cancel', 'F')
      : counter
        ? key('Block shove', 'F')
        : a.blocked && a.stage === 'resist'
          ? 'Blocked'
          : ''
    : armed
      ? ''
      : s.garage && !s.heat
        ? key('Open garage', 'G')
        : !c && s.nearby
          ? key((car.parked ? 'Enter ' : 'Take ') + modelName(car.kind), 'F')
          : t?.action === 'swap' && dist(t, p) < 11 && c
            ? key('Exit and take the marked car', 'F')
            : t?.action === 'walk' && dist(t, p) < 14 && c
              ? key('Continue on foot', 'F')
              : ''
  html('prompt', prompt)
  $('guide').style.opacity = showKeys && !prompt && !armed && !a ? '1' : '0'
  html(
    'guide',
    [
      [c ? 'Drive' : 'Walk', 'WASD'],
      [c ? 'Exit car' : 'Enter car', 'F'],
      ['Map', 'M'],
      ['Menu', 'Esc'],
      [c ? 'Black Ledger' : 'Pistol', c ? 'K' : 'E'],
    ]
      .map(([a, b]) => '<span><kbd>' + b + '</kbd>' + a + '</span>')
      .join('')
  )
  $('touchAction').disabled = !!a && a.stage !== 'approach' && !counter
  put(
    'touchAction',
    a
      ? counter
        ? 'BLOCK'
        : a.stage === 'approach'
          ? 'CANCEL'
          : '•••'
      : c
        ? 'EXIT'
        : car && !car.parked
          ? 'TAKE'
          : 'ENTER'
  )
  put('touchBrake', c ? 'DRIFT' : 'JUMP')
  const toast = $('event')
  toast.hidden = s.toastTime <= 0
  if (s.toastTime > 0) {
    toast.firstElementChild.textContent = s.toast.title
    toast.lastElementChild.textContent = s.toast.sub
    toast.style.opacity = String(clamp(s.toastTime * 3, 0, 1))
  }
  put('race', s.timer > 0 ? s.timer.toFixed(1) + ' s' : '')
  put('failed', s.resetTime ? s.message : '')
}
