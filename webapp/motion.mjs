// rate: [requested camera FPS, live inference cap, offline sampling cap]
export const rates = {
  auto: [60, 30, 30],
  eco: [30, 15, 15],
  balanced: [30, 30, 30],
  sport: [60, 30, 60],
  deep: [60, 60, 60],
}
export function tune(current, ms) {
  if (ms <= 0) return current
  const budget = 850 / ms
  if (budget < current * 0.9) return Math.max(5, Math.floor(budget))
  return budget > current * 1.15 ? Math.min(30, current + 3) : current
}
export async function timeline(blob, length, valid) {
  let input
  try {
    const { Input, BlobSource, ALL_FORMATS, EncodedPacketSink } = await import('./vendor/packets.mjs')
    input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS })
    const track = await input.getPrimaryVideoTrack()
    if (!track) return []
    const times = []
    for await (const packet of new EncodedPacketSink(track).packets(undefined, undefined, {
      metadataOnly: true,
    })) {
      if (!valid() || times.length > 100000) return []
      if (Number.isFinite(packet.timestamp)) times.push(packet.timestamp)
    }
    const sorted = [...new Set(times)].sort((a, b) => a - b)
    if (sorted.length < 2 || Math.abs(sorted.at(-1) - sorted[0] - length) > 0.5) return []
    return sorted.map((t) => t - sorted[0]).filter((t) => t < length)
  } catch {
    return []
  } finally {
    input?.dispose()
  }
}
export function sampleTimes(times, length, hz) {
  if (!times.length) return Array.from({ length: Math.ceil(length * hz) }, (_, i) => i / hz)
  // Select a real presentation timestamp once per interval. Avoid duplicates for a slower source.
  const out = []
  let next = 0
  for (const t of times)
    if (t + 0.0006 >= next) {
      out.push(t)
      next = Math.max(next + 1 / hz, t + 0.5 / hz)
    }
  return out
}
export function step(times, t, dir, length, hz) {
  if (!times.length) return Math.min(length - 0.001, Math.max(0, t + dir / hz))
  let lo = 0,
    hi = times.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (times[mid] <= t + 0.0001) lo = mid + 1
    else hi = mid
  }
  return times[Math.max(0, Math.min(times.length - 1, lo - 1 + dir))]
}
const alpha = (dt, hz) => 1 / (1 + 1 / (2 * Math.PI * dt * hz))
export class OneEuro {
  push(t, v) {
    const dt = t - this.t
    if (!(dt > 0 && dt < 0.35)) {
      this.speed = 0
      this.smooth = v
    } else {
      this.speed += alpha(dt, 1.2) * ((v - this.raw) / dt - this.speed)
      this.smooth += alpha(dt, 1.9 + 0.023 * Math.abs(this.speed)) * (v - this.smooth)
    }
    this.t = t
    this.raw = v
    return this.smooth
  }
}
export function angle3(world, ids) {
  if (!world || !ids.every((i) => world[i] && (world[i].visibility ?? 1) >= 0.5)) return null
  const [a, b, c] = ids.map((i) => world[i])
  const vec = (p) => ['x', 'y', 'z'].map((k) => p[k] - b[k])
  const x = vec(a),
    y = vec(c),
    den = Math.hypot(...x) * Math.hypot(...y)
  if (!(den > 0.0001)) return null
  return (Math.acos(Math.max(-1, Math.min(1, x.reduce((s, v, i) => s + v * y[i], 0) / den))) * 180) / Math.PI
}
export const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
// Bounded calibration: completed, unambiguous cycles only. Never relax the turn threshold.
export function calibrate(ex, reps, side) {
  const good = reps
    .filter((r) => r.side === side && !r.estimated && !r.gap && Number.isFinite(r.edge))
    .slice(0, 3)
  if (good.length < 3) return null
  const sign = Math.sign(ex.turn - ex.start)
  const extra = Math.max(0, (ex.start - median(good.map((r) => r.edge))) * sign)
  return { start: ex.start - sign * Math.min(4, extra * 0.3), rom: median(good.map((r) => r.range)) }
}
export function signature(r, frames) {
  if (r.uncertain || r.estimated) return null
  const a = frames.filter((f) => f.t >= r.start && f.t <= r.end && !f.issue && Number.isFinite(f.value))
  if (a.length < 5 || a.some((f, i) => i && f.t - a[i - 1].t > 0.28)) return null
  return Array.from({ length: 24 }, (_, i) => {
    const f = a[Math.round((i * (a.length - 1)) / 23)]
    return [f.value, f.info?.hip, f.info?.knee, f.info?.elbow, f.info?.upperArm, f.world].map((v) =>
      Number.isFinite(v) ? Math.round(v) : null,
    )
  })
}
// Band-limited dynamic time warping, cost in degrees. Main joint has most weight.
export function dtw(a, b) {
  if (!a?.length || !b?.length) return null
  let prev = Array(b.length + 1).fill(Infinity)
  prev[0] = 0
  for (let i = 1; i <= a.length; i++) {
    const row = Array(b.length + 1).fill(Infinity)
    for (let j = Math.max(1, i - 5); j <= Math.min(b.length, i + 5); j++) {
      let cost = 0,
        n = 0
      a[i - 1].forEach((v, k) => {
        const other = b[j - 1][k]
        if (Number.isFinite(v) && Number.isFinite(other)) {
          const w = k === 0 ? 5 : 1
          cost += Math.abs(v - other) * w
          n += w
        }
      })
      if (n) row[j] = cost / n + Math.min(prev[j - 1], prev[j], row[j - 1])
    }
    prev = row
  }
  return Number.isFinite(prev.at(-1)) ? Math.round(prev.at(-1) / Math.max(a.length, b.length)) : null
}
export function compare(ex, reps, frames, personal) {
  const curves = reps.map((r) => signature(r, frames))
  const valid = curves.map((s, i) => (s ? i : -1)).filter((i) => i >= 0)
  for (const [i, r] of reps.entries()) {
    if (!curves[i]) continue
    const ref = personal?.side === r.side ? personal : null
    const others = valid.filter((j) => i !== j && reps[j].side === r.side).slice(0, 5)
    if (!ref && others.length < 2) continue
    const error = ref ? dtw(curves[i], ref.curve) : median(others.map((j) => dtw(curves[i], curves[j])))
    if (error == null) continue
    r.match = Math.max(0, Math.round(100 * (1 - error / Math.max(30, Math.abs(ex.start - ex.turn)))))
    r.source = ref ? 'mẫu cá nhân' : 'các rep cùng bên'
    if (error > Math.max(10, Math.abs(ex.start - ex.turn) * 0.22))
      r.notes.push('Quỹ đạo khác ' + r.source + '. Xem lại nhịp và biên độ.')
  }
  return curves
}
