import 'dart:io';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:timezone/data/latest.dart' as zones;
import 'package:timezone/timezone.dart' as tz;

final notifications = FlutterLocalNotificationsPlugin();

Future<bool> schedule(List args) async {
  try {
    await notifications.initialize(
      const InitializationSettings(
        android: AndroidInitializationSettings('tafi'),
        iOS: DarwinInitializationSettings(
          requestAlertPermission: false,
          requestBadgePermission: false,
          requestSoundPermission: false,
        ),
      ),
    );
    if (args.isEmpty) {
      await notifications.cancelAll();
      return true;
    }
    if (Platform.isAndroid) {
      final ok = await notifications
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >()
          ?.requestNotificationsPermission();
      if (ok != true) return false;
    } else {
      final ok = await notifications
          .resolvePlatformSpecificImplementation<
            IOSFlutterLocalNotificationsPlugin
          >()
          ?.requestPermissions(alert: true, sound: true);
      if (ok != true) return false;
    }
    zones.initializeTimeZones();
    final zone = tz.getLocation(
      (await FlutterTimezone.getLocalTimezone()).identifier,
    );
    await notifications.cancelAll();
    for (final slot in args.take(60).indexed) {
      final when = tz.TZDateTime.fromMillisecondsSinceEpoch(
        zone,
        slot.$2 as int,
      );
      if (when.isBefore(tz.TZDateTime.now(zone))) continue;
      await notifications.zonedSchedule(
        100 + slot.$1,
        'Tafi Fit',
        'Đến giờ tập. Mở lịch để xem buổi hôm nay.',
        when,
        const NotificationDetails(
          android: AndroidNotificationDetails(
            'coach_v1',
            'Lịch tập',
            importance: Importance.high,
          ),
          iOS: DarwinNotificationDetails(),
        ),
        androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
      );
    }
    return true;
  } catch (_) {
    return false;
  }
}
