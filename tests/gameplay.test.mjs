import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom' })
const { Skier, LANE_WIDTH } = await server.ssrLoadModule('/src/game/Skier.ts')
const { Run, Score, BASE_SPEED, MAX_SPEED, MAX_MULTIPLIER, speedAt } = await server.ssrLoadModule('/src/game/Run.ts')
const { Course, START, AHEAD } = await server.ssrLoadModule('/src/game/Course.ts')
const { PATTERNS, ROW } = await server.ssrLoadModule('/src/game/Patterns.ts')
const { Sim } = await server.ssrLoadModule('/src/game/Sim.ts')
after(() => server.close())

const DT = 1 / 60
/** a Sim with a hand-placed course: items at given rows ahead of a clear start */
function sim(items = []) {
  const s = new Sim(1)
  s.course.items = items.map((it, id) => ({ id, done: false, depth: 1.2, x: (it.lane ?? 0) * LANE_WIDTH, lane: 0, ...it, z: START + it.row * ROW }))
  s.course.ensure = () => {} // keep the hand-made course
  s.run.distance = START - 20
  return s
}
const run = (s, secs) => { for (let t = 0; t < secs; t += DT) s.update(DT) }
const runTo = (s, z) => { while (s.z < z) s.update(DT) }
const has = (s, t) => s.events.some((e) => e.t === t)

test('the skier stays within the three lanes', () => {
  const s = new Skier()
  for (let i = 0; i < 5; i++) s.move(-1)
  assert.equal(s.lane, -1)
  for (let i = 0; i < 5; i++) s.move(1)
  assert.equal(s.lane, 1)
})

test('a lane change is nearly complete after 150 ms and never overshoots', () => {
  const s = new Skier()
  s.move(1)
  for (let t = 0; t < 0.15; t += DT) {
    s.update(DT)
    assert(s.x <= LANE_WIDTH)
  }
  assert(s.x > LANE_WIDTH * 0.9, `x=${s.x}`)
  for (let i = 0; i < 60; i++) s.update(DT)
  assert(Math.abs(s.x - LANE_WIDTH) < 0.01)
  assert(Math.abs(s.lean) < 0.01)
})

test('speed ramps up with distance and is capped', () => {
  assert.equal(speedAt(0), BASE_SPEED)
  assert(speedAt(500) > speedAt(100))
  assert.equal(speedAt(1e6), MAX_SPEED)
  const r = new Run()
  r.update(1)
  assert(r.distance > 0)
})

test('the course is always passable by lane changes alone, from any seed and difficulty', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const c = new Course(seed)
    // builds from the very start up to ~9 km, through every difficulty tier
    for (let z = 0; z < 9000; z += 100) c.ensure(z, z)
    const rows = new Map()
    for (const i of c.items) (rows.get(Math.round((i.z - START) / ROW)) ?? rows.set(Math.round((i.z - START) / ROW), []).get(Math.round((i.z - START) / ROW))).push(i)
    let reach = new Set([0, 1, 2])
    const last = Math.max(...rows.keys())
    for (let r = 0; r <= last; r++) {
      const blocked = new Set((rows.get(r) ?? []).filter((i) => i.kind === 'T' || i.kind === 'P').map((i) => i.lane + 1))
      const next = new Set()
      for (let l = 0; l < 3; l++) if (!blocked.has(l) && [l - 1, l, l + 1].some((x) => reach.has(x))) next.add(l)
      assert(next.size, `seed ${seed} row ${r}: no free lane`)
      reach = next
    }
  }
})

test('every pattern is well formed', () => {
  for (const p of PATTERNS) for (const r of p.rows) assert.match(r, /^[.TPRSF~^|*BH]{3}$/)
})

test('the course is built ahead and pruned behind, so it stays a bounded size', () => {
  const c = new Course(7)
  let most = 0
  for (let z = 0; z < 5000; z += 5) {
    c.ensure(z, z)
    c.prune(z)
    most = Math.max(most, c.items.length)
    assert(c.items.every((i) => i.z >= z - 30))
  }
  assert(most < 200, `items: ${most}`)
  assert(c.items.some((i) => i.z > 5000 + AHEAD - ROW * 6))
})

test('the same seed builds the same course', () => {
  const a = new Course(3)
  const b = new Course(3)
  a.ensure(500)
  b.ensure(500)
  assert.deepEqual(a.items.map((i) => [i.kind, i.lane, i.z]), b.items.map((i) => [i.kind, i.lane, i.z]))
})

