part of 'main.dart';

const fields = {
  'weight': 'Cân nặng',
  'chest': 'Ngực',
  'waist': 'Eo',
  'belly': 'Bụng',
  'hips': 'Mông',
  'arm': 'Bắp tay',
  'thigh': 'Đùi',
  'calf': 'Bắp chân',
  'neck': 'Cổ',
};
const goals = [
  'Tăng cơ',
  'Giảm mỡ',
  'Sức mạnh',
  'Duy trì',
  'Ưu tiên nhóm cơ',
  'Tại nhà',
];
const modes = ['Tự động', 'Toàn thân', 'PPL', 'Trên / dưới', 'Kết hợp'];
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const splits = {
  'Toàn thân': ['Chân', 'Ngực', 'Lưng', 'Mông', 'Vai', 'Bụng', 'Tay'],
  'Đẩy': ['Ngực', 'Vai', 'Tay', 'Ngực', 'Vai', 'Tay'],
  'Kéo': ['Lưng', 'Tay', 'Lưng', 'Vai', 'Tay', 'Lưng'],
  'Chân': ['Chân', 'Mông', 'Chân', 'Bụng', 'Mông', 'Chân'],
  'Thân trên': ['Lưng', 'Ngực', 'Vai', 'Tay', 'Lưng', 'Ngực'],
  'Thân dưới': ['Chân', 'Mông', 'Bụng', 'Chân', 'Mông', 'Chân'],
};
Data copyMap(Data d) => jsonDecode(jsonEncode(d));
Data? daily(Data p, DateTime d) {
  final c = p['config'];
  return p['workouts'][day(d)] ??
      (c['week'] != null && day(d).compareTo(c['start']) >= 0
          ? c['week'][d.weekday - 1]
          : null);
}

Data prescription(int id, Data c) => {
  'id': id,
  'sets': (c['minutes'] ?? 45) <= 30
      ? 2
      : c['goal'] == 'Sức mạnh'
      ? 4
      : 3,
  'reps': {'Sức mạnh': 6, 'Giảm mỡ': 12, 'Tại nhà': 12}[c['goal']] ?? 10,
  'logs': [],
};
List buildWeek(Data c) {
  final days = c['days'] as List;
  final mode = c['mode'] == 'Tự động'
      ? (c['goal'] == 'Tại nhà'
            ? 'Toàn thân'
            : [
                '',
                'Toàn thân',
                'Toàn thân',
                'PPL',
                'Trên / dưới',
                'Kết hợp',
                'PPL',
                'Toàn thân',
              ][days.length])
      : c['mode'];
  final order = switch (mode) {
    'PPL' => ['Đẩy', 'Kéo', 'Chân'],
    'Trên / dưới' => ['Thân trên', 'Thân dưới'],
    'Kết hợp' => ['Đẩy', 'Kéo', 'Chân', 'Thân trên', 'Thân dưới'],
    _ => ['Toàn thân'],
  };
  return List.generate(7, (i) {
    final slot = days.indexOf(i);
    if (slot < 0) return null;
    final title = order[slot % order.length], items = <Data>[];
    final groups = [
      if (c['goal'] == 'Ưu tiên nhóm cơ') c['focus'],
      ...splits[title]!,
    ];
    for (final g in groups) {
      final options = moves
          .where(
            (e) =>
                e['group'] == g &&
                c['gears'].contains(e['gear']) &&
                !items.any((it) => it['id'] == e['id']) &&
                (title != 'Đẩy' ||
                    (e['family'] != 24 && (g != 'Tay' || e['family'] == 7))) &&
                (title != 'Kéo' ||
                    (g != 'Tay' || e['family'] != 7) &&
                        (g != 'Vai' || e['family'] == 24)),
          )
          .toList();
      if (options.isNotEmpty)
        items.add(
          prescription(
            options[(slot ~/ order.length) % options.length]['id'],
            c,
          ),
        );
      if (items.length >=
          ({20: 3, 30: 4, 45: 5, 60: 6, 75: 7}[c['minutes']] ?? 5))
        break;
    }
    return {'title': title, 'items': items};
  });
}

