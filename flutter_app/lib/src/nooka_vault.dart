import 'dart:convert';

typedef JsonMap = Map<String, dynamic>;

JsonMap jsonMap(Object? value) {
  if (value is Map<String, dynamic>) return Map<String, dynamic>.from(value);
  if (value is Map) {
    return value.map((key, value) => MapEntry(key.toString(), value));
  }
  return <String, dynamic>{};
}

List<JsonMap> _jsonList(Object? value) {
  if (value is! List) return <JsonMap>[];
  return value.whereType<Map>().map((item) => jsonMap(item)).toList();
}

class NookaVault {
  NookaVault(JsonMap data) : _data = Map<String, dynamic>.from(data);

  factory NookaVault.fromJson(JsonMap json) => NookaVault(json);

  final JsonMap _data;

  JsonMap toJson() => Map<String, dynamic>.from(_data);

  List<JsonMap> get bookmarks => _jsonList(_data['bookmarks']);
  List<JsonMap> get collections => _jsonList(_data['collections']);
  List<JsonMap> get tags => _jsonList(_data['tags']);
  List<JsonMap> get rules => _jsonList(_data['rules']);

  String collectionName(String id) {
    for (final collection in collections) {
      if (collection['id'] == id) {
        return collection['name']?.toString() ?? 'Collection';
      }
    }
    return 'Collection';
  }

  String collectionNameOrUnsorted(String? id) =>
      id == null ? 'Unsorted' : collectionName(id);

  NookaVault withLists({
    List<JsonMap>? bookmarks,
    List<JsonMap>? collections,
    List<JsonMap>? tags,
    List<JsonMap>? rules,
  }) {
    return NookaVault({
      ..._data,
      'bookmarks': ?bookmarks,
      'collections': ?collections,
      'tags': ?tags,
      'rules': ?rules,
      'app': 'Nooka',
    });
  }

  NookaVault withUpdatedAt(String updatedAt) =>
      NookaVault({..._data, 'app': 'Nooka', 'last_updated': updatedAt});
}

NookaVault mergeVaults(NookaVault base, NookaVault local, NookaVault remote) {
  final baseJson = base.toJson();
  final localJson = local.toJson();
  final remoteJson = remote.toJson();
  return NookaVault({
    ...remoteJson,
    'version': _maxInt(localJson['version'], remoteJson['version']),
    'app': 'Nooka',
    'last_updated': remoteJson['last_updated'] ?? localJson['last_updated'],
    'bookmarks': _mergeEntities(
      _jsonList(baseJson['bookmarks']),
      _jsonList(localJson['bookmarks']),
      _jsonList(remoteJson['bookmarks']),
      unionTags: true,
    ),
    'collections': _mergeEntities(
      _jsonList(baseJson['collections']),
      _jsonList(localJson['collections']),
      _jsonList(remoteJson['collections']),
    ),
    'tags': _mergeTags(
      _jsonList(baseJson['tags']),
      _jsonList(localJson['tags']),
      _jsonList(remoteJson['tags']),
    ),
    'rules': _mergeEntities(
      _jsonList(baseJson['rules']),
      _jsonList(localJson['rules']),
      _jsonList(remoteJson['rules']),
    ),
    'settings': {
      ...jsonMap(remoteJson['settings']),
      ...jsonMap(localJson['settings']),
    },
  });
}

List<JsonMap> _mergeEntities(
  List<JsonMap> base,
  List<JsonMap> local,
  List<JsonMap> remote, {
  bool unionTags = false,
}) {
  final baseById = {for (final item in base) _entityId(item): item};
  final localById = {for (final item in local) _entityId(item): item};
  final remoteById = {for (final item in remote) _entityId(item): item};
  final ids = <String>{...baseById.keys, ...localById.keys, ...remoteById.keys}
    ..remove('');
  final merged = <JsonMap>[];

  for (final id in ids) {
    final original = baseById[id];
    final left = localById[id];
    final right = remoteById[id];
    if (left == null && right == null) continue;
    if (original != null && left == null) {
      if (!_sameEntity(original, right!)) {
        merged.add(Map<String, dynamic>.from(right));
      }
      continue;
    }
    if (original != null && right == null) {
      if (!_sameEntity(original, left!)) {
        merged.add(Map<String, dynamic>.from(left));
      }
      continue;
    }
    if (left == null) {
      merged.add(Map<String, dynamic>.from(right!));
      continue;
    }
    if (right == null) {
      merged.add(Map<String, dynamic>.from(left));
      continue;
    }

    final item = <String, dynamic>{...right};
    final fields = <String>{...left.keys, ...right.keys};
    if (original != null) fields.addAll(original.keys);
    for (final field in fields) {
      if (field == 'id') continue;
      final baseValue = original?[field];
      final localValue = left[field];
      final remoteValue = right[field];
      final localChanged =
          original == null || !_sameValue(localValue, baseValue);
      final remoteChanged =
          original == null || !_sameValue(remoteValue, baseValue);
      if (field == 'tags' && unionTags && localChanged && remoteChanged) {
        item[field] = _unionStringLists(localValue, remoteValue);
      } else if (localChanged && !remoteChanged) {
        if (left.containsKey(field)) {
          item[field] = localValue;
        } else {
          item.remove(field);
        }
      } else if (!localChanged && remoteChanged) {
        if (right.containsKey(field)) {
          item[field] = remoteValue;
        } else {
          item.remove(field);
        }
      } else if (localChanged &&
          remoteChanged &&
          !_sameValue(localValue, remoteValue)) {
        final winner = _updatedAt(left).isAfter(_updatedAt(right))
            ? left
            : right;
        if (winner.containsKey(field)) {
          item[field] = winner[field];
        } else {
          item.remove(field);
        }
      }
    }
    merged.add(item);
  }
  return merged;
}

