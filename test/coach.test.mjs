import test from 'node:test'
import assert from 'node:assert/strict'
import {
  plan,
  goals,
  gear,
  fresh,
  person,
  number,
  iso,
  weekday,
  shift,
  move,
  daily,
  nextFree,
  done,
  reminders,
  previous,
} from '../webapp/coach.mjs'
import { exercises } from '../webapp/engine.mjs'
const start = '2026-12-07'
const base = {
  goal: goals[0],
  mode: 'Tự động',
  days: [0, 2, 4],
  minutes: 45,
  gears: gear,
  focus: 'Ngực',
  rest: 60,
  alarm: '18:00',
}
for (const goal of goals)
  for (let n = 2; n <= 6; n++)
    test(goal + ' ' + n + ' ngày', () => {
      const days = Array.from({ length: n }, (_, i) => i)
      const gears = goal === 'Tại nhà' ? ['Không tạ'] : gear
      const c = plan({ ...base, goal, days, gears }, start)
      assert.equal(c.week.filter(Boolean).length, n)
      for (const r of c.week.filter(Boolean)) {
        assert.ok(r.items.length > 0)
        assert.equal(new Set(r.items.map((i) => i.id)).size, r.items.length)
        assert.ok(r.items.every((i) => gears.includes(exercises[i.id].gear) && i.logs.length === 0))
      }
    })
test('move one occurrence without changing template, reminders or another profile incorrectly', () => {
  const s = fresh(),
    p = s.people.first
  s.people.other = person('B')
  p.config = plan(base, start)
  const next = nextFree(p, start)
  assert.equal(next, shift(start, 1))
  move(p, start, next)
  assert.equal(daily(p, start).items.length, 0)
  assert.equal(daily(s.people.other, next), null)
  assert.equal(weekday(next), 1)
  const now = new Date(start + 'T08:00:00')
  const times = reminders(s, now)
  assert.equal(times.length, 12)
  assert.equal(iso(new Date(times[0])), next)
  const it = p.workouts[next].items[0]
  it.logs.push({ kg: 25, reps: 8 })
  assert.throws(() => move(p, next, shift(next, 2)))
  assert.equal(daily(p, shift(start, 7)).items[0].logs.length, 0)
  assert.equal(previous(p, it.id, shift(start, 7)).logs[0].kg, 25)
  assert.equal(done(p.workouts[next]), false)
})
test('localized measurement input', () => {
  assert.equal(number('70,25', 0.01, 999), 70.25)
  for (const input of ['0', '-2', '', NaN, '9e9', '10.000', '1000'])
    assert.throws(() => number(input, 0.01, 999))
})
import { catchUp } from '../webapp/coach.mjs'
test('opt-in catch-up does not shift logged workouts or schedule twice', () => {
  const p = person('A')
  p.config = plan({ ...base, autoMove: true }, start)
  const day = shift(start, 1)
  assert.ok(catchUp(p, day))
  assert.ok(daily(p, day).items.length)
  assert.equal(catchUp(p, day), false)
  p.workouts[day].items[0].logs.push({ kg: 0, reps: 5 })
  catchUp(p, shift(day, 1))
  assert.equal(p.workouts[day].items[0].logs.length, 1)
})
