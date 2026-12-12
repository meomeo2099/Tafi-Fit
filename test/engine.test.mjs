import test from 'node:test'
import assert from 'node:assert/strict'
import { angle, exercises, framing, measure, Counter } from '../webapp/engine.mjs'
for (const e of exercises) {
  test(e.name + ' full cycles, partial cycles, signal loss, static hold', () => {
    const c = new Counter(e),
      d = Math.sign(e.turn - e.start)
    const rest = e.start - 8 * d,
      peak = e.turn + 8 * d
    let t = 0
    const hold = (x, n = 10) => {
      for (let i = 0; i < n; i++) c.update((t += 0.1), x)
    }
    hold(peak)
    hold(rest)
    hold(rest)
    hold(null)
    hold(peak)
    hold(rest)
    assert.equal(c.reps.length, 0)
    hold(peak)
    hold(rest)
    hold(peak)
    hold(rest)
    assert.equal(c.reps.length, 2)
    assert.ok(c.reps.every((r) => r.start < r.turn && r.turn < r.end))
    hold(peak)
    t = 0
    hold(rest)
    assert.equal(c.reps.length, 2)
  })
}
test('angle accounts for landscape aspect ratio and coincident joints', () => {
  assert.equal(angle([0, 0], [0.5, 0], [0.5, 1], 1920, 1080), 90)
  assert.equal(angle([0, 0], [0, 0], [0.5, 1], 1920, 1080), null)
  assert.ok(Math.abs(angle([0, 0], [0.5, 0], [0, 1], 200, 100) - 45) < 0.001)
})
test('side remains locked across occlusion', () => {
  const p = []
  p[24] = [0.4, 0.4, 0.8]
  p[26] = [0.6, 0.4, 0.8]
  p[28] = [0.6, 0.7, 0.8]
  assert.equal(measure(p, exercises[0], 320, 240).value, 90)
  assert.equal(measure(p, exercises[0], 320, 240, 0).value, null)
  assert.ok(framing(p, exercises[0], 1, 320, 240))
})
