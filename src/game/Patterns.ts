/** Metres between rows of the course. At top speed (34 m/s) that is 0.24 s: enough for one lane change per row. */
export const ROW = 8

/**
 * One character a lane (left, middle, right), one row every ROW metres, in the order the skier meets them.
 *  .  clear            T  tree (hard)      P  lift pylon (hard)
 *  R  rock (hop it)    S  snowman (hop it) F  fence (hop it)
 *  ~  banner (tuck)    ^  ramp             |  rail (a run of them is one long rail)
 *  *  coin             B  boost            H  shield
 * Hard obstacles are the only ones a lane change must avoid; everything else can be jumped or tucked.
 */
export type Kind = 'T' | 'P' | 'R' | 'S' | 'F' | '~' | '^' | '|' | '*' | 'B' | 'H'

export interface Pattern {
  /** first difficulty tier this pattern appears in (0..3) */
  tier: number
  rows: string[]
}

export const PATTERNS: Pattern[] = [
  { tier: 0, rows: ['.T.'] },
  { tier: 0, rows: ['T..', '..T'] },
  { tier: 0, rows: ['R..'] },
  { tier: 0, rows: ['..S'] },
  { tier: 0, rows: ['TT.'] },
  { tier: 0, rows: ['*..', '*..', '*..', '*..'] },
  { tier: 0, rows: ['.*.', '.*.', '..*', '..*'] },
  { tier: 0, rows: ['.^.', '...'] },
  { tier: 0, rows: ['|..', '|..', '|..', '|..'] },
  { tier: 1, rows: ['FFF'] },
  { tier: 1, rows: ['~~~'] },
  { tier: 1, rows: ['T.T', '.T.'] },
  { tier: 1, rows: ['.S.', 'S..', '..R'] },
  { tier: 1, rows: ['.|.', '.|.', '.|.', '.|.', '...', 'R.R'] },
  { tier: 1, rows: ['^..', '...', '..T'] },
  { tier: 2, rows: ['T.T', '~~~'] },
  { tier: 2, rows: ['R.R', '.F.', 'T..'] },
  { tier: 2, rows: ['P..', '..P', 'P..'] },
  { tier: 2, rows: ['|..', '|..', '|..', '|..', '|..', 'T..'] },
  { tier: 2, rows: ['.^.', '...', '...', 'T.T'] },
  { tier: 3, rows: ['T.T', '.T.', 'T.T'] },
  { tier: 3, rows: ['F.F', '.R.', 'T..', '~~~'] },
  { tier: 3, rows: ['.T.', 'T.T', '.|.', '.|.', '.|.', 'T.T'] },
]
