import { OneEuro, calibrate } from './motion.mjs'
import { variants, originalGear, originalVi, equipment } from './catalog.mjs'
// Angles in image pixels, not independently normalised x and y.
export const joints = {
  knee: [23, 25, 27],
  hip: [11, 23, 25],
  elbow: [11, 13, 15],
  arm: [23, 11, 13],
  spread: [13, 11, 12],
  body: [11, 23, 27],
}
export const labels = {
  knee: 'Gối',
  hip: 'Hông',
  elbow: 'Khuỷu',
  arm: 'Vai',
  spread: 'Cánh tay / vai',
  body: 'Trục thân',
}
export const bones = [
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  ...[0, 1].flatMap((i) =>
    [
      [11, 13],
      [13, 15],
      [23, 25],
      [25, 27],
      [27, 29],
      [29, 31],
      [27, 31],
    ].map((p) => p.map((k) => k + i)),
  ),
]
// name, group, view, metric, start and turn thresholds, framing.
const rows = [
  ['Squat', 'Chân', 'Ngang hông', 'knee', 155, 112, 'Quay từ bên hông, lấy trọn người từ vai đến bàn chân.'],
  [
    'Bicep curl',
    'Tay',
    'Ngang khuỷu',
    'elbow',
    145,
    70,
    'Đặt tay tập gần máy, giữ vai và cổ tay trong hình.',
  ],
  ['Push-up', 'Ngực', 'Sát sàn', 'elbow', 150, 105, 'Quay ngang toàn thân, thấy rõ khuỷu và bàn chân.'],
  ['Deadlift', 'Lưng', 'Ngang hông', 'hip', 108, 155, 'Bắt đầu từ dưới. Tránh đĩa tạ che đầu gối.'],
  ['Lateral raise', 'Vai', 'Chính diện', 'arm', 28, 68, 'Chừa chỗ hai bên khi dang rộng hai tay.'],
  ['Hammer curl', 'Tay', 'Ngang khuỷu', 'elbow', 145, 72, 'Quay phía tay tập, không để tạ che khuỷu.'],
  ['Shoulder press', 'Vai', 'Chính diện', 'elbow', 108, 153, 'Thấy đủ hai cổ tay khi đưa lên cao.'],
  [
    'Triceps pushdown',
    'Tay',
    'Ngang khuỷu',
    'elbow',
    105,
    150,
    'Đặt máy bên cạnh dây kéo, lấy đủ vai đến tay.',
  ],
  ['Goblet squat', 'Chân', 'Ngang hông', 'knee', 152, 112, 'Giữ hông, gối và bàn chân trong khung.'],
  [
    'Reverse lunge',
    'Chân',
    'Ngang hông',
    'knee',
    150,
    115,
    'Quay phía chân trước, chừa khoảng trống phía sau.',
  ],
  ['Front raise', 'Vai', 'Ngang khuỷu', 'arm', 25, 68, 'Chừa khoảng trống phía trước bàn tay.'],
  ['Hip thrust', 'Mông', 'Ngang ghế', 'hip', 135, 158, 'Thấy vai trên ghế, hông và gối suốt hiệp.'],
  ['Glute bridge', 'Mông', 'Sát sàn', 'hip', 140, 159, 'Quay ngang từ vai đến gối, thấy rõ hông.'],
  ['Calf raise', 'Chân', 'Sát sàn', 'ankle', 106, 119, 'Phóng gần chân, lấy đủ gối, cổ chân và mũi giày.'],
  ['Pull-up', 'Lưng', 'Chính diện', 'elbow', 146, 95, 'Thấy cả thanh xà và khuỷu khi thả tay.'],
  [
    'Bench press',
    'Ngực',
    'Ngang ghế',
    'elbow',
    152,
    105,
    'Quay bên cạnh đầu ghế, tránh đĩa tạ che cánh tay.',
  ],
  [
    'Incline dumbbell press',
    'Ngực',
    'Chính diện',
    'elbow',
    150,
    107,
    'Lấy từ mặt ghế đến vị trí tay cao nhất.',
  ],
  ['Chest fly', 'Ngực', 'Từ đầu ghế', 'spread', 132, 95, 'Hướng dọc ghế, thấy hai khuỷu lúc dang tay.'],
  [
    'Cable crossover',
    'Ngực',
    'Chính diện',
    'spread',
    125,
    93,
    'Quay giữa hai trụ, không cắt khuỷu khi dang tay.',
  ],
  ['Chest press', 'Ngực', 'Ngang khuỷu', 'elbow', 105, 150, 'Lấy trọn đường đẩy, tránh khung máy che tay.'],
  ['Lat pulldown', 'Lưng', 'Chính diện', 'elbow', 145, 94, 'Thấy vai, tay và thanh kéo ở vị trí cao nhất.'],
  ['Seated cable row', 'Lưng', 'Ngang ghế', 'elbow', 145, 93, 'Quay ngang ghế, lấy đủ tay ở vị trí xa nhất.'],
  [
    'One-arm dumbbell row',
    'Lưng',
    'Ngang ghế',
    'elbow',
    145,
    98,
    'Hướng tay cầm tạ về máy, tránh ghế che cổ tay.',
  ],
  ['Barbell row', 'Lưng', 'Ngang hông', 'elbow', 145, 98, 'Tránh đầu tạ che cổ tay khi kéo.'],
  ['Face pull', 'Vai', 'Ngang khuỷu', 'elbow', 145, 95, 'Đặt lệch khỏi dây kéo, thấy cả khuỷu và vai.'],
  [
    'Romanian deadlift',
    'Mông',
    'Ngang hông',
    'hip',
    155,
    115,
    'Bắt đầu đứng, thấy trọn vai, hông và đầu gối.',
  ],
  ['Leg press', 'Chân', 'Ngang ghế', 'knee', 145, 105, 'Quay bên hông máy, tránh ray trượt che gối.'],
  ['Leg extension', 'Chân', 'Ngang ghế', 'knee', 108, 151, 'Thấy hông, gối và cổ chân khi duỗi.'],
  ['Leg curl', 'Chân', 'Ngang ghế', 'knee', 145, 108, 'Quay bên cạnh máy, thấy rõ cổ chân khi gập.'],
  ['Crunch', 'Bụng', 'Sát sàn', 'hip', 131, 115, 'Quay ngang sát thảm, thấy vai, hông và gối.'],
]
joints.ankle = [25, 27, 31]
labels.ankle = 'Cổ chân'
const muscles = [
  'Đùi trước, mông',
  'Tay trước',
  'Ngực, tay sau',
  'Mông, đùi sau',
  'Vai giữa',
  'Cẳng tay, tay trước',
  'Vai, tay sau',
  'Tay sau',
  'Đùi trước, mông',
  'Đùi trước, mông',
  'Vai trước',
  'Mông',
  'Mông',
  'Bắp chân',
  'Cơ xô',
  'Ngực, tay sau',
  'Ngực trên',
  'Cơ ngực',
  'Cơ ngực',
  'Ngực, tay sau',
  'Cơ xô',
  'Lưng giữa, xô',
  'Cơ xô',
  'Lưng giữa, xô',
  'Vai sau',
  'Đùi sau, mông',
  'Đùi trước, mông',
  'Đùi trước',
  'Đùi sau',
  'Cơ bụng',
]
export const exercises = rows.map(([name, group, view, key, start, turn, tip], id) => ({
  id,
  name,
  group,
  view,
  key,
  start,
  turn,
  tip,
  family: id,
  vi: originalVi[id],
  gear: equipment[originalGear[id]],
  muscle: muscles[id],
  front: ['Chính diện', 'Từ đầu ghế'].includes(view),
}))
for (const [family, gear, name, vi, tip, start, turn, pattern, view, key] of variants) {
  const base = exercises[family]
  exercises.push({
    ...base,
    id: exercises.length,
    family,
    gear: equipment[gear],
    name,
    vi,
    tip,
    start,
    turn,
    pattern,
    unilateral: /một (tay|chân)|Chọn bên|Chọn chân|Chọn tay|bên bước|chân trụ|Chọn một chân/i.test(
      vi + ' ' + tip,
    ),
    view: view ?? base.view,
    key: key ?? base.key,
    front: view ? ['Chính diện', 'Từ đầu ghế', 'Từ sau', 'Dọc thân'].includes(view) : base.front,
  })
}
export const visible = (p) => p && p[2] >= 0.5 && p[0] > 0.005 && p[0] < 0.995 && p[1] > 0.005 && p[1] < 0.995
export function angle(a, b, c, w, h) {
  const dir = (p) => Math.atan2((p[1] - b[1]) * h, (p[0] - b[0]) * w)
  if ([a, c].some((p) => Math.hypot((p[0] - b[0]) * w, (p[1] - b[1]) * h) < 2)) return null
  const d = (Math.abs(dir(a) - dir(c)) * 180) / Math.PI
  return Math.min(d, 360 - d)
}
export function measure(points, ex, w, h, side) {
  const sides = [0, 1].map((i) => {
    const ids = joints[ex.key].map((k) => (k % 2 ? k + i : k - i)),
      ps = ids.map((k) => points[k])
    const value = ps.every(visible) ? angle(...ps, w, h) : null
    const quality = value == null ? 0 : Math.min(...ps.map((p) => p[2]))
    return { ids, value, quality, side: i }
  })
  const best = sides[side ?? (sides[1].quality > sides[0].quality ? 1 : 0)]
  const diff = sides.every((s) => s.value != null) ? Math.abs(sides[0].value - sides[1].value) : null
  return { ...best, diff }
}
export function framing(p, ex, side, w, h) {
  const ids = joints[ex.key].map((k) => (k % 2 ? k + side : k - side))
  if ([0, 2, 8, 9].includes(ex.family)) ids.push(11 + side, 27 + side, 31 + side)
  if (ex.front) ids.push(...ids.map((i) => (i % 2 ? i + 1 : i - 1)))
  if (ids.some((i) => !visible(p[i]))) return 'Lùi máy để thấy đủ các khớp'
  if ([11, 12, 23, 24].every((i) => visible(p[i]))) {
    // Project shoulder separation onto the axis perpendicular to the torso.
    // Horizontal separation alone rejects a side view of a horizontal push-up.
    const dx = (p[11][0] - p[23][0]) * w,
      dy = (p[11][1] - p[23][1]) * h
    const width =
      Math.abs((p[11][0] - p[12][0]) * w * dy - (p[11][1] - p[12][1]) * h * dx) /
      Math.max(1, Math.hypot(dx, dy))
    const length = Math.hypot((p[11][1] - p[23][1]) * h, (p[11][0] - p[23][0]) * w)
    if (ex.key === 'spread' || ex.key === 'ankle') return ''
    if (ex.front && width < length * 0.28) return 'Xoay về phía máy'
    if (!ex.front && width > length * 0.66) return 'Xoay ngang người'
  }
  return ''
}
export class Counter {
  constructor(ex, adaptive = true) {
    this.adaptive = adaptive
    this.partials = []
    this.ex = ex
    this.reps = []
    this.initialPartial = null
    this.initial = true
    this.reset()
  }
  reset() {
    this.edge = null
    this.phase = 0
    this.filter = new OneEuro()
    this.avg = null
    this.last = null
    this.side = null
  }
  update(t, value, side = 0, diff = null) {
    if (this.last != null && (t - this.last > 0.38 || t <= this.last)) {
      this.initial = false
      if (!this.initialPartial?.end) this.initialPartial = null
      this.reset()
    }
    if (!Number.isFinite(value)) {
      this.nearSince = null
      this.peakSince = null
      if (this.phase) this.gap = true
      return
    }
    if (this.side != null && this.side !== side) this.reset()
    this.last = t
    if (this.phase === 0) this.calibration = this.adaptive ? calibrate(this.ex, this.reps, side) : null
    const start = this.calibration?.start ?? this.ex.start,
      turn = this.ex.turn,
      sign = Math.sign(turn - start)
    const a = (this.avg = this.filter.push(t, value))
    const rest = (a - start) * sign <= 0,
      peak = (a - turn) * sign >= 0
    if (this.initial && t <= 1.5 && peak && this.phase === 0) {
      this.initialPartial = { start: 0, turn: t, extreme: Math.round(a) }
      this.initial = false
    }
    if (rest && this.phase === 0) {
      if (
        this.initialPartial &&
        !this.initialPartial.end &&
        t <= 8 &&
        this.last != null &&
        t - this.initialPartial.turn >= 0.2
      ) {
        this.initialPartial.end = t
      }
      this.initial = false
    }
    if (rest && this.phase < 2) {
      if (
        this.phase === 1 &&
        t - this.begin > 0.44 &&
        Math.abs(this.extreme - this.edge) > Math.max(10, Math.abs(turn - start) * 0.5)
      ) {
        this.partials.push({
          start: this.begin,
          end: t,
          reason: 'Chưa tới ngưỡng đảo chiều · không tính rep',
        })
      }
      this.gap = false
      this.peakSince = null
      this.phase = 1
      this.begin = t
      this.edge =
        this.phase === 1 && this.edge != null && t - this.tip <= 0.15
          ? sign < 0
            ? Math.max(a, this.edge)
            : Math.min(a, this.edge)
          : a
      this.extreme = a
      this.tip = t
      this.side = side
      this.maxDiff = 0
      this.nearSince = null
      this.confirmed = false
      this.near = false
      return
    }
    if (!this.phase) return
    if (t - this.begin > 15) {
      this.reset()
      return
    }
    if ((a - this.extreme) * sign > 0.5) {
      this.extreme = a
      this.tip = t
    }
    this.maxDiff = Math.max(this.maxDiff, diff ?? 0)
    // A squat filmed at an oblique angle can miss the strict threshold.
    // Preserve the lower-confidence label and require sustained motion.
    if (peak) {
      this.peakSince ??= t
      if (t - this.peakSince >= 0.045) {
        this.phase = 2
        this.confirmed = true
      }
    } else this.peakSince = null
    if (
      [0, 8].includes(this.ex.family) &&
      !this.confirmed &&
      a <= turn + 12 &&
      Math.abs(a - this.edge) >= 30
    ) {
      this.nearSince ??= t
      if (t - this.nearSince >= 0.18) {
        this.phase = 2
        this.near = true
      }
    } else this.nearSince = null
    if (this.phase === 2 && rest) {
      const duration = t - this.begin
      // Round media timestamps to milliseconds before testing exact phase boundaries.
      if (Math.round(duration * 1000) >= 450 &&
          Math.round((this.tip - this.begin) * 1000) >= 150 &&
          Math.round((t - this.tip) * 1000) >= 120) {
        this.reps.push({
          start: this.begin,
          estimated: this.near && !this.confirmed,
          edge: Math.round(this.edge),
          gap: this.gap,
          calibrated: !!this.calibration,
          turn: this.tip,
          end: t,
          side,
          extreme: Math.round(this.extreme),
          range: Math.round(Math.abs(this.edge - this.extreme)),
          diff: Math.round(this.maxDiff),
        })
      }
      this.reset()
      this.update(t, value, side, diff)
    }
  }
}
