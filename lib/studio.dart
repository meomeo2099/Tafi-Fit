part of 'main.dart';

class Studio extends StatefulWidget {
  final Data ex, settings;
  final int goal;
  final Future<bool> Function(Data) persist;
  const Studio(this.ex, this.settings, this.goal, this.persist, {super.key});
  @override
  State<Studio> createState() => _Studio();
}

class _Studio extends State<Studio> with WidgetsBindingObserver {
  static const channel = MethodChannel('tafi/frames');
  Data get e => widget.ex;
  Data get prefs => widget.settings;
  late int goal = widget.goal;
  late Tracker track = tracker();
  Tracker tracker() => Tracker(
    e,
    adaptive: prefs['adaptive'] != false,
    armCm: (prefs['arm'] as num?)?.toDouble(),
  );
  final clock = Stopwatch();
  final tts = FlutterTts();
  final token = DateTime.now().microsecondsSinceEpoch;
  CameraController? camera;
  VideoPlayerController? player;
  PoseDetector? model;
  Sample? frame;
  Size dims = const Size(1, 1);
  bool front = false,
      busy = false,
      record = false,
      detecting = false,
      review = false,
      scan = false;
  double progress = 0, fps = 0, last = -1, window = 0, sourceFps = 0;
  int processed = 0, received = 0, epoch = 0;
  String? path;
  String message = '';
  String get preset => prefs['preset'] ?? 'auto';
  int get cap => {'deep': 60, 'eco': 15}[preset] ?? 30;
  int get scanHz => preset == 'sport' ? 60 : cap;
  bool get accurate => prefs['model'] == 'accurate';
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    tts.setLanguage('vi-VN');
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      player?.pause();
      if (camera != null) reset();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    epoch++;
    camera?.dispose();
    player?.dispose();
    model?.close();
    tts.stop();
    super.dispose();
  }

  Future<void> reset() async {
    epoch++;
    final c = camera, v = player, m = model;
    camera = null;
    player = null;
    model = null;
    setState(() {
      busy = record = review = scan = false;
      path = null;
      track = tracker();
      frame = null;
      message = '';
      progress = fps = last = window = sourceFps = 0;
      processed = received = 0;
    });
    await c?.dispose();
    await v?.dispose();
    await m?.close();
    await tts.stop();
  }

  Future<void> fail(Object error, int id) async {
    if (!mounted || epoch != id) return;
    await reset();
    if (mounted)
      setState(
        () => message =
            'Không thể phân tích. Kiểm tra quyền camera hoặc chọn video khác.\n$error',
      );
  }

  Future<void> detect(InputImage input, double t, int id) async {
    final engine = model ??= PoseDetector(
      options: PoseDetectorOptions(
        model: accurate ? PoseDetectionModel.accurate : PoseDetectionModel.base,
      ),
    );
    final poses = await engine.processImage(input);
    if (!mounted || epoch != id) return;
    final p = <int, Joint>{};
    if (poses.isNotEmpty)
      for (final l in poses.first.landmarks.values) {
        if (l.type.index >= 11 &&
            l.x >= 0 &&
            l.x <= dims.width &&
            l.y >= 0 &&
            l.y <= dims.height)
          p[l.type.index] = (x: l.x, y: l.y, z: l.z, confidence: l.likelihood);
      }
    final prev = track.reps.length;
    frame = track.add(t, p);
    if (camera != null && prefs['voice'] == true && track.reps.length > prev)
      tts.speak('${track.reps.length}');
    processed++;
    final now = clock.elapsedMilliseconds / 1000;
    if (now - window >= 1) {
      fps = processed / (now - window);
      sourceFps = received / (now - window);
      window = now;
      received = processed = 0;
    }
    if (!scan || track.history.length % 3 == 0) setState(() {});
  }

  Future<void> onFrame(CameraImage image, int id) async {
    if (!mounted || epoch != id || camera == null || busy || review) return;
    received++;
    final t = clock.elapsedMicroseconds / 1e6;
    if (detecting || t - last < 1 / cap - .002) return;
    if (t >= 300) {
      await finish();
      return;
    }
    last = t;
    detecting = true;
    try {
      final ios = Platform.isIOS, w = image.width, h = image.height;
      final rotation = ios ? 0 : camera!.description.sensorOrientation;
      dims = rotation % 180 == 0
          ? Size(w.toDouble(), h.toDouble())
          : Size(h.toDouble(), w.toDouble());
      final plane = image.planes.first;
      Uint8List bytes = plane.bytes;
      if (!ios && image.planes.length == 3) {
        final out = Uint8List(w * h * 3 ~/ 2);
        for (int y = 0; y < h; y++)
          out.setRange(y * w, (y + 1) * w, bytes, y * plane.bytesPerRow);
        int k = w * h;
        for (int y = 0; y < h ~/ 2; y++)
          for (int x = 0; x < w ~/ 2; x++)
            for (int j = 2; j >= 1; j--) {
              final q = image.planes[j];
              out[k++] =
                  q.bytes[y * q.bytesPerRow + x * (q.bytesPerPixel ?? 1)];
            }
        bytes = out;
      }
      final input = InputImage.fromBytes(
        bytes: bytes,
        metadata: InputImageMetadata(
          size: Size(w.toDouble(), h.toDouble()),
          rotation: InputImageRotationValue.fromRawValue(rotation)!,
          format: ios ? InputImageFormat.bgra8888 : InputImageFormat.nv21,
          bytesPerRow: plane.bytesPerRow,
        ),
      );
      await detect(input, t, id);
    } catch (err) {
      await fail(err, id);
    } finally {
      detecting = false;
    }
  }

  Future<void> live(bool recording) async {
    final id = ++epoch;
    setState(() {
      busy = true;
      message = '';
      track = tracker();
    });
    try {
      final cameras = await availableCameras();
      if (!mounted || epoch != id) return;
      final desc = cameras.firstWhere(
        (c) =>
            c.lensDirection ==
            (front ? CameraLensDirection.front : CameraLensDirection.back),
        orElse: () => cameras.first,
      );
      front = desc.lensDirection == CameraLensDirection.front;
      CameraController make(int? fps) => CameraController(
        desc,
        preset == 'eco' ? ResolutionPreset.medium : ResolutionPreset.high,
        enableAudio: false,
        fps: fps,
        imageFormatGroup: Platform.isIOS
            ? ImageFormatGroup.bgra8888
            : ImageFormatGroup.nv21,
      );
      final high = preset == 'deep' || preset == 'sport';
      var c = camera = make(high ? 60 : null);
      try {
        await c.initialize();
      } on CameraException {
        if (!high || !mounted || epoch != id) rethrow;
        await c.dispose();
        if (!mounted || epoch != id) return;
        c = camera = make(null);
        await c.initialize();
      }
      if (!mounted || epoch != id) return;
      clock
        ..reset()
        ..start();
      last = -1;
      if (recording) {
        await c.startVideoRecording(onAvailable: (i) => onFrame(i, id));
      } else {
        await c.startImageStream((i) => onFrame(i, id));
      }
      if (mounted && epoch == id)
        setState(() {
          busy = false;
          record = recording;
        });
    } catch (err) {
      await fail(err, id);
    }
  }

  Future<void> finish() async {
    final id = epoch;
    if (busy || camera == null) return;
    setState(() => busy = true);
    try {
      final c = camera!;
      if (record) {
        path = (await c.stopVideoRecording()).path;
      } else {
        await c.stopImageStream();
      }
      if (!mounted || epoch != id) return;
      while (detecting && mounted && epoch == id) {
        await Future.delayed(const Duration(milliseconds: 12));
      }
      if (!mounted || epoch != id) return;
      if (path != null) {
        final file = path!;
        await reset();
        if (mounted) await analyze(file);
        return;
      }
      await c.dispose();
      if (!mounted || epoch != id) return;
      setState(() {
        camera = null;
        busy = false;
        review = true;
      });
    } catch (err) {
      await fail(err, id);
    }
  }

  Future<void> pick() async {
    setState(() => busy = true);
    try {
      final f = await ImagePicker().pickVideo(source: ImageSource.gallery);
      if (!mounted) return;
      if (f == null) {
        setState(() => busy = false);
        return;
      }
      await analyze(f.path);
    } catch (err) {
      if (mounted) await fail(err, epoch);
    }
  }

  Future<void> analyze(String file) async {
    final id = ++epoch;
    setState(() {
      busy = scan = true;
      path = file;
      message = '';
      track = tracker();
    });
    String? tmp;
    try {
      final v = player = VideoPlayerController.file(File(file));
      await v.initialize();
      if (!mounted || epoch != id) return;
      final ms = v.value.duration.inMilliseconds;
      if (ms < 1000 || ms > 301000)
        throw const FormatException('Chọn video 1 giây đến 5 phút.');
      clock
        ..reset()
        ..start();
      for (int i = 0; i * 1000 < ms * scanHz; i++) {
        if (!mounted || epoch != id) return;
        final time = (i * 1000 / scanHz).round();
        final jpeg = await channel.invokeMethod<String>('frame', {
          'path': file,
          'ms': time,
          'token': token,
        });
        if (jpeg != null) tmp = jpeg;
        if (!mounted || epoch != id) return;
        progress = time / ms;
        if (jpeg == null) {
          frame = track.add(time / 1000, {});
          continue;
        }
        if (i == 0 || dims.width <= 1) {
          final data = await File(jpeg).readAsBytes();
          final decoded = await decodeImageFromList(data);
          dims = Size(decoded.width.toDouble(), decoded.height.toDouble());
          decoded.dispose();
        }
        if (!mounted || epoch != id) return;
        await detect(InputImage.fromFilePath(jpeg), time / 1000, id);
      }
      if (!mounted || epoch != id) return;
      if (dims.width <= 1)
        throw const FormatException('Không giải mã được video');
      fps =
          track.history.length * 1000 / math.max(1, clock.elapsedMilliseconds);
      setState(() {
        busy = scan = false;
        review = true;
        frame = track.history.first;
      });
      v.addListener(() => sync(v));
    } catch (err) {
      await fail(err, id);
    } finally {
      await channel.invokeMethod('close');
      if (tmp != null) {
        try {
          await File(tmp).delete();
        } on FileSystemException {}
      }
    }
  }

  void sync(VideoPlayerController v) {
    if (!mounted || player != v || !review) return;
    final i = (v.value.position.inMilliseconds * scanHz / 1000).floor().clamp(
      0,
      track.history.length - 1,
    );
    setState(() => frame = track.history[i]);
  }

  Future<void> seek(double t) async {
    final v = player;
    if (v == null) return;
    await v.pause();
    await v.seekTo(
      Duration(
        milliseconds: (t * 1000).round().clamp(
          0,
          v.value.duration.inMilliseconds,
        ),
      ),
    );
    if (mounted) sync(v);
  }

  void edit(String k, dynamic v) {
    setState(() => prefs[k] = v);
    widget.persist(prefs);
  }

  Widget setup() => ListView(
    children: [
      panel([
        Row(
          spacing: 10,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(e['muscle'], style: const TextStyle(color: lime)),
                  heading(e['vi']),
                  Text(e['gear']),
                ],
              ),
            ),
            art(e, 122),
          ],
        ),
        const Text(
          'Minh họa nhóm cơ • tư thế có thể khác biến thể',
          style: TextStyle(fontSize: 12, color: muted),
        ),
        Text(e['tip']),
        Text(
          '${e["view"]} · ${e["phases"].join(" → ")}',
          style: const TextStyle(color: lime),
        ),
      ]),
      if (message.isNotEmpty)
        Text(message, style: const TextStyle(color: Colors.orange)),
      Row(
        spacing: 8,
        children: [
          Expanded(
            child: FilledButton.icon(
              onPressed: () => live(false),
              icon: const Icon(Icons.videocam),
              label: const Text('Trực tiếp'),
            ),
          ),
          Expanded(
            child: OutlinedButton.icon(
              onPressed: pick,
              icon: const Icon(Icons.video_library),
              label: const Text('Mở video'),
            ),
          ),
        ],
      ),
      Row(
        children: [
          Expanded(
            child: TextButton.icon(
              onPressed: () => live(true),
              icon: const Icon(
                Icons.fiber_manual_record,
                color: Colors.redAccent,
              ),
              label: const Text('Quay và xem lại'),
            ),
          ),
          IconButton(
            onPressed: () => setState(() => front = !front),
            icon: const Icon(Icons.flip_camera_android),
          ),
          Text(front ? 'Trước' : 'Sau'),
        ],
      ),
      ListTile(
        title: Text('Mục tiêu • $goal rep'),
        trailing: const Icon(Icons.edit),
        onTap: () async {
          final n = int.tryParse(
            await ask(
                  context,
                  'Mục tiêu rep',
                  initial: '$goal',
                  number: true,
                ) ??
                '',
          );
          if (mounted && n != null && n > 0) setState(() => goal = n);
        },
      ),
      choice('Tốc độ', presets, preset, (v) => edit('preset', v)),
      const SizedBox(height: 8),
      choice(
        'ML Kit',
        {'base': 'Nhanh', 'accurate': 'Chính xác'},
        accurate ? 'accurate' : 'base',
        (v) => edit('model', v),
      ),
      Text(
        'AI tối đa $cap FPS • video $scanHz mẫu/s • tùy thiết bị',
        style: const TextStyle(color: muted),
      ),
      SwitchListTile(
        title: const Text('Đọc số rep'),
        value: prefs['voice'] == true,
        onChanged: (v) => edit('voice', v),
      ),
      SwitchListTile(
        title: const Text('Hiệu chỉnh sau 3 rep'),
        value: prefs['adaptive'] != false,
        onChanged: (v) => edit('adaptive', v),
      ),
      ListTile(
        title: Text("Cẳng tay • ${prefs['arm'] ?? 'Chưa nhập'} cm"),
        subtitle: const Text(
          'Đo từ khuỷu đến cổ tay. Tốc độ tay chỉ ước tính khi cẳng tay song song mặt phẳng ảnh.',
        ),
        onTap: () async {
          final s = await ask(context, 'Chiều dài cẳng tay (cm)', number: true);
          if (s == null || !mounted) return;
          final n = double.tryParse(s.replaceAll(',', '.'));
          if (s.isEmpty || n != null && n >= 10 && n <= 60) {
            edit('arm', n);
          } else {
            toast('Nhập 10 – 60 cm hoặc để trống');
          }
        },
      ),
    ],
  );
  Widget preview() {
    final c = camera, v = player, f = frame;
    final mirror = c != null && front && Platform.isAndroid;
    final ratio = c != null && c.value.isInitialized
        ? 1 / c.value.aspectRatio
        : v?.value.aspectRatio ?? 1;
    return Center(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * .51,
        ),
        child: AspectRatio(
          aspectRatio: ratio,
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (c != null && c.value.isInitialized)
                CameraPreview(c)
              else if (v != null && v.value.isInitialized)
                VideoPlayer(v),
              if (f != null && !scan)
                CustomPaint(painter: Skeleton(f, dims, mirror)),
              Positioned(
                top: 8,
                right: 8,
                child: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: Colors.black87,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Text(
                    '${f?.count ?? 0} / $goal',
                    style: const TextStyle(
                      color: lime,
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget metrics() {
    final f = frame;
    final ids = f?.ids;
    final s = ids == null
        ? 0
        : ids.first.isOdd
        ? 0
        : 1;
    String deg(double? v) => v == null ? '—' : '${v.round()}°';
    final t = f?.t ?? 0;
    final values = <String, String>{
      e['label']: deg(f?.value),
      if (f != null && f.value != null)
        '3D ≈': deg(angle(f.points, f.ids, depth: true)),
      if (f != null) 'Khuỷu': deg(angle(f.points, indices([11, 13, 15], s))),
      if (f != null) 'Hông': deg(angle(f.points, indices([11, 23, 25], s))),
      if (f?.speed != null) 'Tay ≈': '${f!.speed!.toStringAsFixed(2)} m/s',
      'Thời gian': '${t.toStringAsFixed(1)} s',
    };
    return panel([
      Text(
        f?.phase ?? 'Đưa người vào khung hình',
        style: const TextStyle(color: lime, fontWeight: FontWeight.bold),
      ),
      Wrap(
        spacing: 18,
        runSpacing: 6,
        children: [
          for (final kv in values.entries)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  kv.key,
                  style: const TextStyle(color: muted, fontSize: 12),
                ),
                heading(kv.value),
              ],
            ),
        ],
      ),
      if (track.history.isNotEmpty)
        CustomPaint(
          size: const Size(double.infinity, 54),
          painter: Trace(track.history, t, review),
        ),
      Text(
        "${camera == null ? 'Lấy mẫu $scanHz/s' : 'Camera nhận ${sourceFps.toStringAsFixed(1)} FPS'} • AI ${fps.toStringAsFixed(1)} FPS",
      ),
    ]);
  }

  Widget replay(VideoPlayerController v) => Column(
    children: [
      VideoProgressIndicator(
        v,
        allowScrubbing: true,
        colors: const VideoProgressColors(playedColor: lime),
      ),
      Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          IconButton(
            onPressed: () =>
                seek(v.value.position.inMilliseconds / 1000 - 1 / scanHz),
            icon: const Icon(Icons.skip_previous),
          ),
          IconButton(
            onPressed: () => v.value.isPlaying ? v.pause() : v.play(),
            icon: Icon(v.value.isPlaying ? Icons.pause : Icons.play_arrow),
          ),
          IconButton(
            onPressed: () =>
                seek(v.value.position.inMilliseconds / 1000 + 1 / scanHz),
            icon: const Icon(Icons.skip_next),
          ),
          DropdownButton<double>(
            value: v.value.playbackSpeed,
            items: [
              for (final x in [.25, .5, .75, 1.0])
                DropdownMenuItem(value: x, child: Text('$x×')),
            ],
            onChanged: (x) => v.setPlaybackSpeed(x!),
          ),
          IconButton(
            tooltip: 'Chia sẻ video gốc',
            onPressed: () =>
                SharePlus.instance.share(ShareParams(files: [XFile(path!)])),
            icon: const Icon(Icons.share_outlined),
          ),
        ],
      ),
    ],
  );
  Future<void> addMissed() async {
    if (track.history.isEmpty) return;
    final v = player;
    if (v != null) await v.pause();
    if (!mounted) return;
    final at = v == null ? track.history.last.t : (frame?.t ?? 0.0);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Thêm 1 rep bị bỏ sót?'),
        content: Text(
          'Ghi thêm tại ${at.toStringAsFixed(2)} s. Rep này chỉ cộng vào tổng số, không dùng để tính góc hoặc thời gian.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Hủy'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: const Text('Thêm rep'),
          ),
        ],
      ),
    );
    if (mounted && ok == true) setState(() => track.addManual(at));
  }

  Widget report() {
    final reps = track.reps;
    final valid = reps.where((r) => r.accepted).toList();
    final measured = valid.where((r) => !r.manual).toList();
    final coverage = track.history.isEmpty
        ? 0
        : (track.history.where((f) => f.value != null).length *
                  100 /
                  track.history.length)
              .round();
    final mean =
        measured.fold(0.0, (a, b) => a + b.range) /
        math.max(1, measured.length);
    final duration = valid.fold(0.0, (a, b) => a + b.end - b.start);
    final speeds = track.history.map((f) => f.speed).whereType<double>();
    final grouped = <String, List<int>>{};
    for (final (i, r) in reps.indexed)
      if (r.accepted)
        for (final issue in r.notes) (grouped[issue] ??= []).add(i + 1);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        panel([
          heading('Tổng kết • ${valid.length}/$goal rep'),
          Text('$coverage% khung hình đủ khớp'),
          if (track.unfinished)
            const Text(
              'Đã qua điểm đảo chiều nhưng chưa thấy rõ phần trở về. Kiểm tra rep cuối.',
              style: TextStyle(color: Colors.orange),
            ),
          if (track.history.isNotEmpty)
            OutlinedButton.icon(
              onPressed: addMissed,
              icon: const Icon(Icons.add),
              label: Text(
                player == null
                    ? 'Thêm rep bị thiếu'
                    : 'Thêm rep tại vị trí đang xem',
              ),
            ),
          if (valid.length != measured.length)
            Text('${valid.length - measured.length} rep thêm thủ công'),
          if (valid.isEmpty)
            Text('Chưa có chu kỳ đủ ngưỡng. ${e["tip"]}')
          else if (measured.isNotEmpty) ...[
            Text(
              'Biên độ TB ${mean.round()}° • Vận động ${duration.toStringAsFixed(1)} s',
            ),
            if (speeds.isNotEmpty)
              Text(
                'Tốc độ tay cao nhất ≈ ${speeds.reduce(math.max).toStringAsFixed(2)} m/s',
              ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  for (final (i, r) in reps.indexed)
                    InkWell(
                      onTap: () => seek(r.start),
                      child: SizedBox(
                        width: 38,
                        child: Column(
                          children: [
                            Text(
                              r.manual ? '+1' : '${r.range.round()}°',
                              style: const TextStyle(fontSize: 11),
                            ),
                            Container(
                              width: 24,
                              height: r.manual
                                  ? 12
                                  : math.max(3.0, r.range * .6),
                              decoration: BoxDecoration(
                                color: !r.accepted
                                    ? Colors.grey
                                    : r.manual
                                    ? Colors.lightBlue
                                    : r.notes.isEmpty
                                    ? lime
                                    : Colors.orange,
                                borderRadius: BorderRadius.circular(5),
                              ),
                            ),
                            Text('${i + 1}'),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            for (final g in grouped.entries)
              Text(
                '${g.key} • rep ${g.value.join(", ")}',
                style: const TextStyle(color: Colors.orange),
              ),
            const Text(
              'Cột cam là điểm cần xem lại. Thời gian vận động ước tính theo chu kỳ, không đo lực cơ.',
              style: TextStyle(color: muted, fontSize: 12),
            ),
          ],
        ]),
        for (final (i, r) in reps.indexed) repTile(i, r),
        if (reps.isNotEmpty)
          FilledButton(
            onPressed: () {
              Navigator.pop(context, <String, dynamic>{
                'name': e['name'],
                'ts': DateTime.now().millisecondsSinceEpoch,
                'goal': goal,
                'coverage': coverage,
                'reps': [for (final r in valid) r.json()],
                'reviewed': [
                  for (final r in reps)
                    if (!r.accepted) r.json(),
                ],
              });
            },
            child: const Text('Lưu phân tích'),
          ),
        const SizedBox(height: 12),
      ],
    );
  }

  Widget repTile(int i, Rep r) {
    if (r.manual)
      return ListTile(
        key: ObjectKey(r),
        title: Text('Rep ${i + 1} • Thêm thủ công'),
        subtitle: Text('${r.end.toStringAsFixed(2)} s'),
        onTap: () => seek(r.end),
        trailing: IconButton(
          tooltip: 'Bỏ rep thêm tay',
          onPressed: () => setState(() => track.removeManual(r)),
          icon: const Icon(Icons.remove_circle_outline),
        ),
      );
    final key = 'ref_${e['name']}_${r.side}';
    final ref = prefs[key];
    final others = track.reps
        .where((x) => x != r && x.accepted && x.side == r.side)
        .take(5)
        .toList();
    final sim = ref != null
        ? similarity(ref, r.curve)
        : others.isEmpty
        ? null
        : others
                  .map((o) => similarity(o.curve, r.curve))
                  .reduce((a, b) => a + b) /
              others.length;
    return ExpansionTile(
      key: ObjectKey(r),
      title: Text(
        'Rep ${i + 1} • ${r.range.round()}° • ${(r.end - r.start).toStringAsFixed(1)} s',
      ),
      subtitle: Text(
        [
          r.side == 0 ? 'Bên trái' : 'Bên phải',
          if (r.label != '') r.label,
          ...r.notes,
        ].join(' • '),
      ),
      children: [
        Text(
          '${e["phases"][0]} ${(r.turn - r.start).toStringAsFixed(2)} s • ${e["phases"][1]} ${(r.end - r.turn).toStringAsFixed(2)} s',
        ),
        Text('Gần đỉnh ${r.hold.toStringAsFixed(2)} s'),
        if (sim != null)
          Text(
            'Giống ${ref != null ? "mẫu cá nhân" : "các rep cùng bên"} ${sim.round()}%',
          ),
        choice(
          'Đánh dấu',
          {
            '': 'Tự động',
            'Đạt': 'Đạt',
            'Cần sửa': 'Cần sửa',
            'Chưa đủ rep': 'Chưa đủ rep',
            'Đếm nhầm': 'Đếm nhầm',
          },
          r.label,
          (v) => setState(() => r.label = v),
        ),
        Wrap(
          children: [
            if (player != null)
              TextButton(
                onPressed: () => seek(r.start),
                child: const Text('Tua đến rep'),
              ),
            if (r.accepted)
              TextButton(
                onPressed: () => edit(key, r.curve),
                child: const Text('Dùng làm mẫu'),
              ),
            if (ref != null)
              TextButton(
                onPressed: () => edit(key, null),
                child: const Text('Bỏ mẫu'),
              ),
          ],
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(e['name']),
      actions: [
        if (review)
          IconButton(onPressed: reset, icon: const Icon(Icons.refresh)),
      ],
    ),
    body: SafeArea(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14),
        child: busy
            ? Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    LinearProgressIndicator(value: scan ? progress : null),
                    Text(
                      scan
                          ? 'Phân tích ${(100 * progress).floor()}% • AI ${fps.toStringAsFixed(1)} FPS'
                          : 'Đang chuẩn bị…',
                    ),
                    if (scan)
                      TextButton(onPressed: reset, child: const Text('Hủy')),
                  ],
                ),
              )
            : camera == null && !review
            ? setup()
            : ListView(
                children: [
                  if (camera != null || player != null) preview(),
                  if (player != null) replay(player!),
                  if (camera != null)
                    FilledButton.icon(
                      onPressed: finish,
                      icon: const Icon(Icons.stop),
                      label: Text(record ? 'Dừng quay' : 'Kết thúc hiệp'),
                    ),
                  if (camera != null || player != null) metrics(),
                  if (review) report(),
                ],
              ),
      ),
    ),
  );
}

