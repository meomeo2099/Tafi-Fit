import { initHub, records, saveRecords, resetLink, attach } from './hub.mjs'
import { phases, profile, report, gaps, annotate } from './analysis.mjs'
let chosenSide = null,
  goal = 0,
  result = null,
  cancelExport = null
import { exercises, labels, bones, visible, measure, framing, Counter } from './engine.mjs'
const $ = (id) => document.getElementById(id),
  v = $('video'),
  canvas = $('pose'),
  ctx = canvas.getContext('2d')
const native = () => window.flutter_inappwebview?.callHandler
const bridge = (key, ...args) => window.flutter_inappwebview.callHandler(key, ...args)
const show = (id) => {
  for (const k of ['home', 'studio', 'history', 'hub']) $(k).hidden = id !== k
  $('account').hidden = id === 'studio'
  if (id !== 'hub')
    for (const b of document.querySelectorAll('#nav button'))
      b.classList.toggle('active', id === 'home' && b.id === 'library')
  $('records').textContent = id === 'history' ? 'Trang chủ' : 'Lịch sử'
  scrollTo(0, 0)
}
const status = (s) => ($('status').textContent = s)
let timer
function notify(s) {
  $('toast').textContent = s
  $('toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => ($('toast').hidden = true), 4200)
}
const seconds = (n) => n.toFixed(1) + ' s'
const row = (title, sub, tag, act) => {
  const el = document.createElement('button'),
    div = document.createElement('div'),
    span = document.createElement('span'),
    b = document.createElement('b')
  el.className = 'row'
  div.textContent = title
  span.textContent = sub
  b.textContent = tag
  div.append(span)
  el.append(div, b)
  el.onclick = act
  return el
}
let ex = exercises[0],
  filter = 'Tất cả'
function picture(el, e) {
  el.style.backgroundImage = 'url(art/' + (1 + Math.floor(e.family / 6)) + '.webp)'
  el.style.backgroundPosition = (e.family % 3) * 50 + '% ' + (e.family % 6 >= 3 ? 100 : 0) + '%'
  el.setAttribute('aria-label', 'Minh họa nhóm cơ · ' + e.muscle)
}
function exerciseRow(e) {
  const btn = row(e.name, e.vi + ' · ' + e.gear, '›', () => select(e))
  const thumbnail = document.createElement('i')
  picture(thumbnail, e)
  btn.prepend(thumbnail)
  return btn
}
function select(e) {
  resetLink()
  ex = e
  $('group').textContent = e.group.toUpperCase() + '  /  ' + String(e.id + 1).padStart(2, '0')
  $('name').textContent = e.name
  $('name').classList.toggle('long', e.name.length > 16)
  $('variant').textContent = e.vi + ' · ' + e.gear
  $('caption').hidden = e.id < 30
  $('metric').textContent = 'Góc đo · ' + labels[e.key]
  $('view').textContent = e.view
  $('tip').textContent = e.tip + ' Giữ máy cố định ở nơi đủ sáng.'
  $('muscle').textContent = e.muscle
  $('art').parentElement.classList.toggle(
    'wide',
    [2, 4, 9, 10, 11, 12, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 28, 29].includes(e.family),
  )
  picture($('art'), e)
  $('pattern').textContent = phases[e.id].join('  →  ') + ' · Cài đặt hiệp'
  $('guide').textContent =
    (e.view === 'Từ sau'
      ? 'Đặt máy sau lưng. '
      : e.front
        ? 'Đặt máy đối diện, lấy đủ cả hai bên. '
        : 'Đặt máy bên hông, phía tay hoặc chân muốn đo. ') +
    'Theo dõi ' +
    labels[e.key].toLowerCase() +
    ' khi ' +
    phases[e.id].join(' rồi ').toLowerCase() +
    '.'
  $('side').value = ''
  $('target').value = 0
  scrollTo({ top: 0, behavior: 'smooth' })
}
function list() {
  const norm = (s) =>
    s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replace(/[-\s]/g, '')
  const items = exercises.filter(
    (e) =>
      (filter === 'Tất cả' || e.group === filter) &&
      (!$('gear').value || $('gear').value === e.gear) &&
      norm([e.name, e.group, e.muscle, e.vi, e.gear].join(' ')).includes(norm($('search').value.trim())),
  )
  $('total').textContent = items.length + ' bài'
  $('list').replaceChildren(...items.map(exerciseRow))
}
for (const gear of new Set(exercises.map((e) => e.gear))) $('gear').add(new Option(gear, gear))
$('gear').onchange = list
for (const g of ['Tất cả', ...new Set(exercises.map((e) => e.group))]) {
  const btn = document.createElement('button')
  btn.textContent = g
  btn.classList.toggle('active', g === filter)
  btn.onclick = () => {
    filter = g
    document.querySelector('#filters .active').classList.remove('active')
    btn.classList.add('active')
    list()
  }
  $('filters').append(btn)
}
$('search').oninput = list
select(ex)
list()
const persist = saveRecords
async function historyPage() {
  const history = records()
  show('history')
  $('entries').replaceChildren()
  $('clear').hidden = !history.length
  if (!history.length) $('entries').textContent = 'Chưa có buổi tập được lưu.'
  const select = $('exerciseFilter'),
    current = select.value
  select.replaceChildren(
    new Option('Tất cả bài tập', ''),
    ...[...new Set(history.map((h) => h.name))].map((name) => new Option(name, name)),
  )
  select.value = history.some((h) => h.name === current) ? current : ''
  select.hidden = !history.length
  select.onchange = historyPage
  const filtered = history.filter((h) => !select.value || h.name === select.value)
  $('trends').textContent = ''
  if (filtered.length) {
    const total = filtered.reduce((n, h) => n + h.reps.length, 0)
    const card = document.createElement('p')
    card.textContent =
      filtered.length +
      ' hiệp · ' +
      total +
      ' rep · ' +
      new Set(filtered.map((h) => new Date(h.ts).toDateString())).size +
      ' ngày tập'
    $('trends').append(card)
    if (select.value && filtered.length > 1) {
      const delta = filtered[0].reps.length - filtered[1].reps.length
      const change = document.createElement('span')
      change.textContent = 'Hiệp gần nhất ' + (delta > 0 ? '+' : '') + delta + ' rep so với hiệp trước'
      const bars = document.createElement('div')
      bars.className = 'bars'
      const series = filtered.slice(0, 8).reverse(),
        max = Math.max(...series.map((h) => h.reps.length), 1)
      for (const h of series) {
        const bar = document.createElement('i')
        bar.style.height = 18 + (55 * h.reps.length) / max + 'px'
        bar.textContent = h.reps.length
        bar.title = new Date(h.ts).toLocaleDateString('vi-VN')
        bars.append(bar)
      }
      $('trends').append(change, bars)
    }
  }
  for (const item of filtered) {
    const d = document.createElement('details'),
      s = document.createElement('summary'),
      del = document.createElement('button')
    s.textContent =
      item.name + ' · ' + item.reps.length + ' rep · ' + new Date(item.ts).toLocaleString('vi-VN')
    d.append(s)
    if (item.coverage != null) {
      const info = document.createElement('p')
      info.textContent =
        'Khung hình rõ ' +
        item.coverage +
        '%' +
        (item.score == null ? '' : ' · Độ đều ' + item.score + '/100') +
        (item.goal ? ' · Mục tiêu ' + item.goal + ' rep' : '')
      d.append(info)
    }
    for (const [i, r] of item.reps.entries()) {
      const p = document.createElement('p')
      p.textContent = detail(r, i) + (r.notes?.length ? ' · ' + r.notes.join(' ') : '')
      d.append(p)
    }
    del.textContent = 'Xóa buổi này'
    del.onclick = async () => {
      await persist(history.filter((x) => x !== item))
      historyPage()
    }
    d.append(del)
    $('entries').append(d)
  }
}
$('clear').onclick = async () => {
  if (confirm('Xóa lịch sử phân tích của hồ sơ đang chọn? Nhật ký HLV vẫn được giữ.')) {
    await persist([])
    historyPage()
  }
}
$('records').onclick = () => (!$('history').hidden ? show('home') : historyPage())
$('save').onclick = async () => {
  if ($('save').disabled || !result?.reps.length) return
  $('save').disabled = true
  const record = {
    name: ex.name,
    ts: Date.now(),
    reps: result.reps,
    score: result.score,
    coverage: result.coverage,
    goal,
  }
  try {
    const linked = await attach(record)
    if (!linked) await persist([record, ...records()])
    $('save').disabled = true
    notify(linked ? 'Đã ghi hiệp vào lịch và lịch sử' : 'Đã lưu phân tích trên máy')
  } catch {
    $('save').disabled = false
    notify('Không lưu được. Kiểm tra dung lượng thiết bị.')
  }
}
let allowAudio = false
let modelPromise,
  stamp = 0,
  epoch = 0,
  frames = [],
  counter,
  stream,
  rec,
  url,
  mode = '',
  front = false,
  armed = false,
  deadline = 0,
  stopAt = Infinity,
  raf,
  writing = false
async function detector() {
  if (!modelPromise)
    modelPromise = (async () => {
      const { FilesetResolver, PoseLandmarker } = await import('./vendor/vision_bundle.mjs')
      const files = await FilesetResolver.forVisionTasks(new URL('vendor/wasm', location.href).href)
      return PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: new URL('vendor/pose.task', location.href).href },
        runningMode: 'VIDEO',
        numPoses: 2,
      })
    })().catch((err) => {
      modelPromise = null
      throw err
    })
  return modelPromise
}
const sample = document.createElement('canvas'),
  sc = sample.getContext('2d', { willReadFrequently: true })
