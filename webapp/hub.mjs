import { exercises } from './engine.mjs'
import {
  fields,
  goals,
  groups,
  gear,
  person,
  fresh,
  iso,
  shift,
  weekday,
  number,
  plan,
  daily,
  done,
  started,
  move,
  nextFree,
  previous,
  suggestions,
  reminders,
  prescription,
  catchUp,
} from './coach.mjs'
const $ = (id) => document.getElementById(id)
const copy = (x) => JSON.parse(JSON.stringify(x))
const native = () => window.flutter_inappwebview?.callHandler
const call = (...a) => window.flutter_inappwebview.callHandler(...a)
const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const key = 'tafi31'
const opts = (a, v) => a.map((x) => '<option ' + (x == v ? 'selected' : '') + '>' + x + '</option>').join('')
const choices = (a, s, n) =>
  a
    .map(
      (x, i) =>
        '<label><input type="checkbox" name="' +
        n +
        '" value="' +
        i +
        '" ' +
        (s.includes(x) ? 'checked' : '') +
        '>' +
        x +
        '</label>',
    )
    .join('')
const val = (id) => $(id).value
const unit = (k) => (k === 'weight' ? 'kg' : 'cm')
const fmt = (d) => d.split('-').reverse().join('/')
const delta = (x) => (x > 0 ? '+' : '') + Number(x.toFixed(2))
let state,
  pending = false,
  notify,
  open,
  select,
  day = iso(),
  measureDay = iso(),
  metric = 'weight',
  linked,
  rest = 0
