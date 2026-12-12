import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sampleTimes,
  step,
  tune,
  angle3,
  calibrate,
  signature,
  dtw,
  compare,
  OneEuro,
  rates,
} from '../webapp/motion.mjs'
import { exercises, Counter } from '../webapp/engine.mjs'
for (const hz of [15, 24, 25, 30, 60]) {
  test('source timeline ' + hz, () => {
    const times = Array.from({ length: hz * 3 }, (_, i) => i / hz)
    for (const [, , target] of Object.values(rates)) {
      const selected = sampleTimes(times, 3, target)
      assert.equal(selected.length, Math.min(hz, target) * 3)
      assert.equal(new Set(selected).size, selected.length)
      assert.ok(selected.every((t) => times.includes(t)))
    }
    assert.equal(step(times, 0, 1, 3, hz), times[1])
    assert.equal(step(times, times.at(-1), 1, 3, hz), times.at(-1))
    assert.equal(step(times, 0, -1, 3, hz), 0)
  })
  for (const ex of exercises)
    test(ex.name + ' smooth cycles ' + hz + ' fps', () => {
      const c = new Counter(ex)
      const sign = Math.sign(ex.turn - ex.start)
      const a = ex.start - sign * 8,
        b = ex.turn + sign * 8
      for (let i = 0; i <= hz * 10; i++) {
        const value = a + (b - a) * (0.5 - 0.5 * Math.cos((Math.PI * i) / hz)) + Math.sin(31 * i) * 1.5
        c.update(i / hz, value)
      }
      assert.equal(c.reps.length, 5)
      assert.ok(c.reps[3].calibrated)
    })
}
test('one euro attenuates jitter and resets on interruption', () => {
  const f = new OneEuro()
  f.push(0, 100)
  assert.ok(f.push(0.02, 102) < 101)
  assert.equal(f.push(0.9, 150), 150)
})
test('gap and side changes cannot complete a cycle', () => {
  for (const swap of [false, true]) {
    const c = new Counter(exercises[0])
    for (let i = 0; i < 90; i++)
      c.update(i / 30, i < 15 || i >= 55 ? 170 : !swap && i >= 35 ? null : 90, swap && i >= 35 ? 1 : 0)
    assert.equal(c.reps.length, 0)
  }
})
test('calibration excludes uncertain reps and never relaxes threshold', () => {
  const ex = exercises[0],
    r = { edge: 174, range: 75, side: 0 }
  assert.equal(calibrate(ex, [r, r, { ...r, estimated: true }], 0), null)
  assert.equal(calibrate(ex, [r, r, r], 0).start, 159)
  assert.equal(calibrate(ex, [r, r, r], 1), null)
})
test('3D geometry and missing data', () => {
  const pts = [
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
  ]
  assert.equal(angle3(pts, [0, 1, 2]), 90)
  pts[0].visibility = 0.3
  assert.equal(angle3(pts, [0, 1, 2]), null)
  assert.equal(angle3(null, [0, 1, 2]), null)
})
test('DTW aligns time shifts and rejects weak examples', () => {
  const frames = Array.from({ length: 61 }, (_, i) => ({
    value: 150 - 60 * Math.sin((Math.PI * i) / 60),
    t: i / 30,
  }))
  const rep = { start: 0, end: 2, side: 0 }
  const sig = signature(rep, frames)
  assert.equal(dtw(sig, sig), 0)
  assert.ok(
    dtw(
      sig,
      sig.map(([x]) => [x + 30]),
    ) > 10,
  )
  assert.equal(signature({ ...rep, estimated: true }, frames), null)
  compare(exercises[0], [rep], frames, { side: 1, curve: sig })
  assert.equal(rep.match, undefined)
  compare(exercises[0], [rep], frames, { side: 0, curve: sig })
  assert.equal(rep.match, 100)
})
test('auto throttling recovers', () => {
  assert.ok(tune(30, 80) < 15)
  assert.ok(tune(15, 15) > 15)
  assert.equal(tune(30, 5), 30)
})
test('60 FPS WebM millisecond timestamps include 150 ms turns', () => {
  const c = new Counter(exercises[0])
  for (let i = 0; i < 480; i++) {
    const t = Math.round(i * 1000 / 60) / 1000
    const phase = (t + 0.0002) % 2
    c.update(t, phase > 0.45 && phase < 1.25 ? 90 : 180)
  }
  assert.equal(c.reps.length, 4)
})
