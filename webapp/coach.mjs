import { exercises } from './engine.mjs'
export const fields = {
  weight: 'Cân nặng',
  chest: 'Ngực',
  waist: 'Eo',
  belly: 'Bụng',
  hips: 'Mông',
  arm: 'Bắp tay',
  thigh: 'Đùi',
  calf: 'Bắp chân',
  neck: 'Cổ',
}
export const goals = ['Tăng cơ', 'Giảm mỡ', 'Sức mạnh', 'Duy trì', 'Ưu tiên nhóm cơ', 'Tại nhà']
export const groups = [...new Set(exercises.map((e) => e.group))]
export const gear = [...new Set(exercises.map((e) => e.gear))]
export const person = (name) => ({ name, config: {}, measurements: {}, workouts: {}, sessions: [] })
export const fresh = (sessions = []) => ({
  rev: 0,
  active: 'first',
  people: { first: { ...person('Tôi'), sessions } },
})
export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function shift(day, n) {
  const d = new Date(day + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return iso(d)
}
export const weekday = (day) => (new Date(day + 'T12:00:00').getDay() + 6) % 7
export function number(s, min, max) {
  if (!/^\d+([.,]\d{1,2})?$/.test(String(s).trim())) throw Error('Nhập số hợp lệ, tối đa 2 chữ số thập phân.')
  const n = Number(String(s).replace(',', '.'))
  if (n < min || n > max) throw Error('Giá trị cần từ ' + min + ' đến ' + max + '.')
  return n
}
const splits = {
  'Toàn thân': ['Chân', 'Ngực', 'Lưng', 'Mông', 'Vai', 'Bụng', 'Tay'],
  'Thân trên': ['Ngực', 'Lưng', 'Vai', 'Tay', 'Lưng', 'Ngực', 'Tay'],
  'Thân dưới': ['Chân', 'Mông', 'Chân', 'Bụng', 'Mông', 'Chân', 'Bụng'],
  Đẩy: ['Ngực', 'Vai', 'Tay', 'Ngực', 'Vai', 'Tay', 'Ngực'],
  Kéo: ['Lưng', 'Tay', 'Lưng', 'Vai', 'Tay', 'Lưng', 'Tay'],
  Chân: ['Chân', 'Mông', 'Chân', 'Bụng', 'Mông', 'Chân', 'Bụng'],
}
const upper = ['Thân trên', 'Thân dưới'],
  ppl = ['Đẩy', 'Kéo', 'Chân']
export function routine(c, day) {
  const slot = c.days.indexOf(day)
  if (slot < 0) return null
  const mode =
    c.mode === 'Tự động' && c.goal === goals[5]
      ? 'Toàn thân'
      : c.mode === 'Tự động'
        ? ['', 'Toàn thân', 'Toàn thân', 'PPL', 'Trên / dưới', 'Kết hợp', 'PPL', 'Toàn thân'][c.days.length]
        : c.mode
  const order =
    mode === 'PPL'
      ? ppl
      : mode === 'Trên / dưới'
        ? upper
        : mode === 'Kết hợp'
          ? [...ppl, ...upper]
          : ['Toàn thân']
  const title = order[slot % order.length]
  const types = [...splits[title]]
  if (c.goal === goals[4] && (slot % 2 === 0 || types.includes(c.focus))) types.unshift(c.focus)
  const count = { 20: 3, 30: 4, 45: 5, 60: 6, 75: 7 }[c.minutes]
  const pool = exercises.filter(
    (e) =>
      c.gears.includes(e.gear) &&
      (title !== 'Đẩy' || ((e.group !== 'Tay' || e.family === 7) && e.family !== 24)) &&
      (title !== 'Kéo' || ((e.group !== 'Tay' || e.family !== 7) && (e.group !== 'Vai' || e.family === 24))),
  )
  const items = []
  for (const group of types) {
    const choices = pool.filter((e) => e.group === group && !items.some((i) => i.id === e.id))
    if (!choices.length) continue
    const e = choices[Math.floor(slot / order.length) % choices.length]
    items.push(prescription(e.id, c))
    if (items.length >= count) break
  }
  return { title, items }
}
export function prescription(id, c) {
  return {
    id,
    sets: c.minutes <= 30 ? 2 : c.goal === goals[2] ? 4 : 3,
    reps: [10, 12, 6, 10, 10, 12][goals.indexOf(c.goal)] || 10,
    logs: [],
  }
}
export function plan(c, start) {
  const week = Array.from({ length: 7 }, (_, day) => routine(c, day))
  if (week.some((r) => r && !r.items.length))
    throw Error('Thiếu bài phù hợp. Chọn thêm dụng cụ hoặc đổi chế độ.')
  return { ...c, week, start }
}
export function daily(p, date) {
  if (p.workouts[date]) return p.workouts[date]
  const c = p.config
  return c.week && date >= c.start ? c.week[weekday(date)] : null
}
export const done = (r) => !!r?.items.length && r.items.every((i) => i.logs.length >= i.sets)
export const started = (r) => r?.items.some((i) => i.logs.length)
export function move(p, from, to) {
  const r = daily(p, from)
  if (!r?.items.length || started(r) || daily(p, to)?.items.length || to <= from)
    throw Error('Chọn ngày nghỉ sau buổi chưa tập.')
  p.workouts[to] = JSON.parse(JSON.stringify(r))
  p.workouts[from] = { title: 'Đã dời sang ' + to, items: [] }
}
export function nextFree(p, from) {
  for (let i = 1; i <= 28; i++) {
    const date = shift(from, i)
    if (!daily(p, date)?.items.length) return date
  }
  return null
}
export function previous(p, id, before) {
  for (const day of Object.keys(p.workouts).sort().reverse()) {
    if (day >= before) continue
    const item = p.workouts[day].items.find((x) => x.id === id && x.logs.length)
    if (item) return item
  }
  return null
}
export function suggestions(item) {
  if (!item) return ''
  const last = item.logs.at(-1)
  const more = done({ items: [item] }) && item.logs.every((l) => l.reps >= item.reps && l.kg === last.kg)
  return (
    'Lần trước ' +
    last.reps +
    ' rep · ' +
    last.kg +
    ' kg. ' +
    (more && last.kg > 0
      ? 'Đã đạt mục tiêu. Có thể cân nhắc tăng mức nhỏ nhất nếu thấy thoải mái.'
      : 'Có thể giữ mức cũ và điều chỉnh theo thể trạng.')
  )
}
export function reminders(state, now = new Date()) {
  const times = new Set()
  for (const p of Object.values(state.people)) {
    if (!p.config.alarm) continue
    for (let i = 0; i < 28; i++) {
      const day = shift(iso(now), i),
        r = daily(p, day)
      const t = new Date(day + 'T' + p.config.alarm + ':00').getTime()
      if (t > now.getTime() && r?.items.length && !done(r)) times.add(t)
    }
  }
  return [...times].sort((a, b) => a - b).slice(0, 60)
}
// Move at most one missed workout per day. Never shift logged or future workouts.
export function catchUp(p, today) {
  const c = p.config
  if (!c.autoMove || !c.week || c.lastCheck === today) return false
  c.lastCheck = today
  for (let n = 1; n <= 7; n++) {
    const from = shift(today, -n),
      r = daily(p, from)
    if (!r?.items.length || started(r)) continue
    const to = nextFree(p, shift(today, -1))
    if (to) {
      move(p, from, to)
      p.workouts[to].title = r.title.split(' · ')[0] + ' · Bù ' + from
    }
    break
  }
  return true
}
