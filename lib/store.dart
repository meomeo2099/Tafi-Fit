import 'dart:convert';
import 'dart:io';
import 'package:sqflite/sqflite.dart';

class FitStore {
  late final Database db;
  static const tables = ['measurements', 'workouts', 'sessions'];
  Future<void> open(Directory directory) async {
    final old = File('${directory.path}/history.json');
    db = await openDatabase(
      '${directory.path}/tafi_fit.db',
      version: 1,
      onConfigure: (d) => d.execute('PRAGMA foreign_keys = ON'),
      onCreate: (d, version) async {
        await d.execute(
          'CREATE TABLE profiles(id TEXT PRIMARY KEY, name TEXT NOT NULL, config TEXT NOT NULL)',
        );
        for (final table in tables) {
          await d.execute(
            'CREATE TABLE $table(owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, stamp TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner,stamp))',
          );
        }
        await d.execute(
          'CREATE TABLE metadata(id INTEGER PRIMARY KEY, active TEXT NOT NULL, revision INTEGER NOT NULL)',
        );
        await d.insert('metadata', {'id': 1, 'active': 'first', 'revision': 0});
        await d.insert('profiles', {
          'id': 'first',
          'name': 'Tôi',
          'config': '{}',
        });
        if (await old.exists()) {
          final records = jsonDecode(await old.readAsString()) as List;
          for (final entry in records.indexed) {
            await d.insert('sessions', {
              'owner': 'first',
              'stamp': entry.$1.toString(),
              'payload': jsonEncode(entry.$2),
            });
          }
        }
      },
    );
    // Delete only after the migration transaction has committed.
    if (await old.exists()) {
      try {
        await old.delete();
      } on FileSystemException {
        /* Retry on next launch. */
      }
    }
  }

  Future<String> read() => db.transaction((txn) async {
    final meta = (await txn.query('metadata')).single;
    final people = <String, Map<String, dynamic>>{};
    for (final r in await txn.query('profiles', orderBy: 'rowid')) {
      people[r['id'] as String] = {
        'name': r['name'],
        'config': jsonDecode(r['config'] as String),
        'measurements': {},
        'workouts': {},
        'sessions': [],
      };
    }
    for (final table in tables) {
      for (final r in await txn.query(
        table,
        orderBy: table == 'sessions' ? 'CAST(stamp AS INTEGER)' : null,
      )) {
        final target = people[r['owner']]![table];
        final item = jsonDecode(r['payload'] as String);
        if (table == 'sessions') {
          target.add(item);
        } else {
          target[r['stamp']] = item;
        }
      }
    }
    return jsonEncode({
      'active': meta['active'],
      'rev': meta['revision'],
      'people': people,
    });
  });

  Future<bool> write(String source) => db.transaction((txn) async {
    final state = jsonDecode(source) as Map;
    final people = state['people'] as Map;
    if (!people.containsKey(state['active'])) throw const FormatException();
    final changed = await txn.rawUpdate(
      'UPDATE metadata SET active=?,revision=revision+1 WHERE id=1 AND revision=?',
      [state['active'], state['rev']],
    );
    if (changed != 1) return false;
    for (final old in await txn.query('profiles', columns: ['id'])) {
      if (!people.containsKey(old['id']))
        await txn.delete('profiles', where: 'id=?', whereArgs: [old['id']]);
    }
    for (final id in people.keys) {
      final p = people[id];
      final row = {
        'name': p['name'] as String,
        'config': jsonEncode(p['config']),
      };
      if (await txn.update('profiles', row, where: 'id=?', whereArgs: [id]) ==
          0) {
        await txn.insert('profiles', {'id': id, ...row});
      }
      for (final table in tables) {
        final previous = {
          for (final r in await txn.query(
            table,
            where: 'owner=?',
            whereArgs: [id],
          ))
            r['stamp']: r['payload'],
        };
        final current = table == 'sessions'
            ? (p[table] as List).asMap()
            : p[table] as Map;
        final batch = txn.batch();
        for (final key in current.keys) {
          final stamp = key.toString();
          final payload = jsonEncode(current[key]);
          if (previous.remove(stamp) != payload) {
            batch.insert(table, {
              'owner': id,
              'stamp': stamp,
              'payload': payload,
            }, conflictAlgorithm: ConflictAlgorithm.replace);
          }
        }
        for (final stamp in previous.keys) {
          batch.delete(
            table,
            where: 'owner=? AND stamp=?',
            whereArgs: [id, stamp],
          );
        }
        await batch.commit(noResult: true);
      }
    }
    return true;
  });
}