class Skeleton extends CustomPainter {
  final Sample f;
  final Size dims;
  final bool mirror;
  Skeleton(this.f, this.dims, this.mirror);
  @override
  void paint(Canvas canvas, Size size) {
    Offset point(int i) {
      final p = f.points[i]!;
      return Offset(
        (mirror ? 1 - p.x / dims.width : p.x / dims.width) * size.width,
        p.y / dims.height * size.height,
      );
    }

    final brush = Paint()
      ..color = const Color(0xff50ddc2)
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2;
    for (final (i, j) in bones)
      if (f.points.containsKey(i) && f.points.containsKey(j)) {
        brush.color = f.ids.contains(i) && f.ids.contains(j)
            ? lime
            : const Color(0xff50ddc2);
        canvas.drawLine(point(i), point(j), brush);
      }
    for (final k in f.points.keys)
      canvas.drawCircle(
        point(k),
        f.ids.contains(k) ? 4 : 2,
        brush..color = Colors.white,
      );
    if (f.value == null) return;
    final b = point(f.ids[1]), u = point(f.ids[0]) - b, v = point(f.ids[2]) - b;
    final arc =
        (v.direction - u.direction + 3 * math.pi) % (2 * math.pi) - math.pi;
    final rect = Rect.fromCircle(
      center: b,
      radius: math.min(35, math.min(u.distance, v.distance) * .55),
    );
    canvas.drawArc(
      rect,
      u.direction,
      arc,
      true,
      brush..color = const Color(0x55bcff64),
    );
    canvas.drawArc(
      rect,
      u.direction,
      arc,
      false,
      brush
        ..style = PaintingStyle.stroke
        ..color = lime,
    );
    final text = TextPainter(
      text: TextSpan(
        text: ' ${f.value!.round()}° ',
        style: const TextStyle(
          color: Colors.white,
          fontSize: 16,
          fontWeight: FontWeight.bold,
          backgroundColor: Colors.black87,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    text.paint(
      canvas,
      Offset(
        (b.dx + 12).clamp(0, math.max(0, size.width - text.width)).toDouble(),
        math.max(0, b.dy - 30),
      ),
    );
  }

  @override
  bool shouldRepaint(Skeleton old) => old.f != f || old.mirror != mirror;
}

class Trace extends CustomPainter {
  final List<Sample> frames;
  final double t;
  final bool review;
  Trace(this.frames, this.t, this.review);
  @override
  void paint(Canvas canvas, Size size) {
    if (frames.isEmpty) return;
    final start = review ? 0.0 : math.max(0.0, t - 6);
    final scale = size.width / math.max(.1, frames.last.t - start);
    final brush = Paint()
      ..color = lime
      ..strokeWidth = 2
      ..style = PaintingStyle.stroke;
    final path = Path();
    bool move = true;
    for (
      int i = review ? 0 : math.max(0, frames.length - 370);
      i < frames.length;
      i += review ? math.max(1, frames.length ~/ 650) : 1
    ) {
      final f = frames[i];
      if (f.t < start) continue;
      if (f.value == null) {
        move = true;
        continue;
      }
      final x = (f.t - start) * scale, y = size.height * (1 - f.value! / 180);
      if (move) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
      move = false;
    }
    canvas.drawPath(path, brush);
    final x = (t - start) * scale;
    canvas.drawLine(
      Offset(x, 0),
      Offset(x, size.height),
      brush..color = Colors.white,
    );
  }

  @override
  bool shouldRepaint(Trace old) => true;
}
