import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
})
const { Skier, LANE_WIDTH } = await server.ssrLoadModule('/src/game/Skier.ts')
const { Run, Score, BASE_SPEED, MAX_SPEED, MAX_MULTIPLIER, speedAt } = await server.ssrLoadModule('/src/game/Run.ts')
const { Course, AHEAD } = await server.ssrLoadModule('/src/game/Course.ts')
const { PATTERNS, ROW } = await server.ssrLoadModule('/src/game/Patterns.ts')
const { Sim } = await server.ssrLoadModule('/src/game/Sim.ts')
after(() => server.close())

const { tracks } = await server.ssrLoadModule('/src/game/Tracks.ts')
const START = 60 // fixture reference point
const DT = 1 / 60
/** a Sim with a hand-placed course: items at given rows ahead of a clear start */
function sim(items = []) {
  const s = new Sim(1)
  s.course.items = items.map((it, id) => ({
    id,
    done: false,
    depth: 1.2,
    x: (it.lane ?? 0) * LANE_WIDTH,
    lane: 0,
    ...it,
    z: START + it.row * ROW,
  }))
  s.course.ensure = () => {} // keep the hand-made course
  s.run.distance = START - 20
  return s
}
const run = (s, secs) => {
  for (let t = 0; t < secs; t += DT) s.update(DT)
}
const runTo = (s, z) => {
  while (s.z < z) s.update(DT)
}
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

test('a carve accelerates from rest and keeps its momentum through a quick reversal', () => {
  const s = new Skier()
  s.move(1)
  assert.equal(s.lean, 0)
  s.update(DT)
  assert(s.x > 0 && s.x < 0.1 * LANE_WIDTH)
  const before = s.lean
  s.move(-1)
  assert.equal(s.lean, before)
  for (let i = 0; i < 60; i++) {
    s.update(DT)
    assert(s.x >= 0 && s.x <= LANE_WIDTH)
  }
  assert(s.x < 0.001)
})

test('carve position and lean agree at equal times across different frame rates', () => {
  const states = [30, 60, 120].map((fps) => {
    const s = new Skier()
    s.move(-1)
    for (let i = 0; i < fps / 10; i++) s.update(1 / fps)
    return s
  })
  for (const s of states) {
    assert(Math.abs(s.x - states[0].x) < 1e-9)
    assert(Math.abs(s.lean - states[0].lean) < 1e-9)
  }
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
  for (const track of tracks.keys())
    for (let seed = 1; seed <= 60; seed++) {
      const c = new Course(seed, track)
      // builds from the very start up to ~9 km, through every difficulty tier (rows are kept: nothing is pruned)
      for (let z = 0; z < 9000; z += 100) c.ensure(z)
      const byZ = new Map(c.rows.map((z) => [z, []]))
      for (const i of c.items) byZ.get(i.z).push(i)
      let reach = new Set([0, 1, 2])
      for (const [r, z] of c.rows.entries()) {
        const blocked = new Set(
          byZ
            .get(z)
            .filter((i) => 'TPRSF~'.includes(i.kind))
            .map((i) => i.lane + 1),
        )
        const next = new Set()
        for (let l = 0; l < 3; l++) if (!blocked.has(l) && [l - 1, l, l + 1].some((x) => reach.has(x))) next.add(l)
        assert(next.size, `track ${track} seed ${seed} row ${r}: no free lane`)
        reach = next
      }
    }
})

test('every pattern is well formed', () => {
  for (const p of [...PATTERNS, ...tracks]) for (const r of p.rows) assert.match(r, /^[.TPRSF~^|*BH]{3}$/)
})

