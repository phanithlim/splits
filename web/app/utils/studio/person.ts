// A person with real joints, for a world that is seen from above at an angle.
// All lengths are shares of the height of the person.
export interface Joint {
  ahead: number
  right: number
  up: number
}

export type Cloth = 'skin' | 'hair' | 'shirt' | 'shorts' | 'shoe' | 'bike'

export interface Limb {
  from: Joint
  to: Joint
  width: number
  cloth: Cloth
}

export interface Wheel {
  middle: Joint
  r: number
  // How far it has turned.
  turn: number
}

export interface Person {
  limbs: Limb[]
  wheels: Wheel[]
}

// Both from 0 to 1.
export interface Mood {
  // 0 stands still.
  moving: number
  // 1 has the arms up.
  joy: number
  // 1 is a usual step, and more is a longer one.
  reach: number
}

const THIGH = 0.245
const SHIN = 0.24
const HEEL = 0.035
const FOOT = 0.1
const TORSO = 0.27
const UPPER_ARM = 0.155
const FOREARM = 0.14
const HIP = 0.05
const SHOULDER = 0.105
const SIDES = [-1, 1]

// The bike. Its wheels stand on the ground.
const WHEEL = 0.19
const REAR: Joint = { ahead: -0.3, right: 0, up: WHEEL }
const FRONT: Joint = { ahead: 0.33, right: 0, up: WHEEL }
const PEDALS: Joint = { ahead: 0, right: 0, up: 0.17 }
const SADDLE: Joint = { ahead: -0.11, right: 0, up: 0.49 }
const BAR: Joint = { ahead: 0.26, right: 0, up: 0.54 }
const CRANK = 0.09

// The phase is 0 to 1 for each full step.
export function personOf(travel: Travel, phase: number, mood: Mood): Person {
  if (travel === 'ride') {
    return riderOf(phase, mood.joy)
  }
  const person = walkerOf(travel === 'run' ? RUN : WALK, phase * Math.PI * 2, mood)
  if (travel === 'hike') {
    person.limbs.push({ from: { ahead: -0.1, right: 0, up: 0.58 }, to: { ahead: -0.09, right: 0, up: 0.74 }, width: 0.15, cloth: 'shorts' })
  }
  return person
}

function along(from: Joint, long: number, angle: number, right = 0): Joint {
  return { ahead: from.ahead + Math.sin(angle) * long, right: from.right + right, up: from.up - Math.cos(angle) * long }
}

function mixJoint(one: Joint, other: Joint, share: number): Joint {
  return {
    ahead: one.ahead + (other.ahead - one.ahead) * share,
    right: one.right + (other.right - one.right) * share,
    up: one.up + (other.up - one.up) * share
  }
}

function raisedArm(shoulder: Joint, side: number): { elbow: Joint, hand: Joint } {
  return {
    elbow: { ahead: shoulder.ahead, right: side * (SHOULDER + 0.095), up: shoulder.up + 0.115 },
    hand: { ahead: shoulder.ahead + 0.02, right: side * (SHOULDER + 0.15), up: shoulder.up + 0.25 }
  }
}

function headOf(neck: Joint): Limb[] {
  const back = { ahead: neck.ahead - 0.006, right: 0, up: neck.up + 0.114 }
  const face = { ahead: neck.ahead + 0.026, right: 0, up: neck.up + 0.088 }
  return [
    { from: neck, to: face, width: 0.055, cloth: 'skin' },
    { from: face, to: face, width: 0.122, cloth: 'skin' },
    { from: back, to: back, width: 0.126, cloth: 'hair' }
  ]
}

