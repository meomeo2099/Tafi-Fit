import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:share_plus/share_plus.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MaterialApp(debugShowCheckedModeBanner: false, home: Fit()));
}

class Fit extends StatefulWidget {
  const Fit({super.key});
  @override
  State<Fit> createState() => _Fit();
}

class _Fit extends State<Fit> with WidgetsBindingObserver {
  HttpServer? server;
  InAppWebViewController? controller;
  final voice = FlutterTts();
  String? base;
  File? output;
  late File sessions;
  String? failure;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    start().catchError((Object error) {
      if (mounted)
        setState(
          () => failure =
              'Không thể mở dữ liệu trên máy. Vui lòng mở lại ứng dụng.',
        );
    });
  }

  // Serve only bundled assets over loopback. A per-launch path separates app
  // resources from other processes, and no files on disk are served.
  Future<void> start() async {
    final dir = await getApplicationSupportDirectory();
    sessions = File('${dir.path}/history.json');
    final assets = (await AssetManifest.loadFromAssetBundle(
      rootBundle,
    )).listAssets().where((k) => k.startsWith('webapp/')).toSet();
    final prefix =
        '/${base64UrlEncode(List.generate(24, (_) => Random.secure().nextInt(256)))}/';
    final local = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    if (!mounted) {
      await local.close(force: true);
      return;
    }
    server = local;
    final host = '127.0.0.1:${local.port}';
    local.listen((req) async {
      final res = req.response;
      try {
        final path = req.uri.path;
        if (req.method != 'GET' ||
            req.headers.value('host') != host ||
            !path.startsWith(prefix)) {
          res.statusCode = 403;
          return;
        }
        final key = 'webapp/${path.substring(prefix.length)}';
        if (!assets.contains(key)) {
          res.statusCode = 404;
          return;
        }
        const types = {
          'html': 'text/html; charset=utf-8',
          'css': 'text/css',
          'mjs': 'text/javascript',
          'js': 'text/javascript',
          'webp': 'image/webp',
          'wasm': 'application/wasm',
        };
        res.headers.set(
          'Content-Type',
          types[key.split('.').last] ?? 'application/octet-stream',
        );
        res.headers.set(
          'Content-Security-Policy',
          "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval' blob:; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'",
        );
        final bytes = await rootBundle.load(key);
        res.add(
          bytes.buffer.asUint8List(bytes.offsetInBytes, bytes.lengthInBytes),
        );
      } catch (_) {
        res.statusCode = 500;
      } finally {
        await res.close();
      }
    });
    setState(() => base = 'http://$host$prefix');
  }

  void connect(InAppWebViewController c) {
    controller = c;
    c.addJavaScriptHandler(
      handlerName: 'history',
      callback: (args) async {
        if (args.isNotEmpty) {
          final data = args.first as String;
          if (jsonDecode(data) is! List) return false;
          final tmp = File('${sessions.path}.tmp');
          await tmp.writeAsString(data, flush: true);
          await tmp.rename(sessions.path);
          return true;
        }
        return await sessions.exists() ? await sessions.readAsString() : '[]';
      },
    );
    c.addJavaScriptHandler(
      handlerName: 'speak',
      callback: (a) async {
        await voice.stop();
        if (a.first != '') {
          await voice.setLanguage('vi-VN');
          await voice.speak(a.first.toString());
        }
      },
    );
    c.addJavaScriptHandler(
      handlerName: 'clip',
      callback: (a) async {
        switch (a.first) {
          case 'begin':
            final ext = a[1] == 'mp4' ? 'mp4' : 'webm';
            final dir = await getTemporaryDirectory();
            output = File(
              '${dir.path}/TafiFit-${DateTime.now().millisecondsSinceEpoch}.$ext',
            );
            await output!.create();
            break;
          case 'data':
            if (output == null) return false;
            await output!.writeAsBytes(
              base64Decode(a[1]),
              mode: FileMode.append,
            );
            break;
          case 'share':
            final f = output;
            if (f == null || !mounted) return false;
            final rect = Offset.zero & MediaQuery.sizeOf(context);
            await SharePlus.instance.share(
              ShareParams(files: [XFile(f.path)], sharePositionOrigin: rect),
            );
            output = null;
            break;
        }
        return true;
      },
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      voice.stop();
      controller?.evaluateJavascript(source: "window.pauseFit?.()");
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    server?.close(force: true);
    voice.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final path = base;
    return PopScope(
      canPop: !Platform.isAndroid,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop || !Platform.isAndroid) return;
        final handled = await controller?.evaluateJavascript(
          source: "window.fitBack?.() ?? false",
        );
        if (handled != true && handled != 'true') await SystemNavigator.pop();
      },
      child: Scaffold(
        backgroundColor: const Color(0xff101614),
        body: SafeArea(
          child: path == null
              ? Center(
                  child: failure == null
                      ? const CircularProgressIndicator(
                          color: Color(0xffc4fa63),
                        )
                      : Text(
                          failure!,
                          style: const TextStyle(color: Colors.white),
                        ),
                )
              : InAppWebView(
                  initialUrlRequest: URLRequest(
                    url: WebUri('${path}index.html'),
                  ),
                  initialSettings: InAppWebViewSettings(
                    useShouldOverrideUrlLoading: true,
                    mediaPlaybackRequiresUserGesture: false,
                    allowsInlineMediaPlayback: true,
                    allowFileAccess: false,
                    supportZoom: false,
                    transparentBackground: true,
                    javaScriptCanOpenWindowsAutomatically: false,
                  ),
                  onWebViewCreated: connect,
                  shouldOverrideUrlLoading: (_, a) async =>
                      a.request.url.toString().startsWith(path)
                      ? NavigationActionPolicy.ALLOW
                      : NavigationActionPolicy.CANCEL,
                  onPermissionRequest: (_, r) async {
                    final ok =
                        r.origin.origin == Uri.parse(path).origin &&
                        r.resources.every(
                          (e) => e == PermissionResourceType.CAMERA,
                        ) &&
                        (Platform.isIOS ||
                            await Permission.camera.request().isGranted);
                    return PermissionResponse(
                      resources: r.resources,
                      action: ok
                          ? PermissionResponseAction.GRANT
                          : PermissionResponseAction.DENY,
                    );
                  },
                ),
        ),
      ),
    );
  }
}
