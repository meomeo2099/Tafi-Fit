import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:flutter_test/flutter_test.dart';
import 'package:tafi_fit/motion.dart';

final all = (jsonDecode(File('assets/moves.json').readAsStringSync()) as List)
    .cast<Data>();
Points pose(int id, double degrees, [int side = 0, double confidence = .98]) {
  final k = indices(all[id]['ids'], side);
  final a = degrees * pi / 180;
  return {
    k[0]: (x: 300.0, y: 200.0, z: 0.0, confidence: confidence),
    k[1]: (x: 200.0, y: 200.0, z: 0.0, confidence: confidence),
    k[2]: (
      x: 200 + 100 * cos(a),
      y: 200 + 100 * sin(a),
      z: 0.0,
      confidence: confidence,
    ),
  };
}

double wave(double t, double period, double rest, double low) =>
    rest + (low - rest) * (.5 - .5 * cos(2 * pi * t / period));
Tracker run(
  int id,
  int hz,
  double seconds,
  Points Function(double) gen, {
  bool adapt = true,
}) {
  final tr = Tracker(all[id], adaptive: adapt);
  for (int i = 0; i <= seconds * hz; i++) tr.add(i / hz, gen(i / hz));
  return tr;
}

void main() {
  for (final hz in [6, 15, 30, 60]) {
    test('Active side, alternating and simultaneous at $hz FPS', () {
      for (final id in [1, 22, 111]) {
        double v(double t) => wave(t, 3, 170, 45);
        final alt = run(id, hz, 24, (t) {
          final left = (t ~/ 3).isEven;
          return {
            ...pose(id, left ? v(t) : 170),
            ...pose(id, left ? 170 : v(t), 1, .91),
          };
        });
        expect(alt.reps.map((r) => r.side), [0, 1, 0, 1, 0, 1, 0, 1]);
        final right = run(
          id,
          hz,
          24,
          (t) => {...pose(id, 170), ...pose(id, v(t), 1, .91)},
        );
        expect(right.reps.length, 8);
        expect(right.reps.every((r) => r.side == 1), isTrue);
        final both = run(
          id,
          hz,
          25,
          (t) => {...pose(id, v(t)), ...pose(id, v(max(0, t - .13)), 1, .91)},
        );
        expect(both.reps.length, 8);
      }
    });
    test(
      'No phantom rep from spike, partial, hidden joints or missing start at $hz FPS',
      () {
        for (final path in <double Function(double)>[
          (t) => t <= 1
              ? 170 - 80 * t
              : t == 2
              ? 175
              : 90,
          (t) => t == 2 ? 90 : 170,
          (t) => wave(t, 3, 170, 123),
          (t) => wave(t, 6, 90, 170),
        ]) {
          expect(run(0, hz, 3, (t) => pose(0, path(t))).reps, isEmpty);
        }
        expect(
          run(0, hz, 3, (t) => pose(0, wave(t, 3, 170, 90), 0, .2)).reps,
          isEmpty,
        );
        expect(
          run(
            0,
            hz,
            3,
            (t) => (t - 1.5).abs() < .35 ? {} : pose(0, wave(t, 3, 170, 90)),
          ).reps,
          isEmpty,
        );
      },
    );
    test('Adaptive return never locks out the fourth rep at $hz FPS', () {
      for (Data ex in all) {
        final id = ex['id'] as int;
        final s = (ex['turn'] - ex['start']).sign;
        final a = (ex['start'] - s * 2).clamp(1, 179).toDouble(),
            b = (ex['turn'] + s * 25).clamp(1, 179).toDouble();
        final tr = run(id, hz, 15, (t) => pose(id, wave(t, 3, a, b)));
        expect(tr.reps.length, 5, reason: ex['name']);
      }
      expect(
        run(0, hz, 30, (t) => pose(0, wave(t, 3, 156, 90))).reps.length,
        10,
      );
    });
    test('Fast squats, 20 sample offsets at $hz FPS', () {
      for (int offset = 0; offset < 20; offset++) {
        final tr = run(
          0,
          hz,
          9,
          (t) => pose(
            0,
            wave((t - .3 - offset / hz / 20).clamp(0, 8), .8, 170, 90),
          ),
        );
        expect(tr.reps.length, 10, reason: 'offset $offset');
      }
    });
  }
  test('Review edits update the timeline without inventing joint data', () {
    final tr = run(0, 30, 6, (t) => pose(0, wave(t, 3, 170, 90)));
    expect(tr.history.last.count, 2);
    final first = tr.reps.first;
    first.label = 'Đếm nhầm';
    expect(tr.history[90].count, 0);
    expect(tr.history.last.count, 1);
    tr.addManual(2.8);
    expect(tr.history[83].count, 0);
    expect(tr.history[84].count, 1);
    expect(tr.history.last.count, 2);
    final manual = tr.reps.singleWhere((r) => r.manual);
    expect(manual.json().containsKey('range'), false);
    tr.removeManual(manual);
    expect(tr.history.last.count, 1);
    first.label = 'Đạt';
    expect(tr.history.last.count, 2);
    first.label = 'Chưa đủ rep';
    expect(tr.history.last.count, 1);
  });
  test('An unfinished final rep stays pending', () {
    final tr = run(0, 30, 2, (t) => pose(0, wave(t, 3, 170, 90)));
    expect(tr.unfinished, isTrue);
    expect(tr.reps, isEmpty);
    tr.addManual(tr.history.last.t);
    expect(tr.unfinished, isFalse);
    expect(tr.history.last.count, 1);
  });
}
