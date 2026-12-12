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
  final int count;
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
  String label = '';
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
  Data json() => {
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
  int? side;
  bool ready = false, turned = false;
  double? smoothed, last, peakSince;
  double start = 0, tip = 0, edge = 0, extreme = 0, speed = 0, velocity = 0;
  int first = 0;
  void reset() {
    side = null;
    ready = false;
    turned = false;
    smoothed = null;
    last = null;
    peakSince = null;
    speed = 0;
    velocity = 0;
  }

  Sample add(double t, Points points) {
    if (last != null && (t - last! > .40 || t <= last!)) reset();
    final p = Points.from(points)
      ..removeWhere(
        (i, v) => v.confidence < .5 || !v.x.isFinite || !v.y.isFinite,
      );
    List<int> ids(int i) => indices(ex['ids'], i);
    double quality(int s) =>
        ids(s).map((k) => p[k]?.confidence ?? 0.0).reduce(math.min);
    final s = side ?? (quality(1) > quality(0) ? 1 : 0);
    final keys = ids(s);
    final a = angle(p, keys);
    Sample push(double? val, String phase, [double? v]) {
      final f = Sample(t, p, keys, val, phase, reps.length, v);
      history.add(f);
      return f;
    }

    if (a == null) return push(null, 'Cần thấy rõ khớp');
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
    final clean = reps.where((r) => r.accepted && r.side == s).toList();
    final shift = adaptive && clean.length >= 3
        ? ((clean.last.range -
                      ((ex['turn'] as num) - (ex['start'] as num)).abs()) *
                  .10)
              .clamp(0, 4)
        : 0;
    final rest = (v - (ex['start'] as num)) * sign <= -shift;
    final peak = (v - (ex['turn'] as num)) * sign >= 0;
    final phases = ex['phases'] as List;
    if (!ready && !rest) return push(v, 'Về tư thế đầu', hand);
    if (rest && !turned) {
      side = s;
      ready = true;
      start = t;
      tip = t;
      edge = extreme = v;
      first = history.length;
      peakSince = null;
      return push(v, ex['id'] == 81 ? 'Giãn cơ' : 'Sẵn sàng', hand);
    }
    if (t - start > 15) {
      reset();
      return push(v, 'Bắt đầu lại', hand);
    }
    if ((v - extreme) * sign > .5) {
      extreme = v;
      tip = t;
    }
    if (peak) {
      peakSince ??= t;
      if (t - peakSince! >= .045) turned = true;
    } else if (!turned) {
      peakSince = null;
    }
    var phase = turned ? (peak ? 'Giữ đỉnh' : phases[1]) : phases[0];
    if (ex['id'] == 81 && turned && peak) phase = 'Siết cơ';
    if (turned && rest) {
      if (t - start >= .4495 && tip - start >= .1495 && t - tip >= .1195) {
        final fs = history
            .sublist(first)
            .where((f) => f.value != null)
            .toList();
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
        reps.add(Rep(start, tip, t, rom, extreme, dwell, s, curve, notes));
      }
      ready = true;
      turned = false;
      peakSince = null;
      start = tip = t;
      edge = extreme = v;
      first = history.length;
      phase = ex['id'] == 81 ? 'Giãn cơ' : 'Sẵn sàng';
    }
    return push(v, phase, hand);
  }
}
