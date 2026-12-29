// The parts of the body drawing that are muscles. Hands, hair and so on are not.
const MUSCLE_NAMES: Record<string, string> = {
  'chest': 'Chest',
  'deltoids': 'Shoulders',
  'biceps': 'Biceps',
  'triceps': 'Triceps',
  'forearm': 'Forearms',
  'abs': 'Abs',
  'obliques': 'Side abs',
  'trapezius': 'Traps',
  'upper-back': 'Upper back',
  'lower-back': 'Lower back',
  'gluteal': 'Glutes',
  'quadriceps': 'Front thighs',
  'hamstring': 'Back thighs',
  'adductors': 'Inner thighs',
  'calves': 'Calves'
}

export interface Exercise {
  name: string
  sets: StrengthSet[]
  // Undefined when Splits does not know the exercise.
  muscles?: Muscles
}

export interface MuscleWork {
  muscle: string
  name: string
  // Sets that train it mainly, and sets in which it only helps.
  main: number
  also: number
}

// What the mouse is on, or what was clicked: an exercise or a muscle.
export interface GymChoice {
  kind: 'exercise' | 'muscle'
  name: string
}

export function muscleName(muscle: string): string {
  const name = MUSCLE_NAMES[muscle]
  return name === undefined ? '' : name
}

// COROS sends the sets in the order they were done, so an exercise can come back later.
export function groupExercises(sets: StrengthSet[], muscles: Record<string, Muscles>): Exercise[] {
  const list: Exercise[] = []
  for (const set of sets) {
    let exercise = list.find(candidate => candidate.name === set.exercise)
    if (exercise === undefined) {
      exercise = { name: set.exercise, sets: [], muscles: muscles[set.exercise] }
      list.push(exercise)
    }
    exercise.sets.push(set)
  }
  return list
}

// The most trained muscle is first.
export function countMuscles(exercises: Exercise[]): MuscleWork[] {
  const list: MuscleWork[] = []
  const add = (muscle: string, main: number, also: number) => {
    let work = list.find(candidate => candidate.muscle === muscle)
    if (work === undefined) {
      work = { muscle, name: muscleName(muscle), main: 0, also: 0 }
      list.push(work)
    }
    work.main += main
    work.also += also
  }
  for (const exercise of exercises) {
    if (exercise.muscles === undefined) {
      continue
    }
    exercise.muscles.main.forEach(muscle => add(muscle, exercise.sets.length, 0))
    exercise.muscles.also.forEach(muscle => add(muscle, 0, exercise.sets.length))
  }
  return list.sort((one, other) => other.main - one.main || other.also - one.also)
}

// In reps. A set without reps, like a plank, counts one for every three seconds.
export function setWidth(set: StrengthSet): number {
  return Math.max(1, set.reps === null ? Math.round(set.duration_s / 3) : set.reps)
}

export function totalWidth(sets: StrengthSet[]): number {
  return sets.reduce((sum, set) => sum + setWidth(set), 0)
}

// Null when no set has a weight, which is not the same as 0 kg.
export function liftedKg(exercises: Exercise[]): number | null {
  let total: number | null = null
  for (const set of exercises.flatMap(exercise => exercise.sets)) {
    if (set.reps !== null && set.weight_kg !== null) {
      total = Number(total) + set.reps * set.weight_kg
    }
  }
  return total
}
