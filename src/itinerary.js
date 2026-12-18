import { specs, showroom, modelName } from './fleet.js'
import { depart, region, onSpur, stops, weatherNames, surface } from './tour.js'
const $ = (id) => document.getElementById(id)
const options = (id, items, value) => {
  $(id).replaceChildren(...items.map(([v, label]) => new Option(label, v)))
  $(id).value = String(value)
}
const routes = [
  [0, 'Ocean Drive → Shan Highlands', 1],
  [11599, 'West Highway → Lagoon Beach', -1],
  [1390, 'Tea valley → Ridge tunnel', 1],
  [4430, 'Cloud Pass → Snowfields', 1],
  [7180, 'Ochre Canyon → Harbor', 1],
  [8490, 'Lagoon Beach → City', 1],
  [7010, 'Canyon Trail · gravel fork', 1, true],
  [1010, 'Tea village → Shan Highlands', 1],
]
const moods = [
  ['Relaxing drive', 2, 9, 1, 1],
  ['Cinematic drive', 5, 18.5, 2, 1],
  ['Sport drive', 0, 14, 1, 1],
  ['Night drive', 1, 22, 1, 3],
  ['Rain drive', 2, 17, 4, 2],
  ['Off-road adventure', 6, 14, 1, 0],
  ['Simulation', 0, 9, 0, 3],
  ['Free exploration', 0, 17, 0, 2],
]
const wipers = ['Auto', 'Off', 'Intermittent', 'Low', 'High']
export function planner(game) {
  const t = game.trip
  const select = (id, a, v) =>
    options(
      id,
      a.map((s, i) => [i, s]),
      v
    )
  select(
    'tourRoute',
    routes.map((r) => r[1]),
    t?.route ?? 0
  )
  options(
    'tourCar',
    showroom
      .filter((k) => k !== 17 || game.save.kmMeters >= 3000)
      .map((k) => [k, specs[k].name + '  ' + specs[k].series]),
    t ? game.home.kind : 16
  )
  options(
    'tourHour',
    [
      [5.5, '05:30 · Sunrise'],
      [9, '09:00 · Morning'],
      [14, '14:00 · Afternoon'],
      [17, '17:00 · Golden hour'],
      [18.5, '18:30 · Sunset'],
      [19, '19:00 · Dusk'],
      [22, '22:00 · Night'],
    ],
    17
  )
  select('tourSky', weatherNames, t?.weather ?? 0)
  select('tourTraffic', ['Empty highway', 'Quiet', 'Normal', 'Busy'], t?.density ?? 2)
  select('tourQuality', ['Low', 'Medium', 'High'], t?.quality ?? 1)
  select('tourWipe', wipers, game.wipe ?? 0)
  select(
    'tourMood',
    moods.map((a) => a[0]),
    t?.mood ?? 7
  )
  $('tourMood').onchange = () => {
    const [, route, hour, sky, traffic] = moods[$('tourMood').value]
    for (const [name, value] of Object.entries({
      Route: route,
      Hour: hour,
      Sky: sky,
      Traffic: traffic,
      Wipe: 0,
    }))
      $('tour' + name).value = String(value)
  }
  if (!t && $('roomCode').value) {
    const invite = new URLSearchParams(location.hash.slice(1))
    for (const id of ['Route', 'Hour', 'Traffic', 'Sky', 'Mood']) {
      const el = $('tour' + id),
        value = invite.get(id)
      if ([...el.options].some((o) => o.value === value)) el.value = value
    }
  }
  $('clean').checked = !!t?.challenge
  $('journey').textContent =
    (t
      ? (t.meters / 1000).toFixed(2) +
        ' km this drive · ' +
        Math.floor(t.seconds / 60) +
        ' min · ' +
        t.fastest +
        ' km/h peak · ' +
        t.visits +
        ' service stops. '
      : '') +
    ((game.save.kmMeters || 0) / 1000).toFixed(1) +
    ' km total · ' +
    (game.save.discoveries?.length || 0) +
    ' / ' +
    stops.length +
    ' discoveries'
  $('returnCity').hidden = $('applyTour').hidden = !t
  $('depart').textContent = t ? 'Restart from selected departure' : 'Start Free Drive'
  $('depart').disabled = !!(game.timer || game.ledger || game.resetTime)
  $('depart').textContent = $('depart').disabled ? 'Finish the active event' : $('depart').textContent
  $('tourHelp').textContent =
    'Stop on the wide shoulder at a service canopy to refill. Summit Touring unlocks at 3 km. Snow falls above the tree line.' +
    (t ? ' Resume keeps your position, time and car.' : '')
}
export function startTrip(s, resume) {
  const val = (id) => Number($('tour' + id).value)
  const [d, , dir, spur] = routes[val('Route')]
  const room = $('roomCode').disabled ? '' : $('roomCode').value.trim().toUpperCase()
  if (room && !/^[A-Z0-9-]{3,16}$/.test(room)) {
    $('tourHelp').textContent =
      'Use 3–16 letters, numbers or hyphens for a room, or leave it blank to drive solo.'
    $('roomCode').focus()
    return false
  }
  const settings = {
    room,
    route: resume ? s.trip.route : val('Route'),
    mood: val('Mood'),
    quality: val('Quality'),
    density: val('Traffic'),
    weather: val('Sky'),
    challenge: $('clean').checked,
  }
  if (resume) Object.assign(s.trip, settings)
  else if (!depart(s, { d, dir, spur, kind: val('Car'), hour: val('Hour'), ...settings })) {
    $('tourHelp').textContent = 'Finish the current race or encounter before starting a new drive.'
    return false
  }
  if (!$('roomCode').disabled) {
    const invite = new URLSearchParams({ room })
    for (const id of ['Route', 'Hour', 'Traffic', 'Sky', 'Mood']) invite.set(id, $('tour' + id).value)
    if (room || location.hash.startsWith('#room='))
      history.replaceState(null, '', location.pathname + location.search + (room ? '#' + invite : ''))
  }
  s.wipe = val('Wipe')
  return true
}
export function journeyHUD(s, inside) {
  const t = s.trip,
    c = s.car
  $('wipeButton').hidden = !c || (!inside && !t)
  $('wipeButton').textContent = 'WIPERS · ' + wipers[s.wipe || 0]
  $('tourButton').textContent = t ? 'JOURNEY · Y' : 'FREE DRIVE · Y'
  if (!t) return
  const d = t.place?.d
  const next = stops.filter((a) => (a.d - d) * t.dir > 0).sort((a, b) => (a.d - b.d) * t.dir)[0]
  const tm = Math.floor(t.clock * 60)
  $('title').textContent =
    String(Math.floor(tm / 60)).padStart(2, '0') +
    ':' +
    String(tm % 60).padStart(2, '0') +
    '   ·   ' +
    weatherNames[t.sky || 1] +
    '   ·   ' +
    (t.meters / 1000).toFixed(1) +
    ' km'
  $('instruction').textContent = t.servicing
    ? 'Service active · G for garage'
    : d == null
      ? 'North exits · Ocean Drive or Canyon Road'
      : next
        ? next.name + ' · ' + (Math.abs(next.d - d) / 1000).toFixed(1) + ' km'
        : 'Return to Caldera'
  if (d != null) {
    $('street').textContent = region(d)
    $('district').textContent =
      (onSpur(t.place) ? 'Canyon trail' : surface(d)) +
      (t.challenge ? ' · Clean ' + (t.clean / 1000).toFixed(1) + '/2 km' : '')
  }
  if (c && [2, 6].includes(t.mood))
    $('instruction').textContent +=
      ' · ' +
      (c.gear || 'N') +
      ' / ' +
      Math.round(c.rpm) +
      ' rpm' +
      (c.manual && c.kind === 12 ? '  [ ]' : '')
  if (c)
    $('carname').textContent =
      modelName(c.kind) +
      '  ·  ' +
      (specs[c.kind].engine === 'Electric' ? 'EV ' : 'Fuel ') +
      Math.ceil(c.energy ?? 100) +
      '%'
}
