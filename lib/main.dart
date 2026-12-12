import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:camera/camera.dart';
import 'package:google_mlkit_pose_detection/google_mlkit_pose_detection.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:video_player/video_player.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:share_plus/share_plus.dart';
import 'motion.dart';
import 'store.dart';
import 'reminders.dart';
part 'studio.dart';
part 'coach.dart';

const lime = Color(0xffbff765),
    tile = Color(0xff192522),
    muted = Color(0xffafc3bb);
const presets = {
  'auto': 'Tự động',
  'eco': 'Tiết kiệm',
  'balanced': 'Cân bằng',
  'sport': 'Hiệu năng cao',
  'deep': 'Chuyên sâu',
};
late List<Data> moves;
final store = FitStore();
final messenger = GlobalKey<ScaffoldMessengerState>();
void toast(String message) => messenger.currentState
  ?..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(message)));
String day(DateTime d) => d.toIso8601String().split('T').first;
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      scaffoldMessengerKey: messenger,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: lime,
          brightness: Brightness.dark,
          primary: lime,
          surface: const Color(0xff0e1513),
        ),
        inputDecorationTheme: const InputDecorationTheme(
          filled: true,
          fillColor: tile,
          border: OutlineInputBorder(
            borderSide: BorderSide.none,
            borderRadius: BorderRadius.all(Radius.circular(14)),
          ),
        ),
        navigationBarTheme: const NavigationBarThemeData(
          backgroundColor: tile,
          indicatorColor: Color(0xff416325),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(minimumSize: const Size(44, 50)),
        ),
      ),
      home: const Startup(),
    ),
  );
}

// Render immediately, even when storage or a platform channel is slow.
class Startup extends StatefulWidget {
  const Startup({super.key});
  @override
  State<Startup> createState() => _Startup();
}

class _Startup extends State<Startup> {
  static const platform = MethodChannel('tafi/startup');
  Future<Directory> directory() async {
    if (!Platform.isAndroid) return getApplicationSupportDirectory();
    final path = await platform.invokeMethod<String>('supportDirectory');
    if (path == null || path.isEmpty)
      throw StateError('Không tìm thấy thư mục ứng dụng');
    return Directory(path);
  }

  String stage = 'Khởi động';
  String? error;
  Data? ready;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) load();
    });
  }

  Future<void> load() async {
    try {
      // Orientation is a preference. A missing reply must not block startup.
      unawaited(
        SystemChrome.setPreferredOrientations([
          DeviceOrientation.portraitUp,
        ]).timeout(const Duration(seconds: 3)).catchError((Object e) {
          debugPrint('Orientation: $e');
        }),
      );
      setState(() => stage = 'Đọc thư viện bài tập');
      moves =
          (jsonDecode(
                    await rootBundle
                        .loadString('assets/moves.json')
                        .timeout(const Duration(seconds: 8)),
                  )
                  as List)
              .cast<Data>();
      if (!mounted) return;
      setState(() => stage = 'Mở thư mục dữ liệu');
      final dir = await directory().timeout(const Duration(seconds: 8));
      if (!mounted) return;
      setState(() => stage = 'Mở cơ sở dữ liệu');
      await store.open(dir).timeout(const Duration(seconds: 12));
      if (!mounted) return;
      setState(() => stage = 'Đọc hồ sơ');
      final state =
          jsonDecode(await store.read().timeout(const Duration(seconds: 12)))
              as Data;
      if (!mounted) return;
      setState(() => ready = state);
      if (Platform.isAndroid) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted)
            unawaited(
              platform.invokeMethod<void>('homeReady').catchError((Object e) {
                debugPrint('Startup diagnostic: $e');
              }),
            );
        });
      }
    } catch (e, st) {
      debugPrint('Tafi Fit / $stage: $e\n$st');
      if (mounted)
        setState(
          () => error = e is TimeoutException
              ? 'Quá thời gian chờ'
              : e.toString(),
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (ready != null) return Home(ready!);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.fitness_center, color: lime, size: 48),
                const SizedBox(height: 16),
                heading('Tafi Fit 4.1.2'),
                const SizedBox(height: 24),
                if (error == null) const LinearProgressIndicator(color: lime),
                const SizedBox(height: 16),
                Text(stage),
                if (error != null) ...[
                  const SizedBox(height: 12),
                  SelectableText(error!, textAlign: TextAlign.center),
                  const SizedBox(height: 16),
                  const Text(
                    'Chụp lại thông báo này, sau đó đóng hẳn ứng dụng và mở lại.',
                    textAlign: TextAlign.center,
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

Widget panel(List<Widget> items) => Container(
  width: double.infinity,
  margin: const EdgeInsets.symmetric(vertical: 6),
  padding: const EdgeInsets.all(14),
  decoration: BoxDecoration(
    color: tile,
    borderRadius: BorderRadius.circular(20),
  ),
  child: Material(
    type: MaterialType.transparency,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 10,
      children: items,
    ),
  ),
);
Text heading(String s) =>
    Text(s, style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800));
Widget art(Data e, [double size = 64]) {
  int f = e['family'];
  return ClipRRect(
    borderRadius: BorderRadius.circular(12),
    child: SizedBox.square(
      dimension: size,
      child: OverflowBox(
        maxWidth: size * 3,
        maxHeight: size * 2,
        alignment: Alignment((f % 3 - 1).toDouble(), f % 6 >= 3 ? 1 : -1),
        child: Image.asset(
          'webapp/art/${1 + f ~/ 6}.webp',
          width: size * 3,
          height: size * 2,
          fit: BoxFit.fill,
        ),
      ),
    ),
  );
}

Widget choice(
  String label,
  Map options,
  dynamic value,
  void Function(dynamic) change,
) => DropdownButtonFormField<dynamic>(
  key: ValueKey('$label$value'),
  initialValue: value,
  isExpanded: true,
  decoration: InputDecoration(labelText: label),
  items: [
    for (final k in options.keys)
      DropdownMenuItem(
        value: k,
        child: Text(options[k], overflow: TextOverflow.ellipsis),
      ),
  ],
  onChanged: change,
);
Future<String?> ask(
  BuildContext ctx,
  String label, {
  String initial = '',
  bool number = false,
}) async {
  var value = initial;
  return showDialog<String>(
    context: ctx,
    builder: (c) => AlertDialog(
      title: Text(label),
      content: TextFormField(
        initialValue: value,
        autofocus: true,
        keyboardType: number
            ? const TextInputType.numberWithOptions(decimal: true)
            : TextInputType.text,
        onChanged: (s) => value = s,
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c), child: const Text('Hủy')),
        FilledButton(
          onPressed: () => Navigator.pop(c, value.trim()),
          child: const Text('Xác nhận'),
        ),
      ],
    ),
  );
}