function walkerOf(gait: Gait, phase: number, { moving, joy, reach }: Mood): Person {
  const strength = moving * (1 - joy)
  // Longer steps need wider legs, more arms and more lean.
  const wide = 1 + (reach - 1) * 0.6
  const rest = 1 - strength
  const legs = SIDES.map((side) => {
    const turn = side < 0 ? phase : phase + Math.PI
    const hip: Joint = { ahead: 0, right: side * HIP, up: 0 }
    const thigh = (gait.legMiddle + gait.leg * wide * Math.sin(turn)) * strength + rest * 0.03
    // The knee bends when the leg comes forward, so the foot does not touch the ground.
    const knee = (gait.knee + gait.kneeSwing * Math.max(0, Math.cos(turn + 0.45)) ** 1.4) * strength + rest * 0.03
    const shin = thigh - knee
    const middle = along(hip, THIGH, thigh)
    const ankle = along(middle, SHIN, shin)
    const pitch = shin * (shin < 0 ? 0.85 : 0.5)
    const toe = { ahead: ankle.ahead + Math.cos(pitch) * FOOT, right: ankle.right * 1.1, up: ankle.up - HEEL * 0.6 + Math.sin(pitch) * FOOT }
    return { hip, middle, ankle, toe, turn, side }
  })
  // The lower foot is on the ground, or both are in the air for a moment.
  const lowest = Math.min(...legs.flatMap(leg => [leg.ankle.up, leg.toe.up])) - HEEL
  const jump = gait.flight * reach * Math.max(0, -Math.cos(2 * phase)) * strength
  const lift = (joint: Joint): Joint => ({ ...joint, up: joint.up - lowest + jump })

  const limbs: Limb[] = []
  for (const { hip, middle, ankle, toe } of legs) {
    const half = mixJoint(hip, middle, 0.62)
    limbs.push(
      { from: lift(middle), to: lift(ankle), width: 0.058, cloth: 'skin' },
      { from: lift(hip), to: lift(middle), width: 0.074, cloth: 'skin' },
      { from: lift(hip), to: lift(half), width: 0.098, cloth: 'shorts' },
      { from: lift(ankle), to: lift(toe), width: 0.058, cloth: 'shoe' }
    )
  }

  const pelvis = lift({ ahead: 0, right: 0, up: 0.02 })
  const lean = gait.lean * wide ** 2 * strength
  const chest = { ahead: pelvis.ahead + Math.sin(lean) * TORSO, right: 0, up: pelvis.up + Math.cos(lean) * TORSO }
  limbs.push(
    { from: { ...pelvis, right: -0.025 }, to: { ...pelvis, right: 0.025 }, width: 0.125, cloth: 'shorts' },
    { from: mixJoint(pelvis, chest, 0.2), to: mixJoint(pelvis, chest, 0.78), width: 0.15, cloth: 'shirt' },
    { from: { ...chest, right: -0.055, up: chest.up - 0.03 }, to: { ...chest, right: 0.055, up: chest.up - 0.03 }, width: 0.115, cloth: 'shirt' }
  )
  for (const { turn, side } of legs) {
    // An arm goes against the leg of its side.
    const swing = Math.sin(turn)
    const shoulder: Joint = { ahead: chest.ahead - swing * 0.03 * strength, right: side * SHOULDER, up: chest.up - 0.02 }
    const upper = -(gait.arm * wide * swing + 0.12) * strength
    const elbow = along(shoulder, UPPER_ARM, upper, side * 0.025)
    const hand = along(elbow, FOREARM, upper + gait.elbow * strength + rest * 0.2, side * -0.03 * strength)
    const raised = raisedArm(shoulder, side)
    const bend = mixJoint(elbow, raised.elbow, joy)
    limbs.push(
      { from: bend, to: mixJoint(hand, raised.hand, joy), width: 0.046, cloth: 'skin' },
      { from: shoulder, to: bend, width: 0.052, cloth: 'skin' },
      { from: shoulder, to: mixJoint(shoulder, bend, 0.45), width: 0.066, cloth: 'shirt' }
    )
  }
  limbs.push(...headOf(chest))
  return { limbs, wheels: [] }
}

// Where the knee is between the hip and a pedal.
function kneeOf(hip: Joint, foot: Joint): Joint {
  const ahead = foot.ahead - hip.ahead
  const up = foot.up - hip.up
  const long = Math.min(THIGH + SHIN - 0.002, Math.hypot(ahead, up))
  const angle = Math.acos((THIGH ** 2 + long ** 2 - SHIN ** 2) / (2 * THIGH * long))
  return along(hip, THIGH, Math.atan2(ahead, -up) + angle)
}

