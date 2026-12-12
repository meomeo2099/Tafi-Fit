import { exercises, labels, bones, visible, measure, framing, Counter } from './engine.mjs'
const $ = (id) => document.getElementById(id),
  v = $('video'),
  canvas = $('pose'),
  ctx = canvas.getContext('2d')
const native = () => window.flutter_inappwebview?.callHandler
const bridge = (key, ...args) => window.flutter_inappwebview.callHandler(key, ...args)
const show = (id) => {
  for (const k of ['home', 'studio', 'history']) $(k).hidden = id !== k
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
  el.style.backgroundImage = 'url(art/' + (1 + Math.floor(e.id / 6)) + '.webp)'
  el.style.backgroundPosition = (e.id % 3) * 50 + '% ' + (e.id % 6 >= 3 ? 100 : 0) + '%'
  el.setAttribute('aria-label', e.name + ' · ' + e.muscle)
}
function exerciseRow(e) {
  const btn = row(e.name, e.group + ' · ' + e.view, '›', () => select(e))
  const thumbnail = document.createElement('i')
  picture(thumbnail, e)
  btn.prepend(thumbnail)
  return btn
}
function select(e) {
  ex = e
  $('group').textContent = e.group.toUpperCase() + '  /  ' + String(e.id + 1).padStart(2, '0')
  $('name').textContent = e.name
  $('metric').textContent = 'Góc đo · ' + labels[e.key]
  $('view').textContent = e.view
  $('tip').textContent = e.tip + ' Giữ máy cố định ở nơi đủ sáng.'
  $('muscle').textContent = e.muscle
  $('art').parentElement.classList.toggle(
    'wide',
    [2, 4, 9, 10, 11, 12, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 28, 29].includes(e.id),
  )
  picture($('art'), e)
  scrollTo({ top: 0, behavior: 'smooth' })
}
function list() {
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
  const items = exercises.filter(
    (e) =>
      (filter === 'Tất cả' || e.group === filter) &&
      norm(e.name + ' ' + e.group).includes(norm($('search').value.trim())),
  )
  $('total').textContent = items.length + ' bài'
  $('list').replaceChildren(...items.map(exerciseRow))
}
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
let history = []
try {
  history = JSON.parse(localStorage.getItem('sessions') || '[]')
} catch {}
async function persist(data) {
  if (native()) await bridge('history', JSON.stringify(data))
  else localStorage.setItem('sessions', JSON.stringify(data))
  history = data
}
async function historyPage() {
  if (native()) history = JSON.parse((await bridge('history')) || '[]')
  show('history')
  $('entries').replaceChildren()
  $('clear').hidden = !history.length
  if (!history.length) $('entries').textContent = 'Chưa có buổi tập được lưu.'
  for (const item of history) {
    const d = document.createElement('details'),
      s = document.createElement('summary'),
      del = document.createElement('button')
    s.textContent =
      item.name + ' · ' + item.reps.length + ' rep · ' + new Date(item.ts).toLocaleString('vi-VN')
    d.append(s)
    for (const [i, r] of item.reps.entries()) {
      const p = document.createElement('p')
      p.textContent = detail(r, i)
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
  if (confirm('Xóa toàn bộ kết quả đã lưu?')) {
    await persist([])
    historyPage()
  }
}
$('records').onclick = () => (!$('history').hidden ? show('home') : historyPage())
$('save').onclick = async () => {
  try {
    if (native()) history = JSON.parse((await bridge('history')) || '[]')
    await persist([{ name: ex.name, ts: Date.now(), reps: counter.reps }, ...history])
    $('save').disabled = true
    notify('Đã lưu số đo trên máy')
  } catch {
    notify('Không lưu được. Kiểm tra dung lượng thiết bị.')
  }
}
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
  const m = measure(pts, ex, w, h, counter.side)
  const issue =
    sum / n < 28
      ? 'Tăng ánh sáng'
      : result.landmarks.length > 1
        ? 'Chỉ để một người trong khung'
        : !pts.length
          ? 'Chưa thấy người tập'
          : framing(pts, ex, m.side, w, h)
  const f = { t, pts, ...m, issue }
  if (!live || mode === 'record') counter.update(t, issue ? null : m.value, m.side, m.diff)
  f.count = counter.reps.length
  return f
}
function paint(c, f) {
  if (!f) return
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
      c.fillStyle = '#fff'
      c.fill()
    }
}
function display(f, t) {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  paint(ctx, f)
  $('angle').textContent = f && !f.issue && f.value != null ? Math.round(f.value) + '°' : '—'
  $('count').textContent = f?.count ?? 0
  $('time').textContent = seconds(t)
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
  counter = new Counter(ex)
  $('review').hidden = $('camera').hidden = true
  $('countdown').textContent = ''
  $('progress').value = 0
  $('title').textContent = ex.name
  $('joint').textContent = labels[ex.key].toUpperCase()
  $('save').disabled = false
  $('records').disabled = false
  $('back').disabled = false
  display(null, 0)
}
function init() {
  reset()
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
  const reps = counter.reps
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
  const typical = mean((r) => r.range)
  $('reps').replaceChildren(
    ...reps.map((r, i) =>
      row(
        'Rep ' + (i + 1) + '  ·  ' + r.extreme + '°',
        seconds(r.turn - r.start) +
          ' đi  /  ' +
          seconds(r.end - r.turn) +
          ' về' +
          (reps.length >= 3 && r.range < typical * 0.8 ? ' · Biên độ nhỏ hơn trung bình hiệp' : '') +
          (ex.front && r.diff ? ' · Lệch tối đa ' + r.diff + '°' : ''),
        '▷  ' + seconds(r.end - r.start),
        async () => {
          v.pause()
          await seek(r.start)
          stopAt = r.end
          speed(0.5)
          await v.play()
        },
      ),
    ),
  )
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
          if (mode === 'record') {
            status('● Đang quay · ' + (f.issue || 'Đã thấy khớp'))
            if (f.issue) speak(f.issue)
            else if (f.count > frames.at(-1)?.count) speak(String(f.count), true)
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
    await bridge('clip', 'share')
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
    buttons = ['back', 'play', 'speed', 'export', 'save', 'seek'].map($),
    prior = buttons.map((b) => b.disabled)
  for (const btn of buttons) btn.disabled = true
  $('reps').inert = true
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
        clearTimeout(timer)
        v.onended = v.onerror = null
        document.removeEventListener('visibilitychange', abort)
      }
      const abort = () => {
        stop()
        reject(Error('Đã dừng xuất video. Giữ ứng dụng mở và thử lại.'))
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
    status('Đã tạo video có khung xương · Không âm thanh')
  } catch (e) {
    status(e.message || 'Xuất video không thành công')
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
    $('reps').inert = false
    redraw()
  }
}
function waitEventLong(recorder) {
  return new Promise((resolve, reject) => {
    recorder.onstop = resolve
    recorder.onerror = () => reject(Error('Lỗi bộ mã hóa video'))
  })
}