class Home extends StatefulWidget {
  final Data state;
  const Home(this.state, {super.key});
  @override
  State<Home> createState() => _Home();
}

class _Home extends State<Home> {
  void updateUI(VoidCallback fn) => setState(fn);
  Data get db => widget.state;
  Data get people => db['people'];
  Data get person => people[db['active']];
  Data get config => person['config'];
  Data get motion => config['motion'] ??= <String, dynamic>{};
  List get sessions => person['sessions'];
  int tab = 0;
  String query = '', group = 'Tất cả', gear = 'Tất cả';
  DateTime date = DateTime.now();
  bool saving = false;
  Timer? rest;
  int seconds = 0;
  @override
  void dispose() {
    rest?.cancel();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      catchUp();
    });
  }

  Future<bool> save(void Function() action, {bool remind = false}) async {
    if (saving) {
      toast('Đang lưu, vui lòng thử lại.');
      return false;
    }
    saving = true;
    final old = jsonEncode(db);
    try {
      action();
      if (!await store.write(jsonEncode(db)))
        throw StateError('Dữ liệu vừa thay đổi');
      db['rev']++;
      if (mounted) setState(() {});
      if (remind) unawaited(syncAlarms());
      return true;
    } catch (e) {
      db
        ..clear()
        ..addAll(jsonDecode(old));
      if (mounted) setState(() {});
      toast('Chưa lưu được. $e');
      return false;
    } finally {
      saving = false;
    }
  }

  Future<void> open(Data e, {Data? item}) async {
    final result = await Navigator.push<Data>(
      context,
      MaterialPageRoute(
        builder: (_) => Studio(
          e,
          Map.of(motion),
          item?['reps'] ?? 10,
          (settings) => save(() => config['motion'] = Map.of(settings)),
        ),
      ),
    );
    if (result == null) return;
    final n = (result['reps'] as List).length;
    if (await save(() => sessions.insert(0, result))) {
      toast('Đã lưu $n rep • ${person['name']}');
      if (item != null && n > 0 && mounted) await logSet(item, n);
    }
  }

  Future<void> profile() async {
    final name = await ask(context, 'Thêm người tập');
    if (name == null || name.isEmpty) return;
    await save(() {
      final key = DateTime.now().microsecondsSinceEpoch.toString();
      people[key] = <String, dynamic>{
        'name': name,
        'sessions': [],
        'measurements': <String, dynamic>{},
        'workouts': <String, dynamic>{},
        'config': <String, dynamic>{},
      };
      db['active'] = key;
      seconds = 0;
    });
  }

  Widget catalog() {
    final list = moves
        .where(
          (e) =>
              (group == 'Tất cả' || e['group'] == group) &&
              (gear == 'Tất cả' || e['gear'] == gear) &&
              '${e['vi']} ${e['name']} ${e['muscle']}'.toLowerCase().contains(
                query,
              ),
        )
        .toList();
    Map filters(String key) => {
      'Tất cả': 'Tất cả',
      for (final e in moves) e[key]: e[key],
    };
    return Column(
      children: [
        TextField(
          onChanged: (s) => setState(() => query = s.trim().toLowerCase()),
          decoration: const InputDecoration(
            prefixIcon: Icon(Icons.search),
            hintText: 'Tìm bài tập, nhóm cơ…',
          ),
        ),
        const SizedBox(height: 10),
        Row(
          spacing: 8,
          children: [
            Expanded(
              child: choice(
                'Nhóm cơ',
                filters('group'),
                group,
                (v) => setState(() => group = v),
              ),
            ),
            Expanded(
              child: choice(
                'Dụng cụ',
                filters('gear'),
                gear,
                (v) => setState(() => gear = v),
              ),
            ),
          ],
        ),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 12),
          child: Row(
            children: [
              heading('Thư viện'),
              const Spacer(),
              Text('${list.length} bài', style: const TextStyle(color: lime)),
            ],
          ),
        ),
        Expanded(
          child: ListView.builder(
            itemCount: list.length,
            itemBuilder: (_, i) {
              final e = list[i];
              return Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Material(
                  color: tile,
                  borderRadius: BorderRadius.circular(18),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    onTap: () => open(e),
                    child: Padding(
                      padding: const EdgeInsets.all(10),
                      child: Row(
                        spacing: 12,
                        children: [
                          art(e, 78),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  e['group'].toString().toUpperCase(),
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: lime,
                                    letterSpacing: 1.2,
                                  ),
                                ),
                                Text(
                                  e['vi'],
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                Text(
                                  e['name'],
                                  style: const TextStyle(color: muted),
                                ),
                              ],
                            ),
                          ),
                          const Icon(Icons.chevron_right, color: lime),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget history() => ListView(
    children: [
      heading('Lịch sử • ${sessions.length} hiệp'),
      if (sessions.isEmpty)
        const Text('Lưu kết quả phân tích để xem lại tại đây.'),
      for (final r in sessions)
        ExpansionTile(
          title: Text('${r['name']} • ${r['reps'].length} rep'),
          subtitle: Text(
            DateTime.fromMillisecondsSinceEpoch(
              r['ts'],
            ).toString().split('.').first,
          ),
          children: [
            for (final rep in r['reps'])
              ListTile(
                title: Text(
                  rep["manual"] == true
                      ? "Rep thêm tay • ${rep['end'].toStringAsFixed(2)} s"
                      : "${rep['range']}° • ${((rep['end'] - rep['start']) as num).toStringAsFixed(1)} s",
                ),
                subtitle: Text((rep['notes'] ?? []).join(' • ')),
                trailing: rep['curve'] == null
                    ? null
                    : TextButton(
                        onPressed: () async {
                          await save(
                            () => motion['ref_${r['name']}_${rep['side']}'] =
                                rep['curve'],
                          );
                          toast('Đã chọn mẫu cá nhân');
                        },
                        child: const Text('Làm mẫu'),
                      ),
              ),
            TextButton(
              onPressed: () async {
                if (await confirm('Xóa hiệp đã lưu?'))
                  await save(() => sessions.remove(r));
              },
              child: const Text('Xóa hiệp'),
            ),
          ],
        ),
    ],
  );
  Future<bool> confirm(String title) async =>
      await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: Text(title),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c),
              child: const Text('Hủy'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(c, true),
              child: const Text('Đồng ý'),
            ),
          ],
        ),
      ) ??
      false;
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text(
        'Tafi Fit',
        style: TextStyle(
          fontWeight: FontWeight.w900,
          letterSpacing: -1,
          fontSize: 26,
        ),
      ),
      actions: [
        DropdownButton<String>(
          value: db['active'],
          underline: const SizedBox(),
          items: [
            for (final id in people.keys)
              DropdownMenuItem<String>(
                value: id,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 124),
                  child: Text(
                    people[id]['name'],
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
          ],
          onChanged: (id) => save(() {
            db['active'] = id;
            seconds = 0;
          }),
        ),
        IconButton(
          onPressed: profile,
          icon: const Icon(Icons.person_add_alt),
          tooltip: 'Thêm hồ sơ',
        ),
      ],
    ),
    body: SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
        child: KeyedSubtree(
          key: ValueKey('$tab${db['active']}'),
          child: switch (tab) {
            0 => catalog(),
            1 => coach(),
            2 => measures(),
            _ => history(),
          },
        ),
      ),
    ),
    bottomNavigationBar: NavigationBar(
      selectedIndex: tab,
      onDestinationSelected: (i) => setState(() {
        query = '';
        tab = i;
      }),
      destinations: const [
        NavigationDestination(
          icon: Icon(Icons.fitness_center),
          label: 'Bài tập',
        ),
        NavigationDestination(
          icon: Icon(Icons.calendar_month_outlined),
          label: 'HLV',
        ),
        NavigationDestination(icon: Icon(Icons.straighten), label: 'Số đo'),
        NavigationDestination(icon: Icon(Icons.history), label: 'Lịch sử'),
      ],
    ),
  );
}
