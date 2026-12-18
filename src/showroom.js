import { specs, showroom } from './fleet.js'
import { colors, createCar } from './sim.js'

const element = (id) => document.getElementById(id)
export function collection(game) {
  let index = 0,
    color = 0
  const samples = new Map()
  function preview() {
    const kind = showroom[index]
    const { series, name, drive, engine, speed, accel, grip, paint } = specs[kind]
    if (!samples.has(kind)) samples.set(kind, createCar(0, 0, 0, kind, paint))
    const car = samples.get(kind),
      current = game.car
    Object.assign(car, {
      x: current.x,
      z: current.z,
      y: current.y,
      h: current.h,
      color,
      personal: true,
      turn: -0.35,
    })
    element('edition').textContent =
      String(index + 1).padStart(2, '0') + '   /   ' + showroom.length + '     •     ' + series
    element('model').textContent = name
    element('layout').textContent = drive + '   /   ' + engine
    const m = specs[kind]
    element('sizeLine').textContent =
      [m.length, m.width, m.height].map((v) => Math.round(v * 1000)).join(' × ') +
      ' mm   ·   ' +
      Math.round(m.wheelbase * 1000) +
      ' mm wheelbase'
    for (const [id, v] of [
      ['pace', speed / 67],
      ['launch', accel / 16.6],
      ['handling', grip / 9.2],
    ])
      element(id).style.width = Math.min(100, 100 * v) + '%'
    element('finishes').replaceChildren(
      ...[...new Set([paint, ...colors])].map((value) => {
        const el = document.createElement('button')
        const rgb = '#' + value.toString(16).padStart(6, '0')
        el.style.backgroundColor = rgb
        el.setAttribute('aria-label', 'Finish ' + rgb)
        el.setAttribute('aria-pressed', String(color === value))
        el.onclick = () => {
          color = value
          preview()
          el.blur()
        }
        return el
      })
    )
  }
  function browse(by) {
    index = (showroom.length + index + by) % showroom.length
    if (showroom[index] === 17 && !(game.save.kmMeters >= 3000)) return browse(by)
    color = specs[showroom[index]].paint
    preview()
  }
  return {
    get car() {
      return samples.get(showroom[index])
    },
    begin() {
      if (!game.car || game.car !== game.home) {
        game.announce('Personal collection', 'Press R on foot to call your own car')
        return false
      }
      if (game.timer || Math.abs(game.car.v) > 0.8 || game.car.air || game.access) {
        game.announce(
          'Collection unavailable',
          game.timer ? 'Finish the race first' : 'Stop to change cars'
        )
        return false
      }
      index = showroom.indexOf(game.car.kind)
      color = game.car.color
      preview()
      return true
    },
    browse,
    drive() {
      return game.chooseCar(showroom[index], color)
    },
  }
}