const me = () => state.people[state.active]
const safe = (fn) => async (ev) => {
  try {
    await fn(ev)
  } catch (e) {
    notify(e.message || 'Không thể lưu thay đổi.')
  }
}
function button(id, fn) {
  $(id).onclick = safe(fn)
}
function paint() {
  $('who').replaceChildren(
    ...Object.entries(state.people).map(([id, p]) => new Option(p.name, id, false, id === state.active)),
  )
  $('who').value = state.active
  $('owner').textContent = me().name
  document.dispatchEvent(new Event('profileReady'))
  $('storage').textContent = native() ? 'SQLite trên điện thoại' : 'Dữ liệu trên trình duyệt này'
}
async function save(fn, alarm = false) {
  if (pending) throw Error('Đang lưu, vui lòng thử lại.')
  pending = true
  try {
    const hadAlarm = Object.values(state.people).some((p) => p.config.alarm)
    const next = copy(state)
    fn(next.people[next.active], next)
    if (native()) {
      if (!(await call('profiles', JSON.stringify(next))))
        throw Error('Dữ liệu đã thay đổi. Hãy mở lại ứng dụng.')
      next.rev++
    } else {
      next.rev++
      localStorage.setItem(key, JSON.stringify(next))
    }
    state = next
    paint()
    if (alarm && native() && (Object.values(state.people).some((p) => p.config.alarm) || hadAlarm))
      await sync()
  } finally {
    pending = false
  }
}
async function sync() {
  try {
    if (!(await call('reminders', ...reminders(state))))
      notify('Đã lưu lịch. Chưa bật được thông báo, hãy kiểm tra quyền.')
  } catch {
    notify('Chưa cập nhật được thông báo.')
  }
}
export const records = () => me().sessions
export async function saveRecords(data) {
  await save((p) => (p.sessions = data))
}
export function resetLink() {
  linked = null
}
export async function attach(record) {
  if (!linked || linked.owner !== state.active || exercises[linked.id].name !== record.name) return false
  const r = daily(me(), linked.date),
    it = r?.items.find((i) => i.id === linked.id)
  if (!it || it.logs.length !== linked.index || it.logs.length >= it.sets) return false
  if (
    !confirm(
      'Ghi ' +
        record.reps.length +
        ' rep · ' +
        linked.kg +
        ' kg vào lịch HLV? Chọn Hủy để chỉ lưu phân tích.',
    )
  ) {
    linked = null
    return false
  }
  const kg = linked.kg
  await log(linked.date, linked.id, record.reps.length, kg, record)
  linked = null
  return true
}
export async function initHub(api) {
  notify = api.notify
  open = api.show
  select = api.select
  if (
    !native() &&
    location.pathname.endsWith('/index.html') &&
    location.pathname.split('/')[1].length === 32
  ) {
    await new Promise((resolve) => {
      window.addEventListener('flutterInAppWebViewPlatformReady', resolve, { once: true })
      setTimeout(resolve, 3500)
    })
    if (!native()) throw Error('Chưa kết nối được dữ liệu. Hãy mở lại ứng dụng.')
  }
  if (native()) state = JSON.parse(await call('profiles'))
  else {
    const raw = localStorage.getItem(key)
    state = raw ? JSON.parse(raw) : fresh(JSON.parse(localStorage.getItem('sessions') || '[]'))
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(state))
      localStorage.removeItem('sessions')
    }
  }
  paint()
  if (Object.values(state.people).some((p) => p.config.autoMove && p.config.lastCheck !== iso())) {
    await save((p, s) => Object.values(s.people).forEach((member) => catchUp(member, iso())), true)
  } else if (native() && Object.values(state.people).some((p) => p.config.alarm)) void sync()
  $('who').onchange = safe(async () => {
    const id = val('who')
    $('who').value = state.active
    await save((p, s) => {
      if (s.people[id]) s.active = id
    })
    reset()
  })
  button('manage', () => profile())
  button('today', async () => {
    day = iso()
    if (me().config.autoMove && me().config.lastCheck !== day) await save((p) => catchUp(p, day), true)
    coach()
  })
  button('stats', () => {
    measureDay = iso()
    stats()
  })
  button('library', () => open('home'))
  button('skip', () => {
    rest = 0
    clock()
  })
  setInterval(clock, 500)
}
function reset() {
  linked = null
  rest = 0
  clock()
  day = measureDay = iso()
  metric = 'weight'
  $('target').value = 0
  $('exerciseFilter').value = ''
  $('entries').replaceChildren()
  $('trends').replaceChildren()
  $('hub').replaceChildren()
  open('home')
}
function hub(tab, html) {
  open('hub')
  for (const b of document.querySelectorAll('#nav button')) b.classList.toggle('active', b.id === tab)
  $('hub').innerHTML = html
}
function profile() {
  hub(
    'manage',
    `<h2>Hồ sơ cá nhân</h2><label>Tên hiển thị<input id="personName" maxlength="40"></label>
 <div class="actions"><button id="rename">Đổi tên</button><button id="create" class="primary">Thêm người</button></div>
 <p>Nhập tên mới rồi bấm Thêm người để tạo hồ sơ trống. Chọn tên ở đầu trang để chuyển người.</p>
 <p class="note">Các hồ sơ dùng chung điện thoại, không có mật khẩu riêng. Lịch sử từ 3.0 thuộc hồ sơ đầu tiên. Gỡ ứng dụng có thể làm mất dữ liệu.</p>
 <button id="remove" class="danger">Xóa hồ sơ đang chọn</button>`,
  )
  $('personName').value = me().name
  $('personName').onfocus = () => $('personName').select()
  $('remove').disabled = Object.keys(state.people).length === 1
  for (const action of ['rename', 'create'])
    button(action, async () => {
      const name = val('personName').trim()
      if (
        !name ||
        Object.entries(state.people).some(
          ([id, p]) =>
            (action === 'create' || id !== state.active) && p.name.toLowerCase() === name.toLowerCase(),
        )
      )
        throw Error('Hãy nhập tên mới, không trùng hồ sơ đã có.')
      await save((p, s) => {
        if (action === 'create') {
          s.active = 'p' + Date.now()
          s.people[s.active] = person(name)
        } else p.name = name
      })
      reset()
      notify('Đang dùng hồ sơ ' + name)
    })
  button('remove', async () => {
    if (!confirm('Xóa toàn bộ lịch tập, số đo và phân tích của ' + me().name + '?')) return
    await save((p, s) => {
      delete s.people[s.active]
      s.active = Object.keys(s.people)[0]
    }, true)
    reset()
  })
}
function stats() {
  const rows = me().measurements,
    dates = Object.keys(rows).sort(),
    series = dates.filter((d) => rows[d][metric] != null)
  const values = series.map((d) => rows[d][metric]),
    last = values.at(-1),
    u = unit(metric)
  hub(
    'stats',
    `<div class="line"><h2>Tiến độ</h2><select id="metricPick">${opts(Object.values(fields), fields[metric])}</select></div>
 <div class="panel"><strong>${last == null ? 'Chưa có số đo' : last + ' ' + u}</strong>
 <p>${series.length > 1 ? delta(last - values.at(-2)) + ' ' + u + ' so với lần trước · ' + delta(last - values[0]) + ' ' + u + ' từ đầu' : series.length ? 'Đã ghi ngày ' + fmt(series[0]) : 'Thêm lần đo đầu tiên bên dưới.'}</p>
 <canvas id="graph" width="620" height="170" ${series.length < 2 ? 'hidden' : ''}></canvas>
 <small>${series.length > 1 ? fmt(series[0]) + ' — ' + fmt(series.at(-1)) : ''}</small></div>
 <div class="line"><h2>Nhập số đo</h2><input type="date" id="measureDay" value="${measureDay}" max="${iso()}"></div>
 <div class="grid">${Object.entries(fields)
   .map(
     ([k, v]) =>
       '<label>' +
       v +
       ' (' +
       unit(k) +
       ')<input inputmode="decimal" id="m-' +
       k +
       '" value="' +
       (rows[measureDay]?.[k] ?? '') +
       '"></label>',
   )
   .join('')}</div>
 <p class="note">Mỗi ngày một bản ghi. Chỉ cần nhập chỉ số muốn theo dõi. Để trống để bỏ một chỉ số khi sửa.</p>
 <button class="primary" id="saveBody">${rows[measureDay] ? 'Cập nhật' : 'Lưu số đo'}</button>
 <h2>Lịch sử số đo</h2>${dates
   .reverse()
   .map(
     (d) =>
       '<div class="panel"><b>' +
       fmt(d) +
       '</b><p>' +
       Object.entries(rows[d])
         .map(([k, v]) => fields[k] + ' ' + v + ' ' + unit(k))
         .join(' · ') +
       '</p><button data-edit="' +
       d +
       '">Sửa</button> <button data-del="' +
       d +
       '">Xóa</button></div>',
   )
   .join('')}`,
  )
  if (series.length > 1) {
    const g = $('graph').getContext('2d'),
      mn = Math.min(...values),
      mx = Math.max(...values),
      x = (i) =>
        25 +
        (570 * (Date.parse(series[i]) - Date.parse(series[0]))) /
          (Date.parse(series.at(-1)) - Date.parse(series[0])),
      y = (i) => (mx === mn ? 85 : 142 - (112 * (values[i] - mn)) / (mx - mn))
    g.strokeStyle = g.fillStyle = '#c4fa63'
    g.lineWidth = 4
    g.beginPath()
    values.forEach((v, i) => g.lineTo(x(i), y(i)))
    g.stroke()
    values.forEach((v, i) => {
      g.beginPath()
      g.arc(x(i), y(i), 6, 0, Math.PI * 2)
      g.fill()
    })
  }
  $('metricPick').onchange = () => {
    metric = Object.keys(fields)[$('metricPick').selectedIndex]
    stats()
  }
  $('measureDay').onchange = () => {
    if (val('measureDay')) {
      measureDay = val('measureDay')
      stats()
    }
  }
  button('saveBody', async () => {
    if (!val('measureDay') || measureDay > iso()) throw Error('Chọn ngày đo không sau hôm nay.')
    const row = {}
    for (const k of Object.keys(fields)) if (val('m-' + k).trim()) row[k] = number(val('m-' + k), 0.01, 999)
    if (!Object.keys(row).length) throw Error('Nhập ít nhất một số đo.')
    await save((p) => (p.measurements[measureDay] = row))
    if (!(metric in row)) metric = Object.keys(row)[0]
    stats()
    notify('Đã lưu số đo')
  })
  document.querySelectorAll('[data-edit]').forEach(
    (b) =>
      (b.onclick = () => {
        measureDay = b.dataset.edit
        stats()
      }),
  )
  document.querySelectorAll('[data-del]').forEach(
    (b) =>
      (b.onclick = safe(async () => {
        if (confirm('Xóa số đo ngày ' + fmt(b.dataset.del) + '?')) {
          await save((p) => delete p.measurements[b.dataset.del])
          stats()
        }
      })),
  )
}
function setup() {
  const c = me().config
  hub(
    'today',
    `<h2>Thiết lập HLV</h2>
 <div class="grid"><label>Mục tiêu<select id="aim">${opts(goals, c.goal)}</select></label>
 <label>Chia lịch<select id="split">${opts(['Tự động', 'Toàn thân', 'PPL', 'Trên / dưới', 'Kết hợp'], c.mode)}</select></label>
 <label>Phút / buổi<select id="minutes">${opts([20, 30, 45, 60, 75], c.minutes || 45)}</select></label>
 <label>Nghỉ (giây)<select id="pause">${opts([30, 45, 60, 90, 120, 180], c.rest || 60)}</select></label></div>
 <label id="focusWrap">Nhóm ưu tiên<select id="focus">${opts(groups, c.focus)}</select></label>
 <p class="note">PPL chia buổi đẩy, kéo và chân. Kết hợp thêm thân trên và thân dưới. Bạn có thể sửa từng buổi sau khi tạo.</p>
 <h3>Ngày tập mỗi tuần</h3><div class="chips">${choices(
   labels,
   (c.days || [0, 2, 4]).map((i) => labels[i]),
   'days',
 )}</div>
 <h3>Dụng cụ có sẵn</h3><div class="chips">${choices(gear, c.gears || gear, 'gears')}</div>
 <label class="auto"><input type="checkbox" id="autoMove" ${c.autoMove ? 'checked' : ''}> Tự dời buổi bỏ lỡ</label>
 <p class="note">Khi mở app, chuyển tối đa một buổi chưa ghi hiệp trong 7 ngày qua sang ngày trống gần nhất từ hôm nay.</p>
 <div ${native() ? '' : 'hidden'}><h3>Nhắc tập trên máy</h3><label><input id="alert" type="checkbox" ${c.alarm ? 'checked' : ''}>Bật nhắc tập</label><input type="time" id="alarm" value="${c.alarm || '18:00'}">
 <p class="note">Nhắc theo giờ địa phương trong 28 ngày tới, tối đa 60 mốc chung cho các hồ sơ. Mở app để cập nhật. Giờ báo có thể trễ.</p></div>
 <p class="note">Lịch mẫu dựa trên lựa chọn của bạn. Thay đổi lịch sẽ giữ lại buổi đã ghi hiệp.</p>
 <div class="actions"><button id="cancelPlan">Trở về</button><button class="primary" id="plan">Tạo lịch</button></div>`,
  )
  $('focusWrap').hidden = val('aim') !== goals[4]
  $('aim').onchange = () => {
    $('focusWrap').hidden = val('aim') !== goals[4]
    if (val('aim') === goals[5])
      document.querySelectorAll('[name=gears]').forEach((b) => (b.checked = gear[b.value] === 'Không tạ'))
  }
  button('cancelPlan', () => coach())
  button('plan', async () => {
    const checked = (name) =>
      Array.from(document.querySelectorAll('[name=' + name + ']:checked'), (b) => Number(b.value))
    const days = checked('days'),
      gears = checked('gears').map((i) => gear[i])
    if (!days.length || !gears.length) throw Error('Chọn ngày tập và ít nhất một loại dụng cụ.')
    if ($('alert').checked && !val('alarm')) throw Error('Chọn giờ nhắc tập.')
    const config = plan(
      {
        autoMove: $('autoMove').checked,
        lastCheck: iso(),
        goal: val('aim'),
        mode: val('split'),
        focus: val('focus'),
        days,
        gears,
        minutes: +val('minutes'),
        rest: +val('pause'),
        alarm: $('alert').checked ? val('alarm') : '',
      },
      iso(),
    )
    if (c.week && !confirm('Thay lịch từ hôm nay? Các buổi chưa tập đã tùy chỉnh sẽ được tạo lại.')) return
    await save((p) => {
      for (const k of Object.keys(p.workouts)) if (k >= iso() && !started(p.workouts[k])) delete p.workouts[k]
      p.config = { ...config, motion: p.config.motion }
    }, true)
    day = iso()
    coach()
  })
}
function clock() {
  const left = Math.max(0, Math.ceil((rest - Date.now()) / 1000))
  $('timer').hidden = !left
  $('remain').textContent = 'Nghỉ · ' + left + ' s'
  if (rest && !left) {
    rest = 0
    notify('Đã hết thời gian nghỉ')
  }
}
function rowFor(p, it, i, active) {
  const e = exercises[it.id],
    before = previous(p, it.id, day),
    last = it.logs.at(-1) ?? before?.logs.at(-1),
    finished = it.logs.length >= it.sets
  return `<div class="panel ${active ? 'current' : ''}"><b>${finished ? '✓ ' : ''}${e.name}</b>
 <p>${e.vi} · ${it.logs.length}/${it.sets} hiệp × ${it.reps} rep</p>
 <small>${it.logs.map((l, j) => 'H' + (j + 1) + ' · ' + l.reps + ' rep / ' + l.kg + ' kg').join(' · ')}</small>
 ${
   active
     ? `<p class="note">${suggestions(before)}</p>
 <div class="grid"><label>Rep thực tế<input id="actual" inputmode="numeric" value="${it.reps}"></label><label>Tạ (kg)<input id="load" inputmode="decimal" value="${last?.kg ?? 0}"></label></div>
 <div class="actions"><button id="analyzeSet">Phân tích</button><button id="finishSet" class="primary">Ghi hiệp</button></div>`
     : ''
 }
 ${!finished && !active ? '<button data-pick="' + i + '">Tập bài này</button> ' : ''}
 ${it.logs.length ? '<button data-undo="' + i + '">Hoàn tác hiệp</button> ' : ''}
 <button data-adjust="${i}">Sửa</button></div>`
}
function coach(focus = -1) {
  linked = null
  const p = me(),
    c = p.config
  if (!c.week) {
    hub(
      'today',
      '<div class="panel"><small>HLV CÁ NHÂN</small><h1>Lịch tập của bạn</h1><p>Chọn mục tiêu, thời gian và dụng cụ. Mỗi hồ sơ có lịch và nhật ký riêng.</p><button class="primary" id="setup">Tạo lịch tập</button></div>',
    )
    button('setup', setup)
    return
  }
  const r = daily(p, day) || { title: 'Ngày nghỉ', items: [] }
  const active = focus >= 0 ? focus : r.items.findIndex((it) => it.logs.length < it.sets)
  const start = shift(day, -weekday(day)),
    week = labels.map((_, i) => shift(start, i))
  const muscles = [
    ...new Set(
      week.flatMap(
        (d) => p.workouts[d]?.items.filter((i) => i.logs.length).map((i) => exercises[i.id].group) || [],
      ),
    ),
  ]
  const art = muscles
    .map((group) => {
      const e = exercises.find((e) => e.group === group)
      return (
        '<div><i style="background-image:url(art/' +
        (1 + Math.floor(e.family / 6)) +
        '.webp);background-position:' +
        (e.family % 3) * 50 +
        '% ' +
        (e.family % 6 >= 3 ? 100 : 0) +
        '%"></i>' +
        group +
        '</div>'
      )
    })
    .join('')
  const missed = Array.from({ length: 7 }, (_, i) => shift(iso(), -i - 1)).find((d) => {
    const a = daily(p, d)
    return a?.items.length && !started(a)
  })
  const free = nextFree(p, day < iso() ? shift(iso(), -1) : day)
  hub(
    'today',
    `<div class="line"><h2>HLV cá nhân</h2><button id="setup">Thiết lập</button></div>
 <p class="note">${c.goal} · ${c.days.length} buổi/tuần · ${c.minutes} phút · Nghỉ ${c.rest}s</p>
 <div class="line"><input type="date" id="workDate" value="${day}"><button id="now">Hôm nay</button></div>
 <div class="week">${week.map((d, i) => '<button data-day="' + d + '" class="' + (d === day ? 'active' : '') + '">' + labels[i] + '<br>' + (done(daily(p, d)) ? '✓' : daily(p, d)?.items.length ? '●' : '–') + '</button>').join('')}</div>
 <div class="note">${muscles.length ? 'Đã tập tuần này · ' + muscles.join(', ') : '● Ngày tập　– Nghỉ　✓ Hoàn thành'}</div>
 ${missed && day === iso() ? '<p><button id="missed">Buổi bỏ lỡ ' + fmt(missed) + ' · Xem và dời</button></p>' : ''}
 <div class="worked">${art}</div>
 <h2>${r.title} ${done(r) ? '· Hoàn thành' : ''}</h2>
 ${r.items.map((it, i) => rowFor(p, it, i, active === i && day <= iso())).join('')}
 <div class="actions"><button id="add">+ Thêm bài</button>${r.items.length && !started(r) && free ? '<button id="move">Dời đến ' + fmt(free) + '</button>' : ''}</div>
 <p class="note">Thêm và sửa chỉ áp dụng cho ngày đang xem. Đặt tạ bằng 0 nếu không dùng tạ. Ghi đủ hiệp sẽ chuyển sang bài kế tiếp.</p>`,
  )
  button('setup', setup)
  button('now', () => {
    day = iso()
    coach()
  })
  $('workDate').onchange = () => {
    if (val('workDate')) {
      day = val('workDate')
      coach()
    }
  }
  if ($('missed'))
    button('missed', () => {
      day = missed
      coach()
    })
  document.querySelectorAll('[data-day]').forEach(
    (b) =>
      (b.onclick = () => {
        day = b.dataset.day
        coach()
      }),
  )
  if ($('move'))
    button('move', async () => {
      await save((p) => move(p, day, free), true)
      day = free
      coach()
    })
  button('add', () => edit(r, -1))
  document.querySelectorAll('[data-adjust]').forEach((b) => (b.onclick = () => edit(r, +b.dataset.adjust)))
  document.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => coach(+b.dataset.pick)))
  document.querySelectorAll('[data-undo]').forEach(
    (b) =>
      (b.onclick = safe(async () => {
        const i = +b.dataset.undo
        await save((u) => u.workouts[day].items[i].logs.pop(), true)
        rest = 0
        clock()
        coach(i)
      })),
  )
  if ($('finishSet')) {
    const it = r.items[active]
    button('finishSet', async () => {
      const n = number(val('actual'), 1, 999)
      if (!Number.isInteger(n)) throw Error('Số rep phải là số nguyên.')
      await log(day, it.id, n, number(val('load'), 0, 9999))
      coach(it.logs.length + 1 >= it.sets ? -1 : active)
      $('finishSet')?.closest('.panel').scrollIntoView({ block: 'nearest' })
    })
    button('analyzeSet', () => {
      const kg = number(val('load'), 0, 9999)
      open('home')
      select(exercises[it.id])
      $('target').value = it.reps
      linked = { owner: state.active, date: day, id: it.id, index: it.logs.length, kg }
      notify('Lưu kết quả phân tích để ghi hiệp vào lịch.')
    })
    if (focus >= 0) $('finishSet').closest('.panel').scrollIntoView({ block: 'nearest' })
  }
}
function edit(r, i) {
  const old = r.items[i],
    avail = exercises.filter((e) => !r.items.some((x, j) => j !== i && x.id === e.id))
  if (!avail.length) return notify('Đã có tất cả bài tập.')
  const it = old || prescription(avail[0].id, me().config)
  hub(
    'today',
    `<h2>${old ? 'Sửa' : 'Thêm'} bài · ${fmt(day)}</h2>
 <select id="choose" ${it.logs.length ? 'disabled' : ''}>${avail.map((e) => '<option value="' + e.id + '" ' + (e.id === it.id ? 'selected' : '') + '>' + e.name + ' · ' + e.vi + '</option>').join('')}</select>
 <div class="grid"><label>Số hiệp<input id="sets" inputmode="numeric" value="${it.sets}"></label><label>Rep / hiệp<input id="repsGoal" inputmode="numeric" value="${it.reps}"></label></div>
 <div class="actions"><button id="cancelEdit">Hủy</button><button id="saveEdit" class="primary">Lưu bài</button></div>
 ${old && !it.logs.length ? '<button id="deleteExercise">Bỏ bài này</button>' : ''}`,
  )
  button('cancelEdit', () => coach())
  async function change(item) {
    const next = copy(r)
    if (i < 0) next.items.push(item)
    else if (item) next.items[i] = item
    else next.items.splice(i, 1)
    if (!r.items.length || !next.items.length) next.title = next.items.length ? 'Tùy chỉnh' : 'Ngày nghỉ'
    await save((p) => (p.workouts[day] = next), true)
    coach()
  }
  button('saveEdit', async () => {
    const sets = number(val('sets'), Math.max(1, it.logs.length), 30),
      reps = number(val('repsGoal'), 1, 200)
    if (!Number.isInteger(sets) || !Number.isInteger(reps)) throw Error('Nhập số nguyên.')
    await change({ ...it, id: +val('choose'), sets, reps })
  })
  if ($('deleteExercise')) button('deleteExercise', () => change(null))
}
async function log(date, id, reps, kg, record) {
  await save((p) => {
    const r = copy(daily(p, date)),
      it = r.items.find((x) => x.id === id)
    if (it.logs.length >= it.sets) throw Error('Đã đủ hiệp.')
    it.logs.push({ reps, kg, ts: Date.now() })
    p.workouts[date] = r
    if (record) p.sessions.unshift(record)
  }, true)
  if (date === iso() && !done(me().workouts[date])) rest = Date.now() + 1000 * me().config.rest
  clock()
}

export function preferences() {
  return me().config.motion || {}
}
export function setMotion(values) {
  return save((p) => (p.config.motion = { ...p.config.motion, ...values }))
}
export function reference(id) {
  return preferences().refs?.[id]
}
export function putReference(id, value) {
  return setMotion({ refs: { ...preferences().refs, [id]: value } })
}