function resize() {
  const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
  canvas.width = sample.width = Math.round(v.videoWidth * scale)
  canvas.height = sample.height = Math.round(v.videoHeight * scale)
}
function infer(model, t, live) {
  const w = sample.width,
    h = sample.height
  sc.drawImage(v, 0, 0, w, h)
  const lum = sc.getImageData(0, 0, w, h).data
  let sum = 0,
    n = 0
  for (let i = 0; i < lum.length; i += 4 * 113) {
    sum += lum[i + 1]
    n++
  }
  const result = model.detectForVideo(
    sample,
    (stamp = Math.max(stamp + (live ? 1 : 100), Math.round(performance.now()))),
  )
  const pts =
    result.landmarks.length === 1 ? result.landmarks[0].map((p) => [p.x, p.y, p.visibility ?? 1]) : []
  const m = measure(pts, ex, w, h, chosenSide ?? counter.side)
  const issue =
    sum / n < 28
      ? 'Tăng ánh sáng'
      : result.landmarks.length > 1
        ? 'Chỉ để một người trong khung'
        : !pts.length
          ? 'Chưa thấy người tập'
          : framing(pts, ex, m.side, w, h) || (m.value == null ? 'Không đo được góc khớp' : '')
  const f = { t, pts, ...m, issue }
  if (!live || mode === 'record') counter.update(t, issue ? null : m.value, m.side, m.diff)
  f.info = profile(ex, f, w, h)
  f.count = counter.reps.length
  f.phase =
    counter.phase === 2 ? phases[ex.id][1] : counter.phase === 1 && counter.begin < t ? phases[ex.id][0] : ''
  return f
}
function paint(c, f) {
  if (!f || !$('skeleton').checked) return
  const { width: w, height: h } = c.canvas
  const pt = (i) => [f.pts[i][0] * w, f.pts[i][1] * h]
  c.lineWidth = Math.max(2, w / 190)
  c.lineCap = 'round'
  for (const [a, b] of bones)
    if (visible(f.pts[a]) && visible(f.pts[b])) {
      c.beginPath()
      c.moveTo(...pt(a))
      c.lineTo(...pt(b))
      c.strokeStyle = f.issue ? '#ffb35b' : f.ids.includes(a) && f.ids.includes(b) ? '#c5ff58' : '#44e7cd'
      c.stroke()
    }
  for (let i = 11; i < 33; i++)
    if (visible(f.pts[i])) {
      c.beginPath()
      c.arc(...pt(i), f.ids.includes(i) ? 6 : 3, 0, Math.PI * 2)
      c.fillStyle = f.focus?.includes(i) ? '#ff8d54' : '#fff'
      c.fill()
    }
}
function display(f, t) {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  paint(ctx, f)
  $('angle').textContent = f && !f.issue && f.value != null ? Math.round(f.value) + '°' : '—'
  $('count').textContent = f?.count ?? 0
  $('time').textContent = seconds(t)
  $('phase').textContent = f && !f.issue ? f.phase || '' : ''
  if (mode === 'review') $('cursor').style.left = Math.min(100, (t * 100) / Number($('seek').max)) + '%'
}
function nearest(t) {
  let lo = 0,
    hi = frames.length - 1
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1
    if (frames[m].t <= t) lo = m
    else hi = m - 1
  }
  return frames[lo]
}
function waitEvent(el, type) {
  return new Promise((res, rej) => {
    const timeout = setTimeout(fail, 12000)
    function done() {
      clearTimeout(timeout)
      el.removeEventListener(type, ok)
      el.removeEventListener('error', fail)
    }
    function ok() {
      done()
      res()
    }
    function fail() {
      done()
      rej(Error('Không đọc được video. Thử tệp MP4 H.264.'))
    }
    el.addEventListener(type, ok)
    el.addEventListener('error', fail)
  })
}
async function seek(t) {
  if (Math.abs(v.currentTime - t) < 0.0001 && v.readyState >= 2) return
  const pending = waitEvent(v, 'seeked')
  v.currentTime = t
  await pending
}
function closeStream() {
  stream?.getTracks().forEach((track) => track.stop())
  stream = null
}
function reset() {
  if (stream) speak('', true)
  epoch++
  cancelAnimationFrame(raf)
  mode = ''
  armed = false
  deadline = 0
  stopAt = Infinity
  if (rec?.state === 'recording') {
    rec.onstop = null
    rec.stop()
  }
  rec = null
  closeStream()
  v.pause()
  v.srcObject = null
  v.removeAttribute('src')
  v.load()
  if (url) URL.revokeObjectURL(url)
  url = null
  frames = []
  result = null
  $('skeleton').checked = true
  $('sound').checked = false
  $('audioLabel').hidden = true
  counter = new Counter(ex)
  $('review').hidden = $('camera').hidden = true
  $('reps').replaceChildren()
  $('intervals').replaceChildren()
  $('checks').textContent = ''
  $('countdown').textContent = ''
  $('progress').value = 0
  $('title').textContent = ex.name
  $('seek').value = 0
  $('joint').textContent = labels[ex.key].toUpperCase()
  $('save').disabled = false
  $('records').disabled = false
  $('back').disabled = false
  display(null, 0)
}
function init() {
  reset()
  chosenSide = $('side').value === '' ? null : Number($('side').value)
  goal = Math.min(200, Math.max(0, Math.floor(Number($('target').value) || 0)))
  show('studio')
  $('records').disabled = true
  status('Đang chuẩn bị nhận diện trên máy…')
  return epoch
}
function fail(e, id) {
  if (id !== epoch) return
  console.error(e)
  reset()
  show('home')
  notify(e.message || 'Không thể phân tích video')
}
$('back').onclick = () => {
  if (mode === 'record') {
    stopRecording()
    return
  }
  if (mode === 'stopping') return
  reset()
  show('home')
}
$('pick').onclick = () => $('file').click()
$('file').onchange = () => {
  const file = $('file').files[0]
  if (file) analyze(file)
  $('file').value = ''
}
async function analyze(blob, duration = 0) {
  const id = init()
  allowAudio = !duration
  mode = 'scan'
  try {
    v.src = url = URL.createObjectURL(blob)
    await waitEvent(v, 'loadeddata')
    if (id !== epoch) return
    if (!isFinite(v.duration)) {
      await seek(1e6)
      await seek(0)
    }
    const length = isFinite(v.duration) ? v.duration : duration
    if (!Number.isFinite(length)) throw Error('Không đọc được thời lượng video.')
    if (length < 1 || length > 300) throw Error('Chọn video từ 1 giây đến 5 phút.')
    resize()
    const model = await detector()
    for (let i = 0; i < length * 10; i++) {
      if (id !== epoch) return
      await seek(Math.min(length * 0.999, (i + 0.5) / 10))
      if (id !== epoch) return
      const f = infer(model, i / 10, false)
      frames.push(f)
      display(f, i / 10)
      $('progress').value = i / 10 / length
      status('Phân tích ' + Math.floor((i * 10) / length) + '% · ' + (f.issue || 'Đã thấy khớp'))
    }
    await seek(0)
    if (id !== epoch) return
    review(length)
  } catch (e) {
    fail(e, id)
  }
}
function detail(r, i) {
  return (
    'Rep ' +
    (i + 1) +
    ' · ' +
    seconds(r.start) +
    ' → ' +
    seconds(r.end) +
    ' · ' +
    r.extreme +
    '° · Biên độ ' +
    r.range +
    '°'
  )
}
function review(length) {
  mode = 'review'
  $('progress').value = 1
  $('review').hidden = false
  $('seek').max = length
  result = report(ex, counter.reps, frames)
  const reps = result.reps
  for (const r of reps)
    for (const f of frames)
      if (f.t >= r.start && f.t <= r.end) {
        f.focus = r.focus
        f.phase = phases[ex.id][f.t < r.turn ? 0 : 1]
      }
  present(length)
  $('audioLabel').hidden = !allowAudio || !(v.captureStream || v.mozCaptureStream || window.AudioContext)
  $('count').textContent = reps.length
  $('save').disabled = !reps.length
  const lost = frames.filter((f) => f.issue).length
  $('status').dataset.coverage = Math.round(100 * (1 - lost / frames.length))
  status(
    lost
      ? 'Thiếu dữ liệu ở ' +
          Math.round((lost * 100) / frames.length) +
          '% số khung hình. Kiểm tra lại góc quay.'
      : 'Đã phân tích ' + seconds(length) + ' · ' + reps.length + ' rep',
  )
  const mean = (get) => reps.reduce((n, r) => n + get(r), 0) / reps.length
  $('summary').textContent = reps.length
    ? 'Biên độ trung bình ' +
      Math.round(mean((r) => r.range)) +
      '° · ' +
      seconds(mean((r) => r.end - r.start)) +
      ' mỗi rep'
    : 'Chưa thấy chu kỳ đầy đủ. ' + ex.tip

  $('reps').replaceChildren(
    ...reps.map((r, i) =>
      row(
        'Rep ' + (i + 1) + '  ·  ' + r.extreme + '°',
        phases[ex.id][0] +
          ' ' +
          seconds(r.turn - r.start) +
          ' / ' +
          phases[ex.id][1] +
          ' ' +
          seconds(r.end - r.turn) +
          ' · Biên độ ' +
          r.range +
          '°' +
          (r.notes.length ? ' · ' + r.notes.join(' ') : ''),
        '▷  ' + seconds(r.end - r.start),
        async () => {
          v.pause()
          $('screen').scrollIntoView({ block: 'center' })
          await seek(r.start)
          stopAt = r.end
          speed(0.5)
          await v.play()
        },
      ),
    ),
  )
  for (const [i, btn] of [...$('reps').children].entries()) {
    if (reps[i].notes.length) btn.classList.add('flag')
  }
  speed(1)
  redraw()
}
function speed(n) {
  v.playbackRate = n
  $('speed').textContent = n + '×'
}
$('speed').onclick = () => speed(v.playbackRate === 1 ? 0.5 : v.playbackRate === 0.5 ? 0.25 : 1)
$('play').onclick = () => {
  stopAt = Infinity
  if (v.paused) v.play()
  else v.pause()
}
$('seek').oninput = () => {
  stopAt = Infinity
  v.currentTime = +$('seek').value
}
function redraw() {
  if (mode !== 'review') return
  const f = nearest(v.currentTime)
  display(f, v.currentTime)
  $('seek').value = v.currentTime
  $('count').textContent = counter.reps.length
  if (v.currentTime >= stopAt) {
    v.pause()
    stopAt = Infinity
  }
  cancelAnimationFrame(raf)
  if (f?.issue) status(f.issue + ' · Không tính rep ở đoạn này')
  else if (f)
    status(
      'Đã phân tích ' +
        seconds(+$('seek').max) +
        ' · ' +
        counter.reps.length +
        ' rep · ' +
        $('status').dataset.coverage +
        '% khung hình đủ dữ liệu',
    )
  if (!v.paused) raf = requestAnimationFrame(redraw)
}
$('skeleton').onchange = redraw
v.onseeked = redraw
v.onplay = () => {
  $('play').textContent = 'Dừng'
  redraw()
}
v.onpause = () => {
  $('play').textContent = 'Phát'
  redraw()
}

