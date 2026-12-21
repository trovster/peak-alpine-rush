import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, appType: 'custom' })
const { Skier, LANE_WIDTH } = await server.ssrLoadModule('/src/game/Skier.ts')
const { Run, BASE_SPEED, MAX_SPEED, speedAt } = await server.ssrLoadModule('/src/game/Run.ts')
after(() => server.close())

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
  for (let t = 0; t < 0.15; t += 1 / 60) {
    s.update(1 / 60)
    assert(s.x <= LANE_WIDTH)
  }
  assert(s.x > LANE_WIDTH * 0.9, `x=${s.x}`)
  for (let i = 0; i < 60; i++) s.update(1 / 60)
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
