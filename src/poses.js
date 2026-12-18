import { T, V } from './render.js'
import { clamp } from './streets.js'

// Two-link arm solver in shoulder-parent space. Keeping the elbow pole down
// and slightly out gives a relaxed grip over the whole opening arc.
function reachTarget(b, side, target) {
  const arm = b['arm' + side],
    elbow = b['elbow' + side],
    hand = b['wrist' + side]
  arm.parent.updateWorldMatrix(true, false)
  const end = arm.parent.worldToLocal(V(target.x, target.y + 0.056, target.z)).sub(arm.position)
  const a = elbow.position.length(),
    c = hand.position.length()
  const distance = clamp(end.length(), 0.09, a + c - 0.002)
  end.normalize()
  const pole = V(0.48 * side, -1, -0.42)
  pole.addScaledVector(end, -pole.dot(end)).normalize()
  const along = (a * a + distance * distance - c * c) / (2 * distance)
  const elbowGoal = pole
    .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
    .addScaledVector(end, along)
  const q = new T.Quaternion().setFromUnitVectors(
    elbow.position.clone().normalize(),
    elbowGoal.clone().normalize()
  )
  arm.quaternion.slerp(q, target.weight)
  const lower = end.multiplyScalar(distance).sub(elbowGoal).normalize().applyQuaternion(q.invert())
  q.setFromUnitVectors(hand.position.clone().normalize(), lower)
  elbow.quaternion.slerp(q, target.weight)
}
export function actPose(b, scale, shade, pose, phone, talk, time) {
  const {
    seat = 0,
    hip = 0.43,
    duck = 0,
    guard = 0,
    reach = 0,
    strike = 0,
    brace = 0,
    fall = 0,
    recoil = 0,
    stepIn = 0,
    steer = 0,
    roll = 0,
  } = pose
  const lean = duck * 0.87 + 0.28 * reach + 0.26 * strike + 0.85 * fall
  const recline = clamp((0.52 - hip) * 1.27, 0.04, 0.36)
  shade.visible = seat < 0.68
  b.pelvis.position.y += (hip / scale - 0.925) * seat - 0.395 * fall - 0.065 * guard - 0.17 * duck
  b.pelvis.rotation.z += roll * seat + 0.22 * fall
  b.waist.rotation.x += lean * 0.72 - seat * recline - 0.235 * recoil
  b.waist.rotation.y += strike * 0.43 - recoil * 0.39
  b.spine.rotation.x += lean * 0.34 - recoil * 0.24
  b.spine.rotation.y += 0.23 * strike - 0.26 * brace
  b.neck.rotation.x += seat * recline * 0.64 + 0.15 * duck - 0.17 * strike
  b.head.rotation.y += -0.48 * strike + 0.37 * recoil - 0.31 * steer
  b.head.rotation.x += guard * 0.15 + duck * 0.09 - recoil * 0.23
  for (const side of [-1, 1]) {
    const thigh = b['thigh' + side],
      knee = b['knee' + side],
      foot = b['ankle' + side]
    const lead = pose.leg === side ? stepIn : 0
    const sit = Math.min(1, seat + lead * 0.79)
    thigh.rotation.x +=
      -sit * (1.59 + 0.49 * clamp((0.46 - hip) / 0.27, 0, 1)) -
      (side > 0 ? 1.4 : 0.32) * fall -
      guard * (side > 0 ? 0.55 : 0.13) -
      duck * 0.48
    thigh.rotation.z += side * (guard * 0.16 + fall * 0.19 + lead * 0.1)
    knee.rotation.x +=
      sit * (0.87 - 0.14 * clamp((0.46 - hip) / 0.27, 0, 1)) +
      (side > 0 ? 1.27 : 1.84) * fall +
      guard * 0.48 +
      duck * 0.86
    if (side > 0 && pose.kick) {
      thigh.rotation.x -= 1.59 * pose.kick
      knee.rotation.x += 0.88 * Math.sin(Math.PI * pose.kick)
      b.waist.rotation.x -= 0.24 * pose.kick
    }
    foot.rotation.x = -(thigh.rotation.x + knee.rotation.x) * 0.89
    const arm = b['arm' + side],
      lower = b['elbow' + side],
      hand = b['wrist' + side]
    const hit = side < 0 ? strike : 0,
      shield = guard * (1 - hit)
    arm.rotation.x +=
      -seat * (0.87 + side * steer * 0.32) -
      shield * 0.69 -
      hit * 1.64 -
      reach * 0.66 -
      brace * 0.57 +
      recoil * 0.32 -
      0.39 * fall
    arm.rotation.y += -side * (shield * 0.19 + hit * 0.26 + seat * 0.15 + reach * 0.17)
    arm.rotation.z += side * (0.42 * fall + 0.25 * shield + 0.47 * recoil)
    lower.rotation.x -=
      1.38 * shield + 0.16 * hit + 0.47 * brace + 0.36 * reach + seat * (1.02 - side * 0.21 * steer)
    lower.rotation.z -= side * (0.33 * shield + 0.16 * seat)
    hand.rotation.x += seat * 0.5 + shield * 0.35
    b['fingers' + side].rotation.z -= side * (0.68 * guard + 0.44 * seat + 0.39 * reach)
    if (talk) {
      const beat = Math.sin(time * 5.1 + side * 1.6)
      lower.rotation.x -= talk * (0.75 + beat * 0.28)
      arm.rotation.x -= talk * (0.23 + 0.16 * beat)
      arm.rotation.z += side * talk * 0.19
      b.head.rotation.x += talk * 0.026 * Math.sin(time * 5)
    }
  }
  if (pose.grips) for (const side of [-1, 1]) if (pose.grips[side]) reachTarget(b, side, pose.grips[side])
  if (pose.handle) reachTarget(b, pose.handle.side, pose.handle)
  if (pose.contact) reachTarget(b, -1, pose.contact)
  if (phone) reachTarget(b, -1, { ...phone, weight: 1 })
}