let lastPrompt = '',
  lastVoice = 0
function speak(msg, force = false) {
  if (msg && !$('voice').checked) return
  const now = performance.now()
  if (!force && ((msg === lastPrompt && now - lastVoice < 6000) || now - lastVoice < 2200)) return
  lastPrompt = msg
  lastVoice = now
  if (native()) bridge('speak', msg).catch(() => {})
  else if (window.speechSynthesis) {
    speechSynthesis.cancel()
    if (msg) {
      const u = new SpeechSynthesisUtterance(msg)
      u.lang = 'vi-VN'
      speechSynthesis.speak(u)
    }
  }
}
function recorder(input) {
  if (!window.MediaRecorder) throw Error('Thiết bị chưa hỗ trợ ghi video. Hãy dùng Chọn video.')
  const mimeType = ['video/webm;codecs=vp8', 'video/mp4', 'video/webm'].find((s) =>
    MediaRecorder.isTypeSupported(s),
  )
  return new MediaRecorder(input, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 2300000 })
}
async function camera() {
  const id = init()
  try {
    mode = 'preview'
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error('Chưa thể mở camera. Dùng Chọn video hoặc kiểm tra quyền camera.')
    const input = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: front ? 'user' : 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 24 },
      },
      audio: false,
    })
    if (id !== epoch) {
      input.getTracks().forEach((t) => t.stop())
      return
    }
    stream = input
    v.srcObject = input
    await v.play()
    if (id !== epoch) return
    resize()
    const model = await detector()
    if (id !== epoch) return
    $('camera').hidden = false
    $('flip').disabled = false
    $('record').textContent = 'Tự quay sau 5s'
    let last = -100,
      began = 0,
      stable = 0
    function tick(now) {
      if (id !== epoch || !['preview', 'record'].includes(mode)) return
      try {
        if (now - last > 85 && v.readyState >= 2) {
          last = now
          const t = mode === 'record' ? (now - began) / 1000 : 0
          const f = infer(model, t, true)
          display(f, t)
          $('checks').textContent =
            ex.view +
            ' · ' +
            (f.issue ? 'Chờ khung hình rõ' : 'Đã nhận diện') +
            (goal ? ' · Mục tiêu ' + goal + ' rep' : '')
          if (mode === 'record') {
            status('● Đang quay · ' + (f.issue || 'Đã thấy khớp'))
            if (f.issue) speak(f.issue)
            else if (f.count > (frames.at(-1)?.count ?? 0)) {
              const lastRep = annotate(ex, counter.reps.at(-1), [...frames, f])
              const line =
                goal && goal === f.count
                  ? 'Đã đạt mục tiêu ' + goal + ' lần'
                  : String(f.count) + (lastRep.uncertain ? '. Kiểm tra lại góc quay' : '')
              speak(line, true)
            }
            frames.push(f)
            if (t >= 298) {
              stopRecording()
              return
            }
          } else {
            if (f.issue) {
              stable = 0
              deadline = 0
              status(f.issue)
              speak(f.issue)
            } else {
              stable = stable || now
              status(armed ? 'Giữ nguyên vị trí…' : 'Đã thấy khớp · ' + ex.view)
              if (armed && now - stable >= 800 && !deadline) {
                deadline = now + 5000
                speak('Sẵn sàng, bắt đầu sau năm giây', true)
              }
            }
            $('countdown').textContent = deadline
              ? String(Math.max(0, Math.ceil((deadline - now) / 1000)))
              : ''
            if (armed && deadline && now >= deadline) {
              const parts = []
              rec = recorder(stream)
              rec.ondataavailable = (e) => {
                if (e.data.size) parts.push(e.data)
              }
              rec.onerror = () => fail(Error('Không ghi được video'), id)
              rec.onstop = () => {
                if (epoch !== id) return
                if (!parts.length) {
                  fail(Error('Chưa ghi được khung hình'), id)
                  return
                }
                const clip = new Blob(parts, { type: rec.mimeType })
                const length = (performance.now() - began) / 1000
                closeStream()
                analyze(clip, length)
              }
              rec.start(1000)
              began = performance.now()
              mode = 'record'
              armed = false
              counter = new Counter(ex)
              frames = []
              $('countdown').textContent = ''
              $('flip').disabled = true
              $('record').textContent = 'Dừng và xem'
              speak('Bắt đầu', true)
            }
          }
        }
        raf = requestAnimationFrame(tick)
      } catch (e) {
        fail(e, id)
      }
    }
    raf = requestAnimationFrame(tick)
  } catch (e) {
    fail(
      e.name === 'NotAllowedError' ? Error('Cần quyền camera để quay. Bạn vẫn có thể chọn video có sẵn.') : e,
      id,
    )
  }
}
function stopRecording() {
  if (mode !== 'record') return
  mode = 'stopping'
  cancelAnimationFrame(raf)
  $('camera').hidden = true
  status('Đang chuẩn bị xem lại…')
  if (rec?.state === 'recording') rec.stop()
}
$('live').onclick = camera
$('flip').onclick = () => {
  front = !front
  camera()
}
$('record').onclick = () => {
  if (mode === 'record') {
    stopRecording()
    return
  }
  armed = !armed
  deadline = 0
  $('countdown').textContent = ''
  $('record').textContent = armed ? 'Hủy đếm ngược' : 'Tự quay sau 5s'
  if (!armed) speak('', true)
}
$('voice').onchange = () => speak('', true)
window.pauseFit = () => {
  if (mode === 'record') stopRecording()
  else if (mode === 'preview') {
    reset()
    show('home')
  } else if (mode === 'review') v.pause()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) window.pauseFit()
})
window.addEventListener('pagehide', closeStream)
async function deliver(blob) {
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
  if (native()) {
    await bridge('clip', 'begin', ext)
    for (let i = 0; i < blob.size; i += 196608) {
      const part = blob.slice(i, i + 196608)
      const data = await new Promise((ok, bad) => {
        const reader = new FileReader()
        reader.onload = () => ok(reader.result.split(',')[1])
        reader.onerror = bad
        reader.readAsDataURL(part)
      })
      if (!(await bridge('clip', 'data', data))) throw Error('Không lưu được video')
    }
    if (!(await bridge('clip', 'share'))) throw Error('Không thể mở bảng chia sẻ')
  } else {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'Tafi-Fit-' + Date.now() + '.' + ext
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  }
}
$('export').onclick = async () => {
  if (writing || mode !== 'review') return
  writing = true
  mode = 'export'
  v.pause()
  const current = v.currentTime,
    rate = v.playbackRate,
    buttons = ['back', 'play', 'speed', 'export', 'save', 'seek', 'skeleton', 'sound'].map($),
    prior = buttons.map((b) => b.disabled)
  for (const btn of buttons) btn.disabled = true
  $('reps').inert = $('intervals').inert = true
  $('screen').scrollIntoView({ block: 'center' })
  let input, r
  try {
    speed(1)
    await seek(0)
    const out = document.createElement('canvas')
    out.width = canvas.width
    out.height = canvas.height
    const c = out.getContext('2d'),
      parts = []
    if (!out.captureStream) throw Error('Trình duyệt này chưa hỗ trợ xuất video')
    input = out.captureStream(24)
    const withAudio = await routeAudio(input)
    r = recorder(input)
    r.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data)
    }
    const done = waitEventLong(r)
    function draw() {
      if (mode !== 'export' || v.ended) return
      const f = nearest(v.currentTime)
      c.drawImage(v, 0, 0, out.width, out.height)
      paint(c, f)
      display(f, v.currentTime)
      const size = Math.max(12, Math.round(out.width / 28))
      c.font = 'bold ' + size + 'px sans-serif'
      c.fillStyle = '#101614db'
      c.fillRect(0, 0, out.width, size * 1.8)
      c.fillStyle = '#c4fa63'
      c.fillText(
        'Tafi Fit  /  ' +
          ex.name +
          '  ·  ' +
          f.count +
          ' rep  ·  ' +
          (f.issue ? '—' : Math.round(f.value) + '°'),
        size * 0.4,
        size * 1.2,
        out.width - size,
      )
      status('Đang xuất ' + Math.floor((v.currentTime / v.duration) * 100) + '% · Giữ ứng dụng mở')
      raf = requestAnimationFrame(draw)
    }
    await v.play()
    r.start(500)
    draw()
    await new Promise((resolve, reject) => {
      const stop = () => {
        $('cancelExport').hidden = true
        cancelExport = null
        clearTimeout(timer)
        v.onended = v.onerror = null
        document.removeEventListener('visibilitychange', abort)
      }
      const abort = () => {
        stop()
        reject(Error('Đã dừng xuất video. Giữ ứng dụng mở và thử lại.'))
      }
      $('cancelExport').hidden = false
      cancelExport = () => {
        stop()
        reject(Error('Đã hủy xuất video'))
      }
      const timer = setTimeout(abort, (v.duration + 25) * 1000)
      v.onended = () => {
        stop()
        resolve()
      }
      v.onerror = abort
      document.addEventListener('visibilitychange', abort)
    })
    r.stop()
    await done
    if (!parts.length) throw Error('Không tạo được tệp video')
    status('Đang lưu bản có khung xương…')
    await deliver(new Blob(parts, { type: r.mimeType }))
    notify('Đã tạo video · ' + (withAudio ? 'Kèm âm thanh gốc' : 'Không âm thanh'))
  } catch (e) {
    notify(e.message || 'Xuất video không thành công')
  } finally {
    cancelAnimationFrame(raf)
    if (r?.state === 'recording') r.stop()
    input?.getTracks().forEach((t) => t.stop())
    v.pause()
    speed(rate)
    v.currentTime = current
    stopAt = Infinity
    mode = 'review'
    writing = false
    buttons.forEach((b, i) => (b.disabled = prior[i]))
    $('reps').inert = $('intervals').inert = false
    v.muted = true
    sourceNode?.disconnect()
    redraw()
  }
}
$('cancelExport').onclick = () => cancelExport?.()
function waitEventLong(recorder) {
  return new Promise((resolve, reject) => {
    recorder.onstop = resolve
    recorder.onerror = () => reject(Error('Lỗi bộ mã hóa video'))
  })
}

