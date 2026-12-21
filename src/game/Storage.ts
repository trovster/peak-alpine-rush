const NS = 'par'

export interface Best {
  score: number
  distance: number
}

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(`${NS}:${key}`)
    return v === null ? fallback : (JSON.parse(v) as T)
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(`${NS}:${key}`, JSON.stringify(value))
  } catch {
    // private mode or full: nothing to save to
  }
}

export const loadBest = () => read<Best>('best', { score: 0, distance: 0 })
export const loadSound = () => read<boolean>('sound', true)
export const saveSound = (on: boolean) => write('sound', on)

/** Record a finished run. Returns the new bests, and whether the score beat the old one. */
export function saveRun(score: number, distance: number) {
  const old = loadBest()
  const best = { score: Math.max(old.score, score), distance: Math.max(old.distance, distance) }
  write('best', best)
  return { best, record: score > old.score }
}
