"""Generate platform projects, register native offline video readers."""
from pathlib import Path
import subprocess, sys, shutil
root=Path(__file__).resolve().parents[1]
def patch(path,old,new):
    p=root/path
    s=p.read_text()
    if new in s:return
    if old not in s:raise ValueError('Unexpected template: '+path)
    p.write_text(s.replace(old,new,1))
def mobile():
    if not (root/'android/app/src/main/AndroidManifest.xml').exists() or not (root/'ios/Runner/Info.plist').exists():
        subprocess.run(['flutter','create','--no-pub','--org','vn.tafi','--project-name','tafi_fit','--platforms','android,ios','.'],cwd=root,check=True)
    manifest='android/app/src/main/AndroidManifest.xml'
    # Refresh a platform project already generated for the 4.1.0 beta.
    generated=root/manifest
    generated.write_text(generated.read_text().replace('android:label="Tafi Fit 4.1"', 'android:label="Tafi Fit 4.1.1"'))
    generated.write_text(generated.read_text().replace('android:label="Tafi Fit 4.1.1"', 'android:label="Tafi Fit 4.1.2"'))
    if 'android:label="Tafi Fit 4.1.2"' not in generated.read_text():
        patch(manifest,'    <application\n        android:label="tafi_fit"','''    <uses-permission android:name="android.permission.CAMERA"/>
    <uses-feature android:name="android.hardware.camera.any" android:required="false"/>
    <application
        android:allowBackup="false"
        android:label="Tafi Fit 4.1.2"''')
    patch(manifest,'<queries>','<queries>\n        <intent><action android:name="android.intent.action.TTS_SERVICE"/></intent>')
    patch(manifest,'@mipmap/ic_launcher','@drawable/tafi')
    (root/'android/app/src/main/res/drawable/tafi.xml').write_bytes((root/'tool/tafi.xml').read_bytes())
    patch('ios/Runner/Info.plist','<dict>','''<dict>
    <key>NSCameraUsageDescription</key><string>Quay và phân tích động tác ngay trên máy.</string>
    <key>NSPhotoLibraryUsageDescription</key><string>Chọn video tập luyện để đo góc và đếm rep.</string>
    <key>NSMicrophoneUsageDescription</key><string>Trình chọn video của hệ thống có thể yêu cầu mic khi quay phim.</string>
''')
    patch(manifest,'<application\n','<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>\n    <application\n')
    patch(manifest,'</application>',"""    <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationReceiver"/>
        <receiver android:exported="false" android:name="com.dexterous.flutterlocalnotifications.ScheduledNotificationBootReceiver">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED"/>
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED"/>
            </intent-filter>
        </receiver>
    </application>""")
    gradle='android/app/build.gradle.kts'
    project=root/gradle
    project.write_text(project.read_text().replace('applicationIdSuffix = ".native41"', 'applicationIdSuffix = ".native411"'))
    project.write_text(project.read_text().replace('applicationIdSuffix = ".native411"', 'applicationIdSuffix = ".native412"'))
    patch(gradle,'defaultConfig {','defaultConfig {\n        applicationIdSuffix = ".native412"')
    if 'io.flutter.embedding.android.EnableImpeller' not in generated.read_text():
        patch(manifest, '<activity', '<meta-data android:name="io.flutter.embedding.android.EnableImpeller" android:value="false"/>\n        <activity')
    patch(gradle,'compileOptions {','compileOptions {\n        isCoreLibraryDesugaringEnabled = true')
    patch(gradle,'flutter {','dependencies { coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5") }\n\nflutter {')
    test=root/'test/widget_test.dart'
    if test.exists() and 'counter increments' in test.read_text().lower(): test.unlink()


    shutil.copyfile(root/'native/MainActivity.kt',root/'android/app/src/main/kotlin/vn/tafi/tafi_fit/MainActivity.kt')
    shutil.copyfile(root/'native/AppDelegate.swift',root/'ios/Runner/AppDelegate.swift')
    project=root/'ios/Runner.xcodeproj/project.pbxproj'
    project.write_text(project.read_text().replace('IPHONEOS_DEPLOYMENT_TARGET = 15.0;', 'IPHONEOS_DEPLOYMENT_TARGET = 15.5;'))
    pod=root/'ios/Podfile'
    if not pod.exists():
        template=Path(shutil.which('flutter')).resolve().parents[1]/'packages/flutter_tools/templates/cocoapods/Podfile-ios'
        shutil.copyfile(template,pod)
    pod.write_text(pod.read_text().replace("# platform :ios, '15.0'", "platform :ios, '15.5'"))

if __name__=='__main__':
    mobile()
    subprocess.run(['flutter','pub','get'],check=True,cwd=root)
