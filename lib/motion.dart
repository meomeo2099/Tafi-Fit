import 'dart:math' as math;

typedef Data = Map<String, dynamic>;
typedef Joint = ({double x, double y, double z, double confidence});
typedef Points = Map<int, Joint>;
const bones = [
  (11, 12),
  (11, 13),
  (13, 15),
  (12, 14),
  (14, 16),
  (11, 23),
  (12, 24),
  (23, 24),
  (23, 25),
  (25, 27),
  (24, 26),
  (26, 28),
  (27, 31),
  (28, 32),
];
List<int> indices(List ids, int side) => [
  for (int i in ids) i.isOdd ? i + side : i - side,
];
double? angle(Points points, List<int> ids, {bool depth = false}) {
  final p = points[ids[0]], q = points[ids[1]], r = points[ids[2]];
  if (p == null || q == null || r == null) return null;
  final x = p.x - q.x, y = p.y - q.y, z = depth ? p.z - q.z : 0.0;
  final a = r.x - q.x, b = r.y - q.y, c = depth ? r.z - q.z : 0.0;
  final d = math.sqrt((x * x + y * y + z * z) * (a * a + b * b + c * c));
  return d < 4
      ? null
      : math.acos(((x * a + y * b + z * c) / d).clamp(-1, 1)) * 180 / math.pi;
}

class Sample {
  final double t;
  final Points points;
  final List<int> ids;
  final double? value;
  final String phase;
  int count;
  final double? speed;
  Sample(
    this.t,
    this.points,
    this.ids,
    this.value,
    this.phase,
    this.count,
    this.speed,
  );
}

class Rep {
  final double start, turn, end, range, peak, hold;
  final int side;
  final List<double> curve;
  final List<String> notes;
  String _label = '';
  String get label => _label;
  void Function()? _onChange;
  set label(String value) {
    _label = value;
    _onChange?.call();
  }

  bool get manual => side == -1;
  Rep.manual(double time)
    : this(time, time, time, 0, 0, 0, -1, const [], const ['Thêm thủ công']);
  bool get accepted => !['Đếm nhầm', 'Chưa đủ rep'].contains(label);
  Rep(
    this.start,
    this.turn,
    this.end,
    this.range,
    this.peak,
    this.hold,
    this.side,
    this.curve,
    this.notes,
  );
  Data json() => manual
      ? {'manual': true, 'end': end, 'notes': notes, 'label': label}
      : {
          'start': start,
          'turn': turn,
          'end': end,
          'range': range.round(),
          'extreme': peak.round(),
          'side': side,
          'label': label,
          'notes': notes,
          'curve': curve,
          'hold': hold,
        };
}

double similarity(List a, List b) {
  if (a.isEmpty || b.isEmpty) return 0;
  var prev = List.filled(b.length + 1, double.infinity)..[0] = 0;
  for (num x in a) {
    final next = List.filled(b.length + 1, double.infinity);
    for (int j = 1; j <= b.length; j++) {
      next[j] =
          (x - (b[j - 1] as num)).abs().toDouble() +
          math.min(prev[j - 1], math.min(prev[j], next[j - 1]));
    }
    prev = next;
  }
  return (100 - prev.last / math.max(a.length, b.length) * 2)
      .clamp(0, 100)
      .toDouble();
}

class Tracker {
  final Data ex;
  final bool adaptive;
  final double? armCm;
  Tracker(this.ex, {this.adaptive = true, this.armCm});
  final history = <Sample>[];
  final reps = <Rep>[];
  late final _lanes = [
    for (int s = 0; s < 2; s++) _Lane(ex, s, adaptive, armCm),
  ];
  int displaySide = 0;

  // Simultaneous limbs describe one repetition. A new alternating stroke
  // has its own extremum outside the preceding stroke's interval.
  bool _duplicate(Rep r) {
    for (final other in reps.reversed) {
      if (other.end < r.start) break;
      if (other.side == r.side || other.manual) continue;
      final overlap =
          math.min(other.end, r.end) - math.max(other.start, r.start);
      final shorter = math.min(r.end - r.start, other.end - other.start);
      if (overlap >= .5 * shorter &&
          (other.turn - r.turn).abs() <= .42 * shorter)
        return true;
    }
    return false;
  }