List<JsonMap> _mergeTags(
  List<JsonMap> base,
  List<JsonMap> local,
  List<JsonMap> remote,
) {
  final items = _mergeEntities(base, local, remote);
  final byName = <String, JsonMap>{};
  for (final tag in items) {
    final name = tag['name']?.toString().trim().toLowerCase() ?? '';
    if (name.isNotEmpty) byName.putIfAbsent(name, () => tag);
  }
  return byName.values.toList();
}

String _entityId(JsonMap item) => item['id']?.toString() ?? '';

bool _sameEntity(JsonMap left, JsonMap right) =>
    jsonEncode(_sortJson(left)) == jsonEncode(_sortJson(right));

bool _sameValue(Object? left, Object? right) =>
    jsonEncode(_sortJson(left)) == jsonEncode(_sortJson(right));

Object? _sortJson(Object? value) {
  if (value is Map) {
    final map = value.map((key, child) => MapEntry(key.toString(), child));
    final keys = map.keys.toList()..sort();
    return {for (final key in keys) key: _sortJson(map[key])};
  }
  if (value is List) return value.map(_sortJson).toList();
  return value;
}

List<String> _unionStringLists(Object? left, Object? right) {
  final values = <String>[];
  final seen = <String>{};
  for (final raw in [if (left is List) ...left, if (right is List) ...right]) {
    final value = raw
        .toString()
        .trim()
        .replaceFirst(RegExp(r'^#'), '')
        .toLowerCase();
    if (value.isNotEmpty && seen.add(value)) values.add(value);
  }
  return values;
}

DateTime _updatedAt(JsonMap item) =>
    DateTime.tryParse(item['updated_at']?.toString() ?? '') ??
    DateTime.tryParse(item['created_at']?.toString() ?? '') ??
    DateTime.fromMillisecondsSinceEpoch(0);

int _maxInt(Object? left, Object? right) {
  final a = int.tryParse(left?.toString() ?? '') ?? 1;
  final b = int.tryParse(right?.toString() ?? '') ?? 1;
  return a > b ? a : b;
}

String encodeVault(NookaVault vault) => jsonEncode(vault.toJson());

JsonMap applyBookmarkRules(JsonMap bookmark, List<JsonMap> rules) {
  final sortedRules = [...rules]
    ..sort((a, b) => _asInt(a['order']).compareTo(_asInt(b['order'])));
  final bookmarkTags = _stringList(
    bookmark['tags'],
  ).map((tag) => tag.toLowerCase()).toSet();
  var collectionId = bookmark['collectionId'];
  for (final rule in sortedRules) {
    if (rule['enabled'] != true) continue;
    final conditions = _jsonList(rule['conditions']);
    if (conditions.isEmpty) continue;
    final candidateMatches = conditions.map((condition) {
      return _matchesCondition(condition, bookmark, bookmarkTags);
    }).toList();
    final logic = rule['conditionLogic']?.toString().toUpperCase();
    final matches = logic == 'OR'
        ? candidateMatches.any((match) => match)
        : candidateMatches.every((match) => match);
    if (!matches) continue;
    for (final action in _jsonList(rule['actions'])) {
      if (action['type'] == 'set_collection' &&
          action.containsKey('collectionId')) {
        collectionId = action['collectionId'];
      } else if (action['type'] == 'add_tags') {
        for (final tag in _stringList(action['tags'])) {
          final clean = tag
              .trim()
              .replaceFirst(RegExp(r'^#'), '')
              .toLowerCase();
          if (clean.isNotEmpty) bookmarkTags.add(clean);
        }
      }
    }
    if (rule['stopOnMatch'] == true) break;
  }
  return {
    ...bookmark,
    'collectionId': collectionId,
    'tags': bookmarkTags.toList(),
  };
}

bool _matchesCondition(
  JsonMap condition,
  JsonMap bookmark,
  Set<String> currentTags,
) {
  final field = condition['field']?.toString() ?? 'url';
  final operator = condition['operator']?.toString() ?? 'contains';
  final target = condition['value']?.toString() ?? '';
  if (target.isEmpty && operator != 'regex') return false;
  final caseSensitive = condition['caseSensitive'] == true;
  final sources = switch (field) {
    'url' => [bookmark['url']?.toString() ?? ''],
    'title' => [bookmark['title']?.toString() ?? ''],
    'description' => [bookmark['description']?.toString() ?? ''],
    'domain' => [
      Uri.tryParse(
            bookmark['url']?.toString() ?? '',
          )?.host.replaceFirst(RegExp(r'^www\.'), '') ??
          '',
    ],
    'tags' => currentTags.toList(),
    _ => <String>[],
  };
  return sources.any((source) {
    final left = caseSensitive ? source : source.toLowerCase();
    final right = caseSensitive ? target : target.toLowerCase();
    switch (operator) {
      case 'contains':
        return left.contains(right);
      case 'starts_with':
        return left.startsWith(right);
      case 'ends_with':
        return left.endsWith(right);
      case 'exact':
        return left == right;
      case 'regex':
        if (target.length > 200 ||
            RegExp(r'\([^)]*[+*]\)[+*]').hasMatch(target) ||
            source.length > 5000) {
          return false;
        }
        try {
          return RegExp(target, caseSensitive: caseSensitive).hasMatch(source);
        } on FormatException {
          return false;
        }
      default:
        return false;
    }
  });
}

List<String> _stringList(Object? value) {
  if (value is! List) return <String>[];
  return value.map((item) => item.toString()).toList();
}

int _asInt(Object? value) =>
    value is int ? value : int.tryParse(value?.toString() ?? '') ?? 0;