test('a tree in your lane ends the run; the next lane over is safe', () => {
  const hit = sim([{ kind: 'T', row: 0 }])
  run(hit, 3)
  assert(hit.over && has(hit, 'crash'))
  const miss = sim([{ kind: 'T', row: 0 }])
  miss.act('right')
  run(miss, 3)
  assert(!miss.over)
})

test('a hop clears a rock but not a tree, and running into a rock crashes', () => {
  const rock = sim([{ kind: 'R', row: 0 }])
  runTo(rock, 54.4) // a hop 5.6 m before the rock: it is over it half a second later
  rock.act('jump')
  run(rock, 2)
  assert(!rock.over)
  const hit = sim([{ kind: 'R', row: 0 }])
  run(hit, 3)
  assert(hit.over)
  const tree = sim([{ kind: 'T', row: 0 }])
  tree.act('jump')
  run(tree, 3)
  assert(tree.over)
})

test('tucking passes under a banner; standing up into it crashes', () => {
  const ok = sim([{ kind: '~', row: 0 }])
  ok.act('tuck')
  run(ok, 1.2)
  assert(!ok.over)
  const hit = sim([{ kind: '~', row: 0 }])
  run(hit, 3)
  assert(hit.over)
})

test('a shield absorbs one hit, then the skier is safe for a moment', () => {
  const s = sim([{ kind: 'T', row: 0 }, { kind: 'T', row: 1 }])
  s.shield = true
  run(s, 1.5)
  assert(has(s, 'shieldBreak'))
  assert(!s.shield)
  assert(!s.over) // the second tree came inside the grace period
})

test('coins score, boost speeds the skier up', () => {
  const s = sim([{ kind: '*', row: 0 }, { kind: 'B', row: 1 }])
  const before = s.speed
  run(s, 2.6)
  assert(has(s, 'coin') && has(s, 'boost'))
  assert(s.score.points >= 10)
  assert(s.speed > before * 1.3)
})

test('a ramp launches a jump, a rail is ground for points', () => {
  const r = sim([{ kind: '^', row: 0, depth: 6 }])
  let peak = 0
  for (let t = 0; t < 3.5; t += DT) { r.update(DT); peak = Math.max(peak, r.skier.y) }
  assert(has(r, 'launch'))
  assert(peak > 3, `peak ${peak}`)
  const g = sim(Array.from({ length: 4 }, (_, k) => ({ kind: '|', row: k, depth: ROW })))
  run(g, 2.5)
  assert.equal(g.skier.state, 'grind')
  assert(g.score.points > 0 && g.grinded > 5)
  g.act('jump')
  assert.equal(g.skier.state, 'air')
})

test('landing upright after a flip is clean and scores; landing mid-flip is not', () => {
  const s = new Sim(1)
  s.course.items = []
  s.course.ensure = () => {}
  s.act('jump')
  s.act('jump') // backflip
  run(s, 1.2)
  const land = s.events.find((e) => e.t === 'land')
  assert.equal(land.quality, 'clean')
  assert.deepEqual(land.tricks, ['backflip'])
  assert(land.points >= 400 && s.score.multiplier === 2)

  const bad = new Skier()
  bad.launch(9)
  let landing
  for (let t = 0; t < 1 && !landing; t += DT) {
    bad.pitch = 2 // upside down when the snow arrives
    landing = bad.update(DT)
  }
  assert.equal(landing.quality, 'crash')
})

test('a flip is only started if there is time to finish it', () => {
  const late = new Skier()
  late.launch(9)
  for (let t = 0; t < 0.6; t += DT) late.update(DT) // 0.2 s left in the air
  late.jump()
  assert.deepEqual(late.tricks, [])
  const early = new Skier()
  early.launch(9)
  early.jump()
  assert.deepEqual(early.tricks, ['backflip'])
})

test('a lane change in the air spins the skier', () => {
  const s = new Skier()
  s.launch(9)
  s.move(1)
  assert.deepEqual(s.tricks, ['spin'])
})

test('the multiplier is capped and falls when the combo runs out', () => {
  const sc = new Score()
  for (let i = 0; i < 20; i++) sc.bump()
  assert.equal(sc.multiplier, MAX_MULTIPLIER)
  for (let t = 0; t < 5; t += DT) sc.update(DT)
  assert.equal(sc.multiplier, 1)
})