function riderOf(phase: number, joy: number): Person {
  const pelvis: Joint = { ahead: SADDLE.ahead, right: 0, up: SADDLE.up + 0.04 }
  const chest: Joint = { ahead: 0.09, right: 0, up: 0.77 }
  const tube = (from: Joint, to: Joint): Limb => ({ from, to, width: 0.026, cloth: 'bike' })
  const neck: Joint = { ahead: 0.24, right: 0, up: 0.46 }
  const seat: Joint = { ahead: -0.095, right: 0, up: 0.43 }
  const limbs: Limb[] = [
    tube(REAR, PEDALS), tube(REAR, seat), tube(PEDALS, SADDLE), tube(PEDALS, neck), tube(seat, neck), tube(FRONT, BAR),
    tube({ ...BAR, right: -0.1 }, { ...BAR, right: 0.1 }),
    { from: { ...SADDLE, ahead: -0.15 }, to: { ...SADDLE, ahead: -0.06 }, width: 0.04, cloth: 'hair' }
  ]
  for (const side of SIDES) {
    // The pedals go forward at the top.
    const turn = -phase * Math.PI * 2 + (side < 0 ? 0 : Math.PI)
    const pedal: Joint = { ahead: PEDALS.ahead + Math.cos(turn) * CRANK, right: side * 0.055, up: PEDALS.up + Math.sin(turn) * CRANK }
    const ankle = { ...pedal, ahead: pedal.ahead - 0.03, up: pedal.up + 0.045 }
    const hip = { ...pelvis, right: side * HIP }
    const knee = kneeOf(hip, ankle)
    const shoulder = { ahead: chest.ahead, right: side * SHOULDER, up: chest.up - 0.02 }
    const raised = raisedArm(shoulder, side)
    // One hand stays on the bar.
    const up = side > 0 ? joy : 0
    const hand = mixJoint({ ahead: BAR.ahead, right: side * 0.1, up: BAR.up + 0.015 }, raised.hand, up)
    const elbow = mixJoint({ ahead: (shoulder.ahead + BAR.ahead) / 2 - 0.03, right: side * 0.13, up: (shoulder.up + BAR.up) / 2 - 0.02 }, raised.elbow, up)
    limbs.push(
      tube({ ...PEDALS, right: side * 0.03 }, pedal),
      { from: knee, to: ankle, width: 0.058, cloth: 'skin' },
      { from: hip, to: knee, width: 0.074, cloth: 'skin' },
      { from: hip, to: mixJoint(hip, knee, 0.62), width: 0.098, cloth: 'shorts' },
      { from: ankle, to: { ...pedal, ahead: pedal.ahead + 0.06, up: pedal.up + 0.02 }, width: 0.055, cloth: 'shoe' },
      { from: elbow, to: hand, width: 0.044, cloth: 'skin' },
      { from: shoulder, to: elbow, width: 0.05, cloth: 'skin' },
      { from: shoulder, to: mixJoint(shoulder, elbow, 0.45), width: 0.064, cloth: 'shirt' }
    )
  }
  limbs.push(
    { from: { ...pelvis, right: -0.025 }, to: { ...pelvis, right: 0.025 }, width: 0.125, cloth: 'shorts' },
    { from: mixJoint(pelvis, chest, 0.2), to: mixJoint(pelvis, chest, 0.9), width: 0.14, cloth: 'shirt' },
    { from: { ...chest, right: -0.055 }, to: { ...chest, right: 0.055 }, width: 0.1, cloth: 'shirt' },
    ...headOf({ ahead: chest.ahead + 0.05, right: 0, up: chest.up + 0.01 })
  )
  // Two full turns of a wheel for each one of the pedals.
  const turn = phase * Math.PI * 4
  return { limbs, wheels: [{ middle: REAR, r: WHEEL, turn }, { middle: FRONT, r: WHEEL, turn }] }
}
