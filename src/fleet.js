export const specs = [
  { name: 'Veloce GT', speed: 52, accel: 13, grip: 7.8 },
  { name: 'Riviera LX', speed: 43, accel: 10.3, grip: 8.3 },
  { name: 'Summit 4X', speed: 39, accel: 8.8, grip: 6.2 },
  { name: 'Patrol XR', speed: 48, accel: 12.8, grip: 7.6 },
  { name: 'Tempesta 68', speed: 49, accel: 12.5, grip: 5.56 },
  { name: 'Metro Cab', speed: 41, accel: 9.4, grip: 7.5 },
  { name: 'Lido RS', speed: 44, accel: 11.8, grip: 8.6 },
]
// The scale factors describe the body, relative to its donor platform.
// Speeds, grip and gearing are tuned for the city and its short blocks.
const models = [
  // name, series, chassis, width, height, length, drive, engine, speed, acceleration, cornering, weight, paint
  ['BMW M3', 'E46', 1, 1.0, 0.963, 0.935, 'RWD', 'I6', 55, 12.8, 7.4, 1.01, 0xc8cbce],
  ['BMW M4', 'G82', 1, 1.035, 0.953, 0.982, 'RWD', 'I6 Turbo', 61, 14.7, 7.95, 1.05, 0xc5cb19],
  ['BMW M5', 'F90', 1, 1.04, 0.994, 1.019, 'AWD', 'V8 Turbo', 63, 15.4, 8.7, 1.2, 0x133974],
  ['Rolls-Royce Phantom', 'VIII', 1, 1.085, 1.12, 1.195, 'RWD', 'V12', 50, 9.1, 6.85, 1.68, 0x14171e],
  ['Toyota Century', 'G50', 1, 1.02, 1.042, 1.092, 'RWD', 'V12', 45, 8.55, 6.9, 1.42, 0x131919],
  ['Nissan Skyline GT-R', 'R34', 4, 1.008, 1.043, 0.95, 'AWD', 'I6 Turbo', 58, 13.9, 8.44, 1.03, 0x114fcf],
  ['Nissan GT-R', 'R35', 1, 1.07, 0.946, 0.958, 'AWD', 'V6 Turbo', 67, 16.6, 9.2, 1.15, 0x932224],
  ['Honda Fit', 'RS', 6, 0.951, 1.044, 0.975, 'FWD', 'I4', 39, 8.4, 8.26, 0.74, 0xff691c],
  ['Toyota Wish', 'Z20', 2, 0.952, 0.942, 0.997, 'FWD', 'I4', 42, 8.83, 7.69, 0.94, 0xedeae4],
  ['Xiaomi YU7', 'Max', 2, 1.06, 0.92, 1.07, 'AWD', 'Electric', 64, 15.8, 8.6, 1.43, 0x319385],
  ['Summit Touring', 'Alpine', 2, 1.08, 1.02, 1.1, 'AWD', 'V8 Turbo', 54, 11.5, 7.8, 1.51, 0x5d728b],
  ['Cargo Box', 'L', 2, 1.09, 1, 1.32, 'RWD', 'I6', 33, 7, 6, 2, 0xe8ded1],
  ['Coast Shuttle', 'XL', 2, 1.13, 1.06, 1.58, 'RWD', 'I6', 30, 6.7, 6, 2, 0xdf8030],
]
for (const [name, series, base, sx, sy, sz, drive, engine, speed, accel, grip, weight, paint] of models)
  specs.push({ name, series, base, sx, sy, sz, drive, engine, speed, accel, grip, weight, paint })
Object.assign(specs[0], { series: 'GT', drive: 'RWD', engine: 'V10', weight: 1, paint: 0xba1510 })

