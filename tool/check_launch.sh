#!/usr/bin/env bash
# Test an isolated emulator with the same APK that goes to testers.
set -eu
pkg=vn.tafi.tafi_fit.native412
adb install -r Tafi-Fit-4.1.2-Universal.apk
adb shell input keyevent 82
for attempt in 1 2; do
  adb shell am force-stop "$pkg"
  adb logcat -c
  adb shell am start -W -n "$pkg/vn.tafi.tafi_fit.MainActivity"
  for i in $(seq 1 35); do
    if adb logcat -d -s TafiFit:I | grep -q 'Home ready'; then break; fi
    sleep 1
  done
  sleep 3
  adb exec-out screencap -p > "start-$attempt.png"
  adb logcat -d -s AndroidRuntime:E flutter:E libc:F DEBUG:F TafiFit:I > "launch-$attempt.log"
  tail -80 "launch-$attempt.log"
  adb shell pidof "$pkg"
  grep -q 'Home ready' "launch-$attempt.log"
  adb shell dumpsys window | grep -E "mCurrentFocus=.*$pkg"
done
