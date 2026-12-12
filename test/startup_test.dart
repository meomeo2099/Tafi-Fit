import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tafi_fit/main.dart' as app;

void main() {
  testWidgets('First frame does not wait for Android orientation or storage', (
    tester,
  ) async {
    final pending = Completer<void>();
    final bus = tester.binding.defaultBinaryMessenger;
    bus.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'SystemChrome.setPreferredOrientations') {
        await pending.future;
      }
      return null;
    });
    await tester.pumpWidget(const MaterialApp(home: app.Startup()));
    expect(find.text('Tafi Fit 4.1.3'), findsOneWidget);
    expect(find.byType(LinearProgressIndicator), findsOneWidget);
    pending.complete();
    await tester.pump(const Duration(seconds: 9));
    await tester.pump(const Duration(seconds: 14));
    await tester.pump(const Duration(seconds: 14));
    await tester.pump();
    expect(tester.takeException(), isNull);
  });
}