specs.push(
  { ...specs[11], series: 'G60', engine: 'V8 hybrid', paint: 0x23212a, speed: 51, skin: 11 },
  { ...specs[14], series: 'GE6 1.3', engine: 'L13A', paint: 0x688db7, speed: 46, skin: 14 },
  {
    ...specs[0],
    name: 'Lamborghini Huracán',
    series: 'EVO',
    drive: 'AWD',
    paint: 0xe35217,
    base: 0,
    speed: 90,
    accel: 16,
    skin: 0,
  }
)
// Reference data supplied for these variants. Tire, damper, drag and
// chassis tuning are estimates. The EVO's 1422 kg is dry, not running mass.
specs[22].dryMass = 1422
for (const [
  id,
  length,
  width,
  height,
  wheelbase,
  mass,
  kw,
  nm,
  redline,
  gearbox,
  frequency,
  damping,
  travel,
  radius,
  cdA,
  engineCode,
] of [
  [12, 4.6, 1.785, 1.36, 2.665, 1560, 206, 392, 8000, '6MT', 1.74, 0.36, 0.114, 0.329, 0.66, 'RB26DETT'],
  [13, 4.69, 1.895, 1.369, 2.776, 1753, 421, 633, 7100, '6DCT', 1.93, 0.41, 0.103, 0.355, 0.58, 'VR38DETT'],
  [
    20,
    5.335,
    1.93,
    1.505,
    3.09,
    2370,
    317,
    510,
    6100,
    'eCVT',
    1.08,
    0.44,
    0.155,
    0.35,
    0.72,
    '5.0 V8 hybrid',
  ],
  [21, 3.9, 1.695, 1.525, 2.5, 1010, 73.55, 127, 6500, 'CVT', 1.38, 0.29, 0.127, 0.293, 0.65, 'L13A'],
  [22, 4.52, 1.933, 1.165, 2.62, 1550, 471, 600, 8500, '7DCT', 2.22, 0.45, 0.084, 0.339, 0.71, '5.2 V10'],
  [16, 4.999, 1.996, 1.6, 3, 2405, 508, 866, 16000, 'EV', 1.49, 0.38, 0.147, 0.365, 0.57, 'Dual motor'],
]) {
  const m = specs[id]
  Object.assign(m, {
    length,
    width,
    height,
    wheelbase,
    mass,
    kw,
    nm,
    redline,
    gearbox,
    frequency,
    damping,
    travel,
    radius,
    cdA,
    engineCode,
    weight: mass / 1550,
  })
}
// Dimensions in metres. Track, unloaded tire radius and overhangs are
// game fits where the source specifies only the overall body envelope.
// Entries with fictional names use the proportions of the source vehicle.
for (const [id, length, width, height, wheelbase, mass, radius] of [
  [0, 4.71, 2.058, 1.159, 2.74, 1550, 0.343],
  [1, 4.906, 1.84, 1.445, 2.83, 1570, 0.334],
  [2, 4.65, 1.88, 1.7, 2.75, 1980, 0.355],
  [3, 4.906, 1.84, 1.445, 2.83, 1690, 0.334],
  [4, 4.875, 1.944, 1.31, 2.75, 1650, 0.35],
  [5, 5.05, 1.87, 1.468, 2.92, 1690, 0.335],
  [6, 4.1, 1.8, 1.465, 2.6, 1190, 0.316],
  [7, 4.492, 1.78, 1.372, 2.731, 1495, 0.326],
  [8, 4.794, 1.887, 1.393, 2.857, 1725, 0.341],
  [9, 4.965, 1.903, 1.473, 2.982, 1855, 0.349],
  [10, 5.762, 2.018, 1.646, 3.552, 2560, 0.398],
  [11, 5.27, 1.89, 1.475, 3.025, 2000, 0.34],
  [14, 3.92, 1.695, 1.525, 2.5, 1050, 0.303],
  [15, 4.59, 1.695, 1.59, 2.75, 1340, 0.317],
  [17, 5.18, 2.01, 1.86, 3.09, 2330, 0.389],
  [18, 6.24, 2.11, 2.64, 3.84, 3050, 0.388],
  [19, 7.37, 2.22, 2.82, 4.62, 4250, 0.414],
]) {
  const m = specs[id]
  Object.assign(m, { length, width, height, wheelbase, mass, radius })
  if (id >= 7) m.weight = mass / 1550
}
// Gameplay estimates for vehicles without a reference powertrain.
// Peak kW, Nm, driven axle and first-gear wheel force ceiling in newtons.
for (const [id, kw, nm, drive, launchForce] of [
  [0, 275, 370, 'RWD', 8600],
  [1, 143, 230, 'FWD', 6900],
  [2, 155, 310, 'AWD', 7600],
  [3, 225, 380, 'AWD', 9500],
  [4, 241, 460, 'RWD', 8200],
  [5, 118, 218, 'RWD', 6000],
  [6, 115, 190, 'FWD', 5600],
  [7, 252, 365, 'RWD', 8400],
  [8, 375, 650, 'RWD', 10800],
  [9, 441, 750, 'AWD', 11500],
  [10, 420, 900, 'RWD', 8450],
  [11, 206, 460, 'RWD', 6600],
  [14, 96, 155, 'FWD', 5400],
  [15, 106, 176, 'FWD', 5900],
  [17, 245, 510, 'AWD', 9000],
  [18, 136, 380, 'RWD', 9500],
  [19, 150, 450, 'RWD', 11200],
])
  Object.assign(specs[id], { kw, nm, drive, launchForce })

