"""Generate the two platform projects with Flutter; pin and check ML assets."""
from pathlib import Path
import hashlib, tarfile, urllib.request, subprocess, io, sys
root=Path(__file__).resolve().parents[1]
def download(url, expected):
    with urllib.request.urlopen(url,timeout=120) as res:
        data=res.read()
    if hashlib.sha256(data).hexdigest()!=expected: raise ValueError('SHA-256 mismatch: '+url)
    return data
def assets():
    out=root/'webapp/vendor'
    (out/'wasm').mkdir(parents=True,exist_ok=True)
    (out/'pose.task').write_bytes(download('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task','59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'))
    for mode,digest in [('full','5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1'),('heavy','64437af838a65d18e5ba7a0d39b465540069bc8aae8308de3e318aad31fcbc7b')]:
        (out/(mode+'.task')).write_bytes(download(f'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_{mode}/float16/1/pose_landmarker_{mode}.task',digest))
    data=download('https://registry.npmjs.org/mediabunny/-/mediabunny-1.28.0.tgz','41aece4bddfddc5b5beb6a0c0194cbb9ac051c93dab140fe63f9e5e52e397dfc')
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        (out/'packets.mjs').write_bytes(t.extractfile('package/dist/bundles/mediabunny.min.mjs').read())
        (out/'mediabunny-LICENSE.txt').write_bytes(t.extractfile('package/LICENSE').read())
    data=download('https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.22-rc.20250304.tgz','22394f64b4ad92d1e97a586ea08002d73735a390b726af40beac9bb3b0cc6563')
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        for p in ['vision_bundle.mjs']+['wasm/vision_wasm_'+v+'internal.'+ext for v in ['', 'nosimd_'] for ext in ['js','wasm']]:
            (out/p).write_bytes(t.extractfile('package/'+p).read())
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
    patch(manifest,'    <application\n        android:label="tafi_fit"','''    <uses-permission android:name="android.permission.INTERNET"/>
    <uses-permission android:name="android.permission.CAMERA"/>
    <uses-feature android:name="android.hardware.camera.any" android:required="false"/>
    <application
        android:networkSecurityConfig="@xml/network_security_config"
        android:allowBackup="false"
        android:label="Tafi Fit 4 Beta"''')
    patch(manifest,'<queries>','<queries>\n        <intent><action android:name="android.intent.action.TTS_SERVICE"/></intent>')
    patch(manifest,'@mipmap/ic_launcher','@drawable/tafi')
    (root/'android/app/src/main/res/drawable/tafi.xml').write_bytes((root/'tool/tafi.xml').read_bytes())
    xml=root/'android/app/src/main/res/xml'
    xml.mkdir(exist_ok=True)
    (xml/'network_security_config.xml').write_text('''<network-security-config>
    <base-config cleartextTrafficPermitted="false"/>
    <domain-config cleartextTrafficPermitted="true"><domain>127.0.0.1</domain></domain-config>
</network-security-config>''')
    patch('ios/Runner/Info.plist','<dict>','''<dict>
    <key>NSCameraUsageDescription</key><string>Quay và phân tích động tác ngay trên máy.</string>
    <key>NSPhotoLibraryUsageDescription</key><string>Chọn video tập luyện để đo góc và đếm rep.</string>
    <key>NSMicrophoneUsageDescription</key><string>Trình chọn video của hệ thống có thể yêu cầu mic khi quay phim.</string>
    <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>''')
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
    patch(gradle,'defaultConfig {','defaultConfig {\n        applicationIdSuffix = ".beta4"')
    patch(gradle,'compileOptions {','compileOptions {\n        isCoreLibraryDesugaringEnabled = true')
    patch(gradle,'flutter {','dependencies { coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5") }\n\nflutter {')
    test=root/'test/widget_test.dart'
    if test.exists() and 'counter increments' in test.read_text().lower(): test.unlink()

if __name__=='__main__':
    if '--skip-assets' not in sys.argv:assets()
    if '--web-only' not in sys.argv:mobile()
    if '--web-only' not in sys.argv:
        # AGP 9 removed the legacy proguard preset. Use a private build
        # copy so no shared pub cache or other project is modified.
        import json,shutil
        from urllib.parse import urlparse,unquote
        dest=root/'.local_plugins/flutter_inappwebview_android'
        if not dest.exists():
            subprocess.run(['flutter','pub','get']+(['--offline'] if '--offline' in sys.argv else []),check=True,cwd=root)
            packages=json.loads((root/'.dart_tool/package_config.json').read_text())['packages']
            uri=next(p['rootUri'] for p in packages if p['name']=='flutter_inappwebview_android')
            src=Path(unquote(urlparse(uri).path))
            shutil.copytree(src,dest)
        gradle=dest/'android/build.gradle'
        gradle.write_text(gradle.read_text().replace('proguard-android.txt','proguard-android-optimize.txt').replace('compileSdk 34','compileSdk 36').replace('minifyEnabled true','minifyEnabled false'))
        (root/'pubspec_overrides.yaml').write_text('dependency_overrides:\n  flutter_inappwebview_android:\n    path: .local_plugins/flutter_inappwebview_android\n')
        subprocess.run(['flutter','pub','get']+(['--offline'] if '--offline' in sys.argv else []),check=True,cwd=root)