extension Plan on _Home {
  Widget calendar() => Row(
    children: [
      IconButton(
        onPressed: () =>
            updateUI(() => date = date.subtract(const Duration(days: 1))),
        icon: const Icon(Icons.chevron_left),
      ),
      Expanded(
        child: TextButton(
          onPressed: () async {
            final d = await showDatePicker(
              context: context,
              initialDate: date,
              firstDate: DateTime(1900),
              lastDate: DateTime(2200),
            );
            if (d != null && mounted) updateUI(() => date = d);
          },
          child: Text('${weekdays[date.weekday - 1]} • ${day(date)}'),
        ),
      ),
      IconButton(
        onPressed: () =>
            updateUI(() => date = date.add(const Duration(days: 1))),
        icon: const Icon(Icons.chevron_right),
      ),
    ],
  );
  Future<void> syncAlarms() async {
    final times = <int>{};
    for (final p in people.values) {
      final alarm = p['config']['alarm'];
      if (alarm is! String || alarm.isEmpty) continue;
      for (int i = 0; i < 28; i++) {
        final d = DateTime.now().add(Duration(days: i));
        final at = DateTime.tryParse('${day(d)}T$alarm:00');
        if (at != null &&
            at.isAfter(DateTime.now()) &&
            daily(p, d)?['items'].any((it) => it['logs'].length < it['sets']) ==
                true)
          times.add(at.millisecondsSinceEpoch);
      }
    }
    if (!await schedule(times.toList()..sort()))
      toast('Kiểm tra quyền thông báo để nhận lời nhắc.');
  }

  Future<void> catchUp() async {
    final now = DateTime.now();
    if (people.values.any(
      (p) =>
          p['config']['autoMove'] == true &&
          p['config']['lastCheck'] != day(now),
    )) {
      await save(() {
        for (final p in people.values) {
          final c = p['config'];
          if (c['autoMove'] != true || c['lastCheck'] == day(now)) continue;
          c['lastCheck'] = day(now);
          for (int i = 1; i <= 7; i++) {
            if (moveSession(p, now.subtract(Duration(days: i)), now)) break;
          }
        }
      }, remind: true);
    } else if (people.values.any((p) => p['config']['alarm'] != null)) {
      await syncAlarms();
    }
  }

  bool moveSession(Data p, DateTime from, DateTime begin) {
    final r = daily(p, from);
    if (r == null ||
        r['items'].isEmpty ||
        r['items'].any((i) => i['logs'].isNotEmpty))
      return false;
    for (int i = 0; i < 28; i++) {
      final to = begin.add(Duration(days: i));
      if (daily(p, to)?['items'].isNotEmpty == true) continue;
      p['workouts'][day(to)] = copyMap(r);
      p['workouts'][day(from)] = {
        'title': 'Đã dời sang ${day(to)}',
        'items': [],
      };
      return true;
    }
    return false;
  }