// Front track, rear track, axle midpoint relative to the body center (+Z aft),
// nominal tire section and rim diameter in inches.
const stance = [
  [1.69, 1.69, 0.04, 0.305, 20],
  [1.59, 1.59, -0.06, 0.235, 18],
  [1.62, 1.62, -0.01, 0.235, 19],
  [1.59, 1.59, -0.06, 0.235, 18],
  [1.58, 1.58, -0.08, 0.255, 17],
  [1.6, 1.6, -0.115, 0.225, 17],
  [1.54, 1.54, 0.08, 0.205, 17],
  [1.508, 1.525, -0.107, 0.245, 19],
  [1.617, 1.605, -0.105, 0.275, 20],
  [1.626, 1.595, -0.105, 0.285, 20],
  [1.686, 1.676, -0.232, 0.285, 22],
  [1.575, 1.575, -0.095, 0.225, 16],
  [1.482, 1.482, -0.043, 0.255, 18],
  [1.59, 1.6, -0.027, 0.285, 20],
  [1.475, 1.46, 0.079, 0.185, 16],
  [1.48, 1.47, 0.04, 0.195, 15],
  [1.69, 1.7, 0.015, 0.275, 21],
  [1.7, 1.71, -0.015, 0.275, 21],
  [1.78, 1.78, -0.24, 0.265, 19],
  [1.84, 1.84, -0.27, 0.285, 20],
  [1.615, 1.615, -0.105, 0.235, 18],
  [1.49, 1.475, 0.079, 0.175, 14],
  [1.668, 1.62, 0.013, 0.295, 20],
]
for (const [id, m] of specs.entries()) {
  const [frontTrack, rearTrack, bias, tireWidth, rim] = stance[id]
  Object.assign(m, { frontTrack, rearTrack, bias, tireWidth, rim })
  const asset = { 7: 'm3', 10: 'phantom', 12: 'r34', 13: 'r35', 14: 'fit', 21: 'fit' }[id]
  if (asset) Object.assign(m, { asset, sx: 1, sy: 1, sz: id === 14 ? 3.92 / 3.9 : 1 })
  else if (id >= 7) {
    const [w, h, l] = { 0: [2.058, 1.159, 4.71], 1: [1.84, 1.445, 4.98], 2: [1.88, 1.675, 4.79] }[m.base]
    m.sx = m.width / w
    m.sy = m.height / (id >= 18 && id <= 19 ? 2.495 : h)
    m.sz = m.length / l
  }
}
// Door cut and driver's eye measured in the converted bodies.
for (const [id, x, z, edge, sill, belt, top, hip, seat, eye, plate, tail, head] of [
  [7, 0.833, -0.836, 0.498, 0.288, 0.929, 1.305, 0.35, 0.132, 1.071, 0.69, 0.787, 0.688],
  [10, 0.875, -0.794, 0.398, 0.335, 1.097, 1.52, 0.529, 0.212, 1.277, 0.721, 0.867, 0.858],
  [13, 0.842, -0.859, 0.62, 0.27, 0.936, 1.285, 0.36, 0.183, 1.073, 0.549, 0.844, 0.692],
  [14, 0.776, -0.712, 0.376, 0.263, 0.938, 1.426, 0.459, 0.184, 1.176, 0.674, 1.01, 0.696],
  [21, 0.776, -0.712, 0.376, 0.263, 0.938, 1.426, 0.459, 0.184, 1.176, 0.674, 1.01, 0.696],
]) {
  const m = specs[id]
  m.door = { x, z, edge, sill, belt, top, hip, seat, inset: id === 10 ? 0.72 : 0.616 }
  Object.assign(m, { eye, plate, tail, head })
}
// Staggered road tire widths in metres.
const staggered = { 7: [0.225, 0.255], 8: [0.275, 0.285], 13: [0.255, 0.285], 22: [0.245, 0.305] }
export function treadWidth(model, front) {
  return staggered[specs.indexOf(model)]?.[front ? 0 : 1] ?? model.tireWidth
}
export function hubPosition(model, front, side) {
  return {
    x: side * (front ? model.frontTrack : model.rearTrack) * 0.5,
    y: model.radius,
    z: model.bias + (front ? -1 : 1) * model.wheelbase * 0.5,
  }
}

// Dedicated metre-scale model. The mirrors extend beyond the reference body width.
Object.assign(specs[12], { sx: 1, sy: 1, sz: 1, series: 'R34 V-Spec II', rhd: true })
Object.assign(specs[16], { kWh: 101.7, speed: 253 / 3.6 })
// Keep the gearing reference separate from the playable speed limit (m/s).
for (const model of specs) {
  model.weight = model.mass / 1550
  const powerPerTonne = (1000 * model.kw) / model.mass
  model.speedLimit = Math.min(0.84 * model.speed, 20 + 0.14 * powerPerTonne)
}
export const showroom = [0, ...models.slice(0, 11).map((_, i) => i + 7), 20, 21, 22]
export const modelName = (kind) =>
  specs[kind].name + (kind === 12 || kind === 13 || kind >= 20 ? ' ' + specs[kind].series : '')
export function selectModel(car, kind, color = specs[kind].paint) {
  car.kind = kind
  car.color = color
  return car
}
