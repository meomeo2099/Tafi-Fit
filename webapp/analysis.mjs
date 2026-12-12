import { angle, visible, exercises } from './engine.mjs'

export const phases = [
  'Hạ người|Đứng lên',
  'Cuốn tạ|Hạ tạ',
  'Hạ người|Đẩy lên',
  'Nâng tạ|Hạ tạ',
  'Dang tay|Hạ tay',
  'Cuốn tạ|Hạ tạ',
  'Đẩy lên|Hạ tạ',
  'Duỗi tay|Thu tay',
  'Hạ người|Đứng lên',
  'Lùi xuống|Đứng lên',
  'Nâng tay|Hạ tay',
  'Nâng hông|Hạ hông',
  'Nâng hông|Hạ hông',
  'Nhón gót|Hạ gót',
  'Kéo lên|Hạ người',
  'Hạ tạ|Đẩy lên',
  'Đẩy lên|Hạ tạ',
  'Khép tay|Mở tay',
  'Khép tay|Mở tay',
  'Đẩy ra|Thu về',
  'Kéo xuống|Thả lên',
  'Kéo về|Duỗi tay',
  'Kéo tạ|Hạ tạ',
  'Kéo tạ|Hạ tạ',
  'Kéo về|Duỗi tay',
  'Hạ tạ|Đứng lên',
  'Co chân|Đẩy ra',
  'Duỗi chân|Co chân',
  'Co chân|Duỗi chân',
  'Gập bụng|Hạ người',
].map((s) => s.split('|'))
for (const e of exercises.slice(phases.length)) phases.push(e.pattern?.split('|') ?? phases[e.family])
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
const quantile = (a, q) => [...a].sort((x, y) => x - y)[Math.round((a.length - 1) * q)]
const median = (a) => quantile(a, 0.5)
const swing = (a) => Math.round(quantile(a, 0.9) - quantile(a, 0.1))
const duration = (r) => r.end - r.start
const spread = (a) => (median(a) > 0 ? avg(a.map((x) => Math.abs(x - median(a)))) / median(a) : 0)
export function profile(ex, f, w, h) {
  const p = f.pts,
    side = f.side
  const deg = (...ids) => {
    const ps = ids.map((i) => p[i + side])
    return ps.every(visible) ? angle(...ps, w, h) : null
  }
  if (f.issue) return null
  const torso = deg(11, 23, 27)
  const upperArm = deg(23, 11, 13)
  const elbow = deg(11, 13, 15)
  const shoulder = p[11 + side],
    hip = p[23 + side],
    knee = p[25 + side]
  const tilt =
    visible(shoulder) && visible(hip)
      ? (Math.atan2(Math.abs(shoulder[0] - hip[0]) * w, (hip[1] - shoulder[1]) * h) * 180) / Math.PI
      : null
  const depth = visible(hip) && visible(knee) ? (hip[1] - knee[1]) * h : null
  const kneeAngle = deg(23, 25, 27),
    hipAngle = deg(11, 23, 25),
    ankle = deg(25, 27, 31)
  const heel = p[29 + side],
    toe = p[31 + side]
  const heelRatio =
    visible(heel) && visible(toe)
      ? ((toe[1] - heel[1]) * h) / Math.max(12, Math.hypot((toe[0] - heel[0]) * w, (toe[1] - heel[1]) * h))
      : null
  return {
    torso,
    upperArm,
    elbow,
    tilt,
    depth: depth == null ? null : (depth * 480) / h,
    knee: kneeAngle,
    hip: hipAngle,
    ankle,
    heelRatio,
  }
}
// A cue describes a visible change in a 2D projection. It is not a diagnosis.
export function annotate(ex, rep, frames) {
  const section = frames.filter((f) => f.t >= rep.start && f.t <= rep.end)
  const valid = section.filter((f) => !f.issue && Number.isFinite(f.value))
  const coverage = Math.round((100 * valid.length) / Math.max(1, section.length))
  const notes = [],
    focus = []
  const cue = (text, id) => {
    notes.push(text)
    if (id != null) focus.push(id + rep.side)
  }
  if (rep.estimated) cue('Góc chỉ gần ngưỡng đếm. Xem lại điểm thấp nhất.', 25)
  if (coverage < 85 || valid.length < 4)
    return {
      ...rep,
      coverage,
      notes: ['Thiếu khung hình rõ. Không đánh giá kỹ thuật rep này.'],
      focus: [],
      uncertain: true,
    }
  const series = (k) => valid.map((f) => f.info?.[k]).filter(Number.isFinite)
  const enough = (a) => a.length >= Math.max(4, 0.7 * valid.length)
  const tilt = series('tilt'),
    elbow = series('elbow'),
    arm = series('upperArm'),
    body = series('torso')
  if ([0, 8, 9, 26].includes(ex.family)) {
    const depth = valid
      .filter((f) => Math.abs(f.t - rep.turn) < 0.22)
      .map((f) => f.info?.depth)
      .filter(Number.isFinite)
    if ([0, 8].includes(ex.family) && depth.length >= 2 && median(depth) < -12)
      cue('Ở điểm thấp nhất, hông còn cao hơn gối trong hình.', 23)
    if (enough(tilt) && swing(tilt) > 32)
      cue('Góc thân thay đổi ' + swing(tilt) + '°. Xem lại tư thế nghiêng thân.', 11)
  } else if (ex.family === 2 && ex.name !== 'Knee push-up' && enough(body)) {
    const deviation = Math.round(180 - quantile(body, 0.2))
    if (deviation > 18)
      cue('Trục vai – hông – cổ chân lệch khoảng ' + deviation + '° so với đường thẳng.', 23)
  } else if ([1, 5].includes(ex.family) || (ex.family === 7 && !ex.name.toLowerCase().includes('dip'))) {
    if (enough(arm) && swing(arm) > 18)
      cue('Cánh tay trên di chuyển ' + swing(arm) + '° so với thân. Xem lại vị trí khuỷu.', 13)
    if (enough(tilt) && swing(tilt) > 13)
      cue('Thân dao động ' + swing(tilt) + '° trong lúc di chuyển tạ.', 11)
  } else if ([4, 10, 17, 18].includes(ex.family) && enough(elbow) && swing(elbow) > 24) {
    cue('Góc khuỷu thay đổi ' + swing(elbow) + '° trong rep.', 13)
  } else if ([3, 11, 12, 25].includes(ex.family) && enough(body)) {
    const top = Math.round(quantile(body, 0.9))
    if (['Glute bridge', 'Hip thrust'].includes(ex.name) && top < 155)
      cue('Góc vai – hông – cổ chân lớn nhất khoảng ' + top + '°. Kiểm tra lại góc máy.', 23)
  } else if ([21, 22, 23, 24, 27, 28].includes(ex.family) && enough(tilt) && swing(tilt) > 18) {
    cue('Thân dao động ' + swing(tilt) + '° trong rep.', 11)
  }
  const jointStats = {}
  for (const [k, name] of Object.entries({
    hip: 'Hông',
    knee: 'Gối',
    ankle: 'Cổ chân',
    elbow: 'Khuỷu',
    upperArm: 'Vai',
  })) {
    const values = series(k)
    if (enough(values))
      jointStats[name] = [Math.round(quantile(values, 0.05)), Math.round(quantile(values, 0.95))]
  }
  const space = valid.map((f) => f.world).filter(Number.isFinite)
  if (enough(space))
    jointStats['3D ước tính'] = [Math.round(quantile(space, 0.05)), Math.round(quantile(space, 0.95))]
  if ([0, 8].includes(ex.family) && !ex.front) {
    const heels = series('heelRatio')
    if (enough(heels) && quantile(heels, 0.85) - quantile(heels, 0.15) > 0.23)
      cue('Độ cao gót so với mũi chân thay đổi. Xem lại bàn chân.', 29)
  }
  const differences = valid.map((f) => f.diff).filter(Number.isFinite)
  const diff =
    !ex.unilateral && ex.front && enough(differences) ? Math.round(quantile(differences, 0.75)) : null
  if (!ex.unilateral && diff != null && diff >= 18)
    cue('Hai bên lệch khoảng ' + diff + '°. Kiểm tra vị trí máy và nhịp hai bên.', ex.key === 'arm' ? 11 : 13)
  if (Math.min(rep.turn - rep.start, rep.end - rep.turn) < 0.32)
    cue('Một pha dưới 0,32 giây. Xem chậm để kiểm tra.')
  return {
    ...rep,
    diff,
    coverage,
    notes,
    focus,
    jointStats,
    uncertain: !!rep.estimated || (!!rep.gap && coverage < 95),
  }
}
export function report(ex, reps, frames) {
  const all = reps.map((r) => annotate(ex, r, frames))
  const reliable = all.filter((r) => !r.uncertain)
  const score = consistency(reliable)
  if (reliable.length >= 3) {
    const rom = median(reliable.map((r) => r.range)),
      time = median(reliable.map(duration))
    for (const r of reliable) {
      if (r.range < rom * 0.8)
        r.notes.push('Biên độ thấp hơn mức giữa hiệp ' + Math.round(100 * (1 - r.range / rom)) + '%.')
      if (duration(r) > time * 1.4) r.notes.push('Chậm hơn nhịp thường thấy trong hiệp.')
      if (duration(r) < time * 0.65) r.notes.push('Nhanh hơn nhịp thường thấy trong hiệp.')
    }
  }
  return {
    reps: all,
    score,
    coverage: Math.round(
      (frames.filter((f) => !f.issue && Number.isFinite(f.value)).length * 100) / Math.max(1, frames.length),
    ),
    average: reliable.length ? Math.round(avg(reliable.map((r) => r.range))) : null,
  }
}
export function gaps(frames) {
  const out = []
  for (const f of frames) {
    if (!f.issue) continue
    const last = out.at(-1)
    if (last && f.t - last.end < 0.16) {
      last.end = f.t
      continue
    }
    out.push({ start: f.t, end: f.t, reason: f.issue })
  }
  return out.filter((x) => x.end - x.start >= 0.29)
}

export function consistency(all) {
  const reliable = all.filter((r) => !r.uncertain)
  return reliable.length >= 3
    ? Math.max(
        0,
        Math.round(100 * (1 - (spread(reliable.map((r) => r.range)) + spread(reliable.map(duration))) / 2)),
      )
    : null
}
