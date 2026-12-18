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
// Move the driving position forward relative to the long-hood coupe.
specs[12].cabinShift = -0.27
export const showroom = [0, ...models.slice(0, 11).map((_, i) => i + 7)]
export const modelName = (kind) =>
  specs[kind].name + (kind === 12 || kind === 13 ? ' ' + specs[kind].series : '')
export function selectModel(car, kind, color = specs[kind].paint) {
  car.kind = kind
  car.color = color
  return car
}
