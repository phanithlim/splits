// How a body moves at its usual speed.
export interface Gait {
  // Full steps, left and right, in a second.
  perSecond: number
  // How far one full step goes, in heights of the person.
  stride: number
  // How far a leg swings, and around which angle. All angles are 0 straight down, and more is forward.
  leg: number
  legMiddle: number
  knee: number
  kneeSwing: number
  arm: number
  elbow: number
  lean: number
  // How high both feet are over the ground between two steps.
  flight: number
}

export const RUN: Gait = { perSecond: 1.35, stride: 1.25, leg: 0.68, legMiddle: 0.2, knee: 0.3, kneeSwing: 1.45, arm: 0.72, elbow: 1.6, lean: 0.17, flight: 0.05 }
export const WALK: Gait = { perSecond: 0.9, stride: 0.88, leg: 0.42, legMiddle: 0.04, knee: 0.1, kneeSwing: 0.85, arm: 0.42, elbow: 0.4, lean: 0.04, flight: 0 }
// For each turn of the pedals the wheels turn twice.
const RIDE = { perSecond: 1.05, stride: 2.39 }
// Nobody moves the legs much quicker or slower than this.
const QUICKNESS = { least: 0.8, most: 1.3 }
const REACH = { least: 0.75, most: 1.4 }

function gaitOf(travel: Travel): Pick<Gait, 'perSecond' | 'stride'> {
  if (travel === 'ride') {
    return RIDE
  }
  return travel === 'run' ? RUN : WALK
}

// The speed that looks right, in heights of the person for each second.
export function usualSpeed(travel: Travel): number {
  const { perSecond, stride } = gaitOf(travel)
  return perSecond * stride
}

// At another speed the steps are quicker and also longer, so the feet do not slide over the ground.
export function stepsAt(travel: Travel, speed: number): { perSecond: number, reach: number } {
  const more = speed / usualSpeed(travel)
  const quick = Math.min(QUICKNESS.most, Math.max(QUICKNESS.least, travel === 'ride' ? more : Math.sqrt(more)))
  return { perSecond: gaitOf(travel).perSecond * quick, reach: Math.min(REACH.most, Math.max(REACH.least, more / quick)) }
}