function present(length) {
  const { score, reps, coverage } = result
  const uncertain = reps.filter((r) => r.uncertain).length
  const count = reps.length
  const metrics = document.createElement('p')
  metrics.textContent =
    (goal ? count + '/' + goal + ' rep · ' : '') +
    (score == null ? 'Chưa đủ 3 rep rõ để so sánh' : 'Độ đều ' + score + '/100') +
    ' · ' +
    coverage +
    '% khung hình rõ'
  const note = document.createElement('span')
  note.textContent =
    (uncertain ? uncertain + ' rep cần xác nhận. ' : '') +
    'Độ đều so sánh thời gian và biên độ giữa các rep, không phải điểm kỹ thuật.'
  $('insights').replaceChildren(metrics, note)
  $('intervals').replaceChildren()
  const parts = gaps(frames)
  if (counter.initialPartial?.end)
    parts.unshift({ ...counter.initialPartial, reason: 'Đoạn đầu thiếu tư thế bắt đầu · chưa tính rep' })
  if (counter.phase === 2 && counter.begin >= (reps.at(-1)?.end ?? 0))
    parts.push({ start: counter.begin, end: length, reason: 'Cuối video chưa về tư thế ban đầu' })
  for (const gap of parts) {
    const button = document.createElement('button')
    button.textContent = seconds(gap.start) + ' – ' + seconds(gap.end) + ' · ' + gap.reason
    button.onclick = () => {
      v.pause()
      stopAt = Infinity
      v.currentTime = gap.start
      $('screen').scrollIntoView({ block: 'center' })
    }
    $('intervals').append(button)
  }
  const chart = $('trace'),
    c = chart.getContext('2d'),
    w = chart.width,
    h = chart.height
  c.clearRect(0, 0, w, h)
  for (const r of reps) {
    c.fillStyle = r.notes.length ? '#8153366e' : '#335f436e'
    c.fillRect((w * r.start) / length, 0, (w * (r.end - r.start)) / length, h)
  }
  c.lineWidth = 4
  c.strokeStyle = '#c4fa63'
  c.beginPath()
  let start = true
  for (const f of frames) {
    if (f.issue || f.value == null) {
      start = true
      continue
    }
    const x = (w * f.t) / length,
      y = 6 + (h - 12) * (1 - f.value / 180)
    if (start) c.moveTo(x, y)
    else c.lineTo(x, y)
    start = false
  }
  c.stroke()
  chart.onclick = (e) => {
    if (mode !== 'review') return
    v.pause()
    stopAt = Infinity
    v.currentTime = (length * (e.clientX - chart.getBoundingClientRect().left)) / chart.clientWidth
  }
}