  Future<void> configure() async {
    final gears = moves.map((e) => e['gear']).toSet().toList();
    final c = <String, dynamic>{
      'days': [0, 2, 4],
      'goal': goals.first,
      'mode': modes.first,
      'minutes': 45,
      'focus': 'Ngực',
      'gears': gears,
      'rest': 60,
      ...copyMap(config),
    };
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, refresh) {
          Widget menu(String name, String key, Iterable values) => choice(
            name,
            {for (final v in values) v: '$v'},
            c[key],
            (v) => refresh(() {
              c[key] = v;
              if (v == 'Tại nhà')
                c['gears'] = gears
                    .where((g) => g == 'Tạ đơn' || g == moves[2]['gear'])
                    .toList();
            }),
          );
          Widget chips(String key, List values) => Wrap(
            spacing: 4,
            children: [
              for (final v in values)
                FilterChip(
                  label: Text(key == 'days' ? weekdays[v] : '$v'),
                  selected: c[key].contains(v),
                  onSelected: (on) => refresh(() {
                    if (on) {
                      c[key].add(v);
                    } else {
                      c[key].remove(v);
                    }
                  }),
                ),
            ],
          );
          return AlertDialog(
            title: const Text('Lịch tập cá nhân'),
            content: SizedBox(
              width: 360,
              child: ListView(
                shrinkWrap: true,
                children: [
                  menu('Mục tiêu', 'goal', goals),
                  if (c['goal'] == 'Ưu tiên nhóm cơ')
                    menu(
                      'Ưu tiên',
                      'focus',
                      moves.map((e) => e['group']).toSet(),
                    ),
                  menu('Chia lịch', 'mode', modes),
                  menu('Thời lượng (phút)', 'minutes', [20, 30, 45, 60, 75]),
                  menu('Nghỉ (giây)', 'rest', {
                    30,
                    45,
                    60,
                    90,
                    120,
                    180,
                    c['rest'],
                  }),
                  chips('days', List.generate(7, (i) => i)),
                  const Text('Dụng cụ'),
                  chips('gears', gears),
                  SwitchListTile(
                    title: const Text('Tự dời buổi bỏ lỡ'),
                    value: c['autoMove'] == true,
                    onChanged: (v) => refresh(() => c['autoMove'] = v),
                  ),
                  ListTile(
                    title: Text(c['alarm'] ?? 'Đặt giờ nhắc'),
                    trailing: IconButton(
                      onPressed: () => refresh(() => c['alarm'] = null),
                      icon: const Icon(Icons.alarm_off),
                    ),
                    onTap: () async {
                      final t = await showTimePicker(
                        context: ctx,
                        initialTime: TimeOfDay.now(),
                      );
                      if (t != null && ctx.mounted)
                        refresh(
                          () => c['alarm'] =
                              '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}',
                        );
                    },
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Hủy'),
              ),
              FilledButton(
                onPressed: () {
                  c['days'].sort();
                  final week = buildWeek(c);
                  if (c['days'].isEmpty ||
                      week.any((r) => r != null && r['items'].isEmpty)) {
                    toast('Chọn thêm ngày hoặc dụng cụ phù hợp');
                    return;
                  }
                  c['week'] = week;
                  c['start'] = day(DateTime.now());
                  Navigator.pop(ctx, true);
                },
                child: const Text('Lưu lịch'),
              ),
            ],
          );
        },
      ),
    );
    if (yes == true)
      await save(() {
        person['config'] = c;
        date = DateTime.now();
      }, remind: true);
  }

  Data today() => person['workouts'][day(date)] ??= copyMap(
    daily(person, date) ?? {'title': 'Tự chọn', 'items': []},
  );
  Future<void> logSet(Data item, int reps) async {
    final raw = await ask(context, 'Số rep', initial: '$reps', number: true);
    if (raw == null || !mounted) return;
    final n = int.tryParse(raw);
    if (n == null || n < 1 || n > 999) return toast('Kiểm tra số rep');
    final kg = await ask(
      context,
      'Khối lượng tạ (kg)',
      initial: '0',
      number: true,
    );
    if (kg == null) return;
    final load = double.tryParse(kg.replaceAll(',', '.'));
    if (load == null || !load.isFinite || load < 0 || load > 2000)
      return toast('Kiểm tra số kg');
    if (!await save(() {
      final it = today()['items'].firstWhere((v) => v['id'] == item['id']);
      it['logs'].add({'reps': n, 'kg': load});
    }, remind: true))
      return;
    if (!mounted) return;
    rest?.cancel();
    seconds = config['rest'] ?? 60;
    rest = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (seconds <= 1) timer.cancel();
      updateUI(() => seconds = math.max(0, seconds - 1));
    });
  }

  Widget coach() {
    final r = daily(person, date);
    return ListView(
      children: [
        Row(
          children: [
            Expanded(child: heading('HLV cá nhân')),
            TextButton.icon(
              onPressed: configure,
              icon: const Icon(Icons.tune),
              label: const Text('Chia lịch'),
            ),
          ],
        ),
        calendar(),
        heading(
          r?['title'] ??
              (config['week'] == null
                  ? 'Chọn lịch tập để bắt đầu'
                  : 'Ngày nghỉ'),
        ),
        if (seconds > 0)
          Text(
            'Nghỉ • $seconds giây',
            style: const TextStyle(color: lime, fontSize: 20),
          ),
        for (final it in r?['items'] ?? [])
          panel([
            Row(
              spacing: 10,
              children: [
                art(moves[it['id']]),
                Expanded(child: Text(moves[it['id']]['vi'])),
                Text("${it['logs'].length}/${it['sets']} × ${it['reps']}"),
              ],
            ),
            for (final l in it['logs'])
              Text("${l['reps']} rep · ${l['kg']} kg"),
            if (it['logs'].length < it['sets'])
              Wrap(
                spacing: 10,
                children: [
                  FilledButton(
                    onPressed: () => open(moves[it['id']], item: it),
                    child: const Text('Phân tích'),
                  ),
                  TextButton(
                    onPressed: () => logSet(it, it['reps']),
                    child: const Text('Ghi hiệp'),
                  ),
                ],
              )
            else
              const Text('Đã hoàn thành', style: TextStyle(color: lime)),
            if (it['logs'].isEmpty)
              TextButton(
                onPressed: () => save(
                  () =>
                      today()['items'].removeWhere((v) => v['id'] == it['id']),
                  remind: true,
                ),
                child: const Text('Bỏ bài'),
              ),
          ]),
        TextButton(
          onPressed: () async {
            final id = await showDialog<int>(
              context: context,
              builder: (c) => SimpleDialog(
                title: const Text('Thêm bài'),
                children: [
                  for (final e in moves)
                    SimpleDialogOption(
                      onPressed: () => Navigator.pop(c, e['id']),
                      child: Text(e['vi']),
                    ),
                ],
              ),
            );
            if (id != null)
              await save(() {
                final items = today()['items'];
                if (!items.any((it) => it['id'] == id))
                  items.add(prescription(id, config));
              }, remind: true);
          },
          child: const Text('+ Thêm bài'),
        ),
        if (r != null && r['items'].isNotEmpty)
          TextButton(
            onPressed: () => save(() {
              if (!moveSession(person, date, date.add(const Duration(days: 1))))
                toast('Chỉ dời được buổi chưa tập sang ngày nghỉ còn trống');
            }, remind: true),
            child: const Text('Dời sang ngày nghỉ tiếp theo'),
          ),
      ],
    );
  }

  Widget measures() {
    final entries = person['measurements'];
    final days = (entries as Data).keys.toList()..sort();
    final row = entries[day(date)] ?? {};
    return ListView(
      children: [
        heading('Số đo • ${person['name']}'),
        calendar(),
        panel([
          for (final k in fields.keys)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(fields[k]!),
              trailing: Text(
                "${row[k] ?? '—'} ${k == 'weight' ? 'kg' : 'cm'}",
                style: const TextStyle(color: lime, fontSize: 17),
              ),
              onTap: () async {
                final value = await ask(
                  context,
                  fields[k]!,
                  initial: "${row[k] ?? ''}",
                  number: true,
                );
                if (value == null) return;
                final v = double.tryParse(value.replaceAll(',', '.'));
                if (v == null || !v.isFinite || v <= 0 || v > 700)
                  return toast('Kiểm tra số đo');
                await save(() {
                  (entries[day(date)] ??= {})[k] = v;
                });
              },
            ),
        ]),
        heading('Theo dõi thay đổi'),
        for (final d in days.reversed)
          ListTile(
            title: Text(d),
            subtitle: Text(
              [
                for (final k in fields.keys)
                  if (entries[d][k] != null) "${fields[k]} ${entries[d][k]}",
              ].join(' • '),
            ),
            onTap: () => updateUI(() => date = DateTime.parse(d)),
            trailing: IconButton(
              icon: const Icon(Icons.delete_outline),
              onPressed: () async {
                if (await confirm('Xóa số đo $d?'))
                  await save(() => entries.remove(d));
              },
            ),
          ),
      ],
    );
  }
}
