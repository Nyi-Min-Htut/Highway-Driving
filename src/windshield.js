import { T, group, canvas, texture } from './render.js'

// The pane and both pivots use the same local metres. Erase the entire
// swept arc between frames, including at low refresh rates.
export function windshield(interior, wipers, slope = 0.8) {
  const pane = group(interior, 0, 0.838, -0.673)
  pane.rotation.x = slope
  const drops = canvas(1024, 352, () => {}),
    ctx = drops.getContext('2d')
  const map = texture(drops)
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1.6, slope > 0.9 ? 0.8 : 0.55),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  )
  mesh.position.set(0, slope > 0.9 ? 0.4 : 0.275, -0.009)
  mesh.renderOrder = 4
  mesh.visible = false
  pane.add(mesh)
  const bead = canvas(32, 40, (c) => {
    const g = c.createRadialGradient(16, 19, 3, 16, 19, 15)
    g.addColorStop(0, 'rgba(142,180,205,.2)')
    g.addColorStop(0.7, 'rgba(37,64,87,.48)')
    g.addColorStop(1, 'rgba(250,255,255,.8)')
    c.fillStyle = g
    c.beginPath()
    c.ellipse(16, 19, 14, 16, 0, 0, 7)
    c.fill()
    c.fillStyle = 'white'
    c.beginPath()
    c.arc(12, 10, 3, 0, 7)
    c.fill()
  })
  let clock,
    phase = 0,
    last = 0,
    dryTime = 6
  return (car, time, rain) => {
    const dt = Math.min(0.12, Math.max(0, time - (clock ?? time - 0.016)))
    clock = time
    if (!dt) return
    // Keep a dry windshield out of the render queue and avoid uploading a blank canvas.
    dryTime = rain > 0 ? 0 : dryTime + dt
    if (dryTime >= 6 && mesh.visible) ctx.clearRect(0, 0, drops.width, drops.height)
    mesh.visible = dryTime < 6
    if (!mesh.visible && !car.wipe && !last && !phase) {
      for (const { mount } of wipers) mount.visible = slope > 0.9
      return
    }
    const speed = car.wipe || 0
    const rate = [rain > 0.65 ? 6.5 : rain > 0.08 ? 4 : 0, 0, 2, 4, 7][speed]
    phase = rate ? (phase + dt * rate) % (Math.PI * 2) : 0
    const angle = 0.706 * (1 - Math.cos(speed === 2 ? Math.min(phase * 2.6, Math.PI * 2) : phase))
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, dt * (rain > 0.03 ? 0.26 : 1.1)) + ')'
    ctx.fillRect(0, 0, 1024, 352)
    ctx.globalCompositeOperation = 'source-over'
    for (let n = Math.floor(rain * dt * 2600 + Math.random()); n > 0; n--) {
      const r = 2 + Math.random() ** 3 * 7
      ctx.drawImage(bead, Math.random() * 1024, Math.random() * 352, r, r * (1.14 + Math.abs(car.v) * 0.01))
    }
    for (const { mount, blade } of wipers) {
      blade.rotation.z = -angle
      mount.visible = slope > 0.9 || rain > 0.04 || angle > 0
      if (angle === last) continue
      ctx.save()
      ctx.translate(512 + mount.position.x * 640, 352)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.strokeStyle = 'black'
      ctx.lineWidth = 300
      ctx.beginPath()
      ctx.arc(0, 0, 192, Math.PI + Math.min(angle, last) + 0.025, Math.PI + Math.max(angle, last) + 0.105)
      ctx.stroke()
      ctx.restore()
    }
    last = angle
    if (mesh.visible) map.needsUpdate = true
  }
}
