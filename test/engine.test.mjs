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

import { annotate, report, phases, gaps, profile } from '../webapp/analysis.mjs'
test('short tracking loss preserves a cut opening, not a full rep', () => {
  const c = new Counter(exercises[2])
  ;[107, 96, 94, null, 75, 80, 90, 108, 135, 175, 175, 175].forEach((v, i) => c.update(i / 10, v))
  assert.ok(c.initialPartial.end)
  assert.equal(c.reps.length, 0)
})
test('reject long tracking gap in opening', () => {
  const c = new Counter(exercises[2])
  c.update(0, 60)
  c.update(1, null)
  c.update(2, 170)
  assert.equal(c.initialPartial, null)
})
test('a sustained near-threshold squat is provisional', () => {
  const c = new Counter(exercises[0])
  for (let i = 0; i < 30; i++) c.update(i / 10, i < 6 || i > 20 ? 172 : 120)
  assert.equal(c.reps.length, 1)
  assert.equal(c.reps[0].estimated, true)
})
test('brief angle spike or shallow motion does not count', () => {
  for (const angles of [[175, 175, 175, 90, 175, 175, 175, 175, 175, 175], Array(10).fill(142)]) {
    const c = new Counter(exercises[0])
    c.update(0, 174)
    angles.forEach((v, i) => c.update(0.1 + i / 10, v))
    c.update(1.2, 175)
    assert.equal(c.reps.length, 0)
  }
})
test('push-up framing uses orientation relative to torso', () => {
  const p = Array.from({ length: 33 }, () => [0.5, 0.5, 1])
  p[11] = [0.2, 0.5, 1]
  p[12] = [0.41, 0.51, 1]
  p[23] = [0.5, 0.5, 1]
  assert.equal(framing(p, exercises[2], 0, 640, 360), '')
})
const reps = [0, 2, 4].map((start) => ({ start, turn: start + 1, end: start + 2, range: 60, side: 0 }))
const frames = Array.from({ length: 61 }, (_, i) => ({
  t: i / 10,
  issue: '',
  value: 100,
  diff: 0,
  info: { torso: 178 },
}))
test('score requires 3 reliable reps and excludes estimated reps', () => {
  assert.equal(report(exercises[0], reps, frames).score, 100)
  assert.equal(report(exercises[0], reps.slice(0, 2), frames).score, null)
  assert.equal(
    report(
      exercises[0],
      reps.map((r) => ({ ...r, estimated: true })),
      frames,
    ).score,
    null,
  )
})
test('no technique verdict with missing landmarks and gaps merge', () => {
  const missed = frames.map((f) => ({ ...f, issue: f.t < 1 ? 'lost' : '' }))
  const a = annotate(exercises[0], reps[0], missed)
  assert.equal(a.uncertain, true)
  assert.equal(gaps(missed).length, 1)
  assert.equal(profile(exercises[0], missed[0], 640, 480), null)
})
test('cue tracks an affected joint and two-sided comparison', () => {
  const a = annotate(
    exercises[2],
    reps[0],
    frames.map((f) => ({ ...f, info: { torso: 145 } })),
  )
  assert.ok(a.focus.includes(23))
  assert.ok(
    annotate(
      exercises[4],
      reps[0],
      frames.map((f) => ({ ...f, diff: 24 })),
    ).notes.length,
  )
})
for (const ex of exercises)
  test(ex.name + ' has labels, guide, report and no false cue on neutral data', () => {
    assert.ok(phases[ex.id].length === 2 && ex.muscle && ex.tip)
    assert.equal(report(ex, reps, frames).reps[0].notes.length, 0)
  })
test('112 distinct entries have searchable metadata and supported illustrations', () => {
  assert.equal(exercises.length, 112)
  assert.equal(new Set(exercises.map((e) => e.name)).size, 112)
  assert.equal(new Set(exercises.map((e) => e.tip)).size, 112)
  exercises.forEach((e, i) => {
    assert.equal(e.id, i)
    assert.ok(e.vi && e.gear && e.family >= 0 && e.family < 30 && e.view, e.name)
    assert.ok(Math.abs(e.start - e.turn) >= 10 && e.start <= 172 && e.turn <= 172, e.name)
    assert.equal(measure(Array(33).fill(null), e, 640, 480).value, null)
  })
})