let mix, sourceNode
async function routeAudio(input) {
  if (!$('sound').checked || !allowAudio) return false
  const capture = v.captureStream || v.mozCaptureStream
  if (capture) {
    const tracks = capture.call(v)
    const audio = tracks.getAudioTracks()[0]
    tracks.getVideoTracks().forEach((t) => t.stop())
    if (audio) {
      input.addTrack(audio)
      return true
    }
    return false
  }
  if (!window.AudioContext) return false
  mix ??= new AudioContext()
  await mix.resume()
  sourceNode ??= mix.createMediaElementSource(v)
  sourceNode.disconnect()
  const sink = mix.createMediaStreamDestination()
  sourceNode.connect(sink)
  v.muted = false
  input.addTrack(sink.stream.getAudioTracks()[0])
  return true
}

// Return control to Flutter only when the start page is already visible.
window.fitBack = () => {
  if (writing) {
    cancelExport?.()
    return true
  }
  if (!$('history').hidden || !$('hub').hidden) {
    show('home')
    return true
  }
  if (!$('studio').hidden) {
    if (mode === 'record') stopRecording()
    else if (mode !== 'stopping') $('back').click()
    return true
  }
  return false
}

document.querySelector('main').inert = true
initHub({ show, notify, select })
  .then(() => {
    document.querySelector('main').inert = false
  })
  .catch(() => {
    document.querySelector('main').textContent =
      'Không mở được dữ liệu. Hãy đóng và mở lại Tafi Fit. Dữ liệu cũ chưa bị ghi đè.'
  })