  void recount() {
    int i = 0, count = 0;
    for (final f in history) {
      while (i < reps.length && reps[i].end <= f.t) {
        if (reps[i++].accepted) count++;
      }
      f.count = count;
    }
  }

  bool get unfinished => _lanes.any(
    (lane) => lane.turned && (reps.isEmpty || lane.tip > reps.last.end),
  );

  void addManual(double time) {
    if (history.isEmpty) return;
    final r = Rep.manual(
      time.clamp(history.first.t, history.last.t).toDouble(),
    );
    final next = reps.indexWhere((x) => x.end > r.end);
    reps.insert(next < 0 ? reps.length : next, r);
    recount();
  }

  void removeManual(Rep r) {
    if (r.manual) {
      reps.remove(r);
      recount();
    }
  }

  Sample add(double t, Points points) {
    if (history.isNotEmpty && t <= history.last.t) return history.last;
    final p = Points.from(points)
      ..removeWhere(
        (i, v) =>
            !v.confidence.isFinite ||
            v.confidence < .5 ||
            !v.x.isFinite ||
            !v.y.isFinite,
      );
    final samples = [for (final lane in _lanes) lane.add(t, p)];
    final priority = _lanes[1].quality > _lanes[0].quality ? 1 : 0;
    for (final i in [priority, 1 - priority]) {
      final r = _lanes[i].completed;
      if (r != null && !_duplicate(r)) {
        r._onChange = recount;
        reps.add(r);
      }
    }
    final other = 1 - displaySide;
    if (samples[displaySide].value == null ||
        (_lanes[other].activity > _lanes[displaySide].activity + .23) ||
        (_lanes[other].activity == 0 &&
            _lanes[displaySide].activity == 0 &&
            _lanes[other].quality > _lanes[displaySide].quality + .08))
      displaySide = other;
    final f = samples[displaySide]
      ..count = reps.where((r) => r.accepted).length;
    history.add(f);
    return f;
  }
}

class _Lane {
  final Data ex;
  final int s;
  final bool adaptive;
  final double? armCm;
  _Lane(this.ex, this.s, this.adaptive, this.armCm);
  late final keys = indices(ex['ids'], s);
  late final double origin = (ex['start'] as num).toDouble();
  late final double span = (ex['turn'] as num) - origin;
  final history = <Sample>[];
  final clean = <Rep>[];
  final returns = <double>[];
  double activity = 0, quality = 0, tolerance = 0;
  double? previous;
  Rep? completed;
  bool ready = false, turned = false;
  double? smoothed, last, peakSince;
  double start = 0, tip = 0, edge = 0, extreme = 0, speed = 0, velocity = 0;

  void reset() {
    previous = null;
    history.clear();
    activity = 0;
    ready = false;
    turned = false;
    smoothed = null;
    last = null;
    peakSince = null;
    speed = 0;
    velocity = 0;
  }

