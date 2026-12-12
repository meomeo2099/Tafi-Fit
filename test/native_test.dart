import 'dart:convert';
import 'dart:io';
import 'package:flutter/services.dart';
import 'dart:math' as math;
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';
import 'package:tafi_fit/main.dart' as app;
import 'package:tafi_fit/motion.dart';

void main() {
  final all = (jsonDecode(File('assets/moves.json').readAsStringSync()) as List)
      .cast<Data>();
  app.moves = all;
  Points sample(Data ex, double value) {
    final ids = ex['ids'];
    final a = value * math.pi / 180;
    return {
      ids[0]: (x: 300.0, y: 200.0, z: 0.0, confidence: .98),
      ids[1]: (x: 200.0, y: 200.0, z: 0.0, confidence: .98),
      ids[2]: (
        x: 200 + 100 * math.cos(a),
        y: 200 + 100 * math.sin(a),
        z: 0.0,
        confidence: .98,
      ),
    };
  }

  for (final hz in [6, 15, 24, 30, 60]) {
    test('$hz FPS, all 112 trajectories', () {
      expect(all.length, 112);
      for (final ex in all) {
        final tr = Tracker(ex);
        final sign = (ex['turn'] - ex['start']).sign;
        final a = (ex['start'] - sign * 10).clamp(1, 179);
        final b = (ex['turn'] + sign * 10).clamp(1, 179);
        for (int i = 0; i <= hz * 12; i++) {
          final t = i / hz;
          final value = a + (b - a) * (.5 - .5 * math.cos(t * math.pi / 1.5));
          tr.add(t, sample(ex, value));
        }
        expect(tr.reps.length, 4, reason: ex['name']);
        expect(similarity(tr.reps.first.curve, tr.reps.first.curve), 100);
      }
    });
  }
  test('lost joints break an unfinished cycle', () {
    final tr = Tracker(all.first);
    for (int i = 0; i < 90; i++) {
      tr.add(
        i / 30,
        i < 40
            ? sample(all.first, 170 - 2.0 * i)
            : i < 60
            ? {}
            : sample(all.first, 170),
      );
    }
    expect(tr.reps, isEmpty);
  });
  test('weekly schedule', () {
    final week = app.buildWeek({
      'days': [0, 2, 4],
      'mode': 'PPL',
      'goal': 'Tăng cơ',
      'gears': all.map((e) => e['gear']).toList(),
      'minutes': 45,
    });
    expect(week.whereType<Map>().map((r) => r['title']), [
      'Đẩy',
      'Kéo',
      'Chân',
    ]);
  });
  testWidgets('native navigation and exercise setup', (tester) async {
    tester.view.physicalSize = const Size(375, 812);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel('flutter_tts'),
      (c) async => 1,
    );
    await tester.pumpWidget(
      MaterialApp(
        home: app.Home({
          'active': 'first',
          'people': {
            'first': {
              'name': 'Tôi',
              'config': <String, dynamic>{},
              'workouts': <String, dynamic>{},
              'sessions': [],
              'measurements': <String, dynamic>{},
            },
          },
        }),
      ),
    );
    await tester.pumpAndSettle();
    for (final name in ['HLV', 'Số đo', 'Lịch sử', 'Bài tập']) {
      await tester.tap(find.text(name).last);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: name);
    }
    await tester.enterText(
      find.byType(TextField).first,
      'Straight-arm pulldown',
    );
    await tester.pumpAndSettle();
    expect(find.text('Kéo xô thẳng tay'), findsOneWidget);
    await tester.tap(find.text('Kéo xô thẳng tay'));
    await tester.pumpAndSettle();
    expect(find.text('Trực tiếp'), findsOneWidget);
  });
}