test('the course is built ahead and pruned behind, so it stays a bounded size', () => {
  const c = new Course(7)
  let most = 0
  for (let z = 0; z < 5000; z += 5) {
    c.ensure(z)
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
  assert.deepEqual(
    a.items.map((i) => [i.kind, i.lane, i.z]),
    b.items.map((i) => [i.kind, i.lane, i.z]),
  )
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
  const s = sim([
    { kind: 'T', row: 0 },
    { kind: 'T', row: 1 },
  ])
  s.shield = true
  run(s, 1.5)
  assert(has(s, 'shieldBreak'))
  assert(!s.shield)
  assert(!s.over) // the second tree came inside the grace period
})

test('coins score, boost speeds the skier up', () => {
  const s = sim([
    { kind: '*', row: 0 },
    { kind: 'B', row: 1 },
  ])
  const before = s.speed
  run(s, 2.6)
  assert(has(s, 'coin') && has(s, 'boost'))
  assert(s.score.points >= 10)
  assert(s.speed > before * 1.3)
})

test('a ramp launches a jump, a rail is ground for points', () => {
  const r = sim([{ kind: '^', row: 0, depth: 6 }])
  let peak = 0
  for (let t = 0; t < 3.5; t += DT) {
    r.update(DT)
    peak = Math.max(peak, r.skier.y)
  }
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

/** A simple player: plans lanes a few rows ahead, hops rocks, tucks banners. If it can survive, a person can. */
function botPlay(seed, metres, track) {
  const s = new Sim(seed, track)
  let t = 0
  while (!s.over && s.z < metres && t < 600) {
    t += DT
    const sk = s.skier
    const items = s.course.items.filter((i) => !i.done && i.z + i.depth / 2 > s.z)
    if (sk.state !== 'crash') {
      // a lane change takes ~0.15 s: rows nearer than that are already committed
      const rows = s.course.rows.filter((z) => z >= s.z + s.speed * 0.18).slice(0, 8)
      const committed = (l) =>
        items.some((i) => 'TPRSF'.includes(i.kind) && i.lane === l - 1 && i.z - i.depth / 2 < s.z + s.speed * 0.18)
      const blocked = (z, l, kinds) => items.some((i) => kinds.includes(i.kind) && i.lane === l - 1 && i.z === z)
      // good[l]: standing in lane l at the next row, a free lane can be kept to the end of the window
      const plan = (kinds) => {
        let good = [true, true, true]
        for (let r = rows.length - 1; r >= 0; r--)
          good = [0, 1, 2].map((l) => !blocked(rows[r], l, kinds) && [l - 1, l, l + 1].some((n) => good[n]))
        return good
      }
      // prefer lanes with nothing to hop either; settle for hopping when there is no other way
      let good
      for (const obstacles of ['TPRSF~^', 'TPRSF~', 'TPRSF^', 'TP']) {
        good = plan(obstacles)
        if (good.some(Boolean)) break
      }
      const here = sk.lane + 1
      if (!good[here]) {
        const to = [1, 0, 2].filter((l) => good[l]).sort((a, b) => Math.abs(a - here) - Math.abs(b - here))[0]
        if (
          to !== undefined &&
          to !== here &&
          !blocked(rows[0], here + Math.sign(to - here), 'TPRSF') &&
          !committed(here + Math.sign(to - here))
        )
          s.act(to < here ? 'left' : 'right')
      }
      const next = items.filter((i) => i.lane === sk.lane && 'RSF~'.includes(i.kind)).sort((a, b) => a.z - b.z)[0]
      if (next) {
        const tt = (next.z - s.z) / s.speed
        if (next.kind === '~' && tt < 0.45) s.act('tuck')
        else if (next.kind !== '~' && tt < 0.4 && sk.state === 'ground') s.act('jump')
      }
    }
    if (process.env.TRACE && seed === Number(process.env.TRACE) && s.z > Number(process.env.FROM))
      console.log(
        s.z.toFixed(1),
        sk.state,
        'lane',
        sk.lane,
        'x',
        sk.x.toFixed(2),
        'y',
        sk.y.toFixed(2),
        'spd',
        s.speed.toFixed(1),
      )
    s.update(DT)
  }
  return s
}

test('a simple bot survives 3 km of every course it plays', () => {
  const dead = []
  for (const track of tracks.keys())
    for (let seed = 1; seed <= 30; seed++) {
      const s = botPlay(seed, 3000, track)
      if (s.over)
        dead.push(
          `track ${track} seed ${seed} died at ${Math.round(s.z)} m, lane ${s.skier.lane} ${s.skier.state}: ${s.course.items
            .filter((i) => i.z > s.z - 30 && i.z < s.z + 20)
            .sort((a, b) => a.z - b.z)
            .map((i) => i.kind + i.lane + '@' + Math.round(i.z))
            .join(' ')}`,
        )
    }
  assert.deepEqual(dead, [])
})

test('all three runs include rails and ramps and continue past the opening', () => {
  assert.equal(tracks.length, 3)
  const courses = tracks.map((_, i) => new Course(52, i))
  for (const c of courses) {
    c.ensure(2400)
    for (const kind of ['|', '^']) {
      assert(c.items.some((i) => i.kind === kind && i.z < 150))
      assert(c.items.some((i) => i.kind === kind && i.z > 150))
    }
    assert(c.items.some((i) => i.z > 2300 && 'TRFP'.includes(i.kind)))
  }
  assert.equal(new Set(courses.map((c) => c.items.map((i) => i.kind).join(''))).size, 3)
})

test('a grind pays five points per metre times the combo, including fractional steps at high frame rates', () => {
  for (const fps of [30, 60, 120, 144]) {
    const s = sim([{ kind: '|', row: 0, depth: 80 }])
    for (let frame = 0; frame < fps; frame++) s.update(1 / fps)
    assert.equal(s.score.points, Math.floor(s.grinded * 5 * s.score.multiplier))
    assert(s.grinded > 14)
  }
})

test('Pine Valley opening links a ramp backflip into a rail grind and a jump off', () => {
  const s = new Sim(27)
  runTo(s, 42)
  assert(has(s, 'launch'))
  s.act('jump')
  runTo(s, 70)
  assert.equal(s.skier.state, 'grind')
  assert(s.events.some((e) => e.t === 'land' && e.tricks.includes('backflip')))
  assert(s.score.points > 400)
  s.act('jump')
  s.act('tuck')
  runTo(s, 90)
  assert(s.events.some((e) => e.t === 'land' && e.tricks.includes('frontflip')))
  assert(s.score.multiplier >= 3)
})