  Sample add(double t, Points p) {
    completed = null;
    if (last != null && t - last! > .40) reset();
    quality = keys.map((k) => p[k]?.confidence ?? 0.0).reduce(math.min);
    final a = angle(p, keys);
    Sample push(double? val, String phase, [double? v]) {
      final f = Sample(t, p, keys, val, phase, 0, v);
      history.add(f);
      return f;
    }

    if (a == null) {
      activity = 0;
      peakSince = null;
      previous = null;
      return Sample(t, p, keys, null, 'Cần thấy rõ khớp', 0, null);
    }
    final dt = last == null ? 0.0 : t - last!;
    final sign = ((ex['turn'] as num) - (ex['start'] as num)).sign.toDouble();
    final prev = smoothed ?? a;
    if (dt > 0) velocity += (a - prev - velocity * dt) / (dt + .12);
    final gain = 2 * math.pi * (1.8 + .019 * velocity.abs()) * dt;
    final v = smoothed = dt == 0 ? a : prev + (a - prev) * gain / (1 + gain);
    double? hand;
    if (armCm != null && dt > 0 && history.isNotEmpty) {
      final u = p[13 + s], w = p[15 + s], old = history.last.points[15 + s];
      if (u != null && w != null && old != null && history.last.value != null) {
        double dist(Joint a, Joint b) =>
            math.sqrt(math.pow(a.x - b.x, 2) + math.pow(a.y - b.y, 2));
        final length = dist(u, w);
        if (length > 30) {
          final raw = dist(w, old) * armCm! / 100 / length / dt;
          speed += (raw - speed) * dt / (dt + .09);
          hand = speed;
        }
      }
    }
    last = t;
    // Normalized direction: 0 = full return, 1 = turning threshold.
    // Use measured angles for crossings. Filtering alone clips extrema at low FPS.
    final progress = (a - origin) / span;
    final prior = previous;
    previous = progress;
    final rest = progress <= tolerance;
    final peak = progress >= 1;
    activity = ready ? progress.clamp(0, 1).toDouble() : 0;
    if (turned) activity = math.max(activity, .3);
    final phases = ex['phases'] as List;
    if (!ready && !rest) {
      history.clear();
      return push(v, 'Về tư thế đầu', hand);
    }
    if (rest && !turned) {
      history.clear();
      ready = true;
      start = t;
      tip = t;
      edge = extreme = a;

      peakSince = null;
      return push(v, ex['id'] == 81 ? 'Giãn cơ' : 'Sẵn sàng', hand);
    }
    if (t - start > 15) {
      reset();
      return push(v, 'Bắt đầu lại', hand);
    }
    if ((a - extreme) * sign > .5) {
      extreme = a;
      tip = t;
    }
    if (peak) {
      peakSince ??= t;
      // Sparse frames can sample the apex only once. Require a preceding
      // approach, not an isolated rest-to-peak jump.
      if (t - peakSince! >= .045 ||
          (dt >= .095 && dt <= .22 && prior != null && prior > .28))
        turned = true;
    } else if (!turned) {
      if (peakSince != null && dt >= .095 && dt <= .22 && progress > .28)
        turned = true;
      peakSince = null;
    }
    var phase = turned ? (peak ? 'Giữ đỉnh' : phases[1]) : phases[0];
    if (ex['id'] == 81 && turned && peak) phase = 'Siết cơ';
    // A single jump from the bottom to rest cannot finish a cycle.
    if (turned && rest && prior != null && prior < .78 && dt <= .25) {
      if (t - start >= .4495 && tip - start >= .1495 && t - tip >= .1195) {
        final fs = history;
        final curve = List<double>.generate(
          24,
          (i) => fs[((fs.length - 1) * i / 23).round()].value!,
        );
        final notes = <String>[];
        final rom = (edge - extreme).abs();
        if (clean.length >= 2) {
          final ranges = clean.map((r) => r.range).toList()..sort();
          if (rom < .85 * ranges[ranges.length ~/ 2]) notes.add('Biên độ ngắn');
        }
        List<double> angles(List<int> k) => fs
            .map((f) => angle(f.points, indices(k, s)))
            .whereType<double>()
            .toList();
        final elbow = angles([11, 13, 15]), body = angles([11, 23, 27]);
        if (ex['key'] == 'arm' &&
            elbow.isNotEmpty &&
            elbow.reduce(math.max) - elbow.reduce(math.min) > 24)
          notes.add('Góc khuỷu thay đổi nhiều');
        if (ex['family'] == 2 && body.isNotEmpty && body.reduce(math.min) < 158)
          notes.add('Kiểm tra trục vai, hông và chân');
        if (t - tip < .35) notes.add('Pha trở về nhanh');
        final hold = fs.where((f) => (f.value! - extreme).abs() <= 5).toList();
        final dwell = hold.length > 1 ? hold.last.t - hold.first.t : 0.0;
        if (ex['id'] == 81 && dwell < .25) notes.add('Ít dừng ở đáy');
        final r = Rep(start, tip, t, rom, extreme, dwell, s, curve, notes);
        completed = r;
        clean.add(r);
        // Use a rolling median of actual returns, not last rep depth.
        // The tolerance may absorb small noise but never tighten the base rule.
        returns.add((a - origin) * sign);
        if (returns.length > 3) returns.removeAt(0);
        if (adaptive && returns.length == 3) {
          final margins = List.of(returns)..sort();
          tolerance = (2.0 + margins[1]).clamp(0, 2) / span.abs();
          tolerance = math.min(tolerance, .06);
        }
      }
      ready = true;
      turned = false;
      peakSince = null;
      history.clear();
      start = tip = t;
      edge = extreme = a;

      phase = ex['id'] == 81 ? 'Giãn cơ' : 'Sẵn sàng';
    }
    return push(v, phase, hand);
  }
}
