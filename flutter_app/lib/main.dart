import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart' as url_launcher;

import 'src/github_gist_service.dart';
import 'src/nooka_vault.dart';

const _ink = Color(0xFF101827);
const _muted = Color(0xFF718096);
const _blue = Color(0xFF2684FF);
const _canvas = Color(0xFFF4F7FB);

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const NookaApp());
}

class NookaApp extends StatelessWidget {
  const NookaApp({super.key});

  @override
    Widget build(BuildContext context) {
      final brightness =
          _themeMode == ThemeMode.dark
              ? Brightness.dark
              : _themeMode == ThemeMode.light
              ? Brightness.light
              : WidgetsBinding.instance.platformBrightness.defaultBrightness;
      final colorScheme = ColorScheme.fromSeed(
        seedColor: _blue,
        brightness: brightness,
        surface: brightness == Brightness.dark
            ? const Color(0xFF111827)
            : const Color(0xFFF9FBFD),
      );
    return MaterialApp(
          title: 'Nooka',
          debugShowCheckedModeBanner: false,
          themeMode: _themeMode,
          theme: ThemeData(
            useMaterial3: true,
            colorScheme: colorScheme,
            scaffoldBackgroundColor: colorScheme.surface,
            fontFamily: 'Roboto',
            appBarTheme: const AppBarTheme(
              backgroundColor: _canvas,
              foregroundColor: _ink,
              surfaceTintColor: Colors.transparent,
              elevation: 0,
            ),
            inputDecorationTheme: InputDecorationTheme(
              filled: true,
              fillColor: Colors.white,
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 16,
                vertical: 15,
              ),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: const BorderSide(color: Color(0xFFE6EBF2)),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: const BorderSide(color: Color(0xFFE6EBF2)),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: const BorderSide(color: _blue, width: 1.5),
              ),
            ),
          ),
          home: const NookaHome(),
        );
  }
}

class NookaHome extends StatefulWidget {
  const NookaHome({super.key});

  @override
  State<NookaHome> createState() => _NookaHomeState();
}

class _NookaHomeState extends State<NookaHome> {
  final _secureStorage = const FlutterSecureStorage();
  final _github = GitHubGistService();
  SharedPreferences? _preferences;
  NookaVault? _vault;
  NookaVault? _baseVault;
  Map<String, dynamic>? _user;
  String? _token;
  String? _gistId;
  String? _lastSyncedAt;
  String? _error;
  String _syncMessage = 'Your bookmarks, in sync';
  String _query = '';
  String? _collectionFilter;
  String? _tagFilter;
  String _quickFilter = 'all';
  int _tabIndex = 0;
  bool _loading = true;
  bool _syncing = false;
  bool _syncAgain = false;
  int _revision = 0;
  ThemeMode _themeMode = ThemeMode.system; // ADD: track theme mode preference

  @override
  void initState() {
    super.initState();
    _restoreSession();
  }

  @override
  void dispose() {
    _github.close();
    super.dispose();
  }

  Future<void> _restoreSession() async {
    try {
      final preferences = await SharedPreferences.getInstance();
      final cachedJson = preferences.getString('nooka_mobile_data');
      final baseJson = preferences.getString('nooka_mobile_base');
      final userJson = preferences.getString('nooka_mobile_user');
      final token = await _secureStorage.read(key: 'nooka_github_token');
      final gistId = preferences.getString('nooka_mobile_gist_id');
      final cached = cachedJson == null
          ? null
          : NookaVault.fromJson(jsonDecode(cachedJson) as Map<String, dynamic>);
      final base = baseJson == null
          ? cached
          : NookaVault.fromJson(jsonDecode(baseJson) as Map<String, dynamic>);
      if (!mounted) return;
      setState(() {
        _preferences = preferences;
        _vault = cached;
        _baseVault = base;
        _token = token;
        _gistId = gistId;
        _user = userJson == null
            ? null
            : jsonDecode(userJson) as Map<String, dynamic>;
        _lastSyncedAt = preferences.getString('nooka_mobile_last_synced');
        _loading = false;
        _syncMessage = token == null
            ? 'Connect to your private GitHub Gist'
            : cached == null
            ? 'Connect to load your bookmarks'
            : 'Your bookmarks are available offline';
      });
      if (token != null && gistId != null) {
        unawaited(_sync());
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Could not open saved Nooka data: $error';
      });
    }
  }

  Future<void> _saveLocal() async {
    final preferences = _preferences;
    final vault = _vault;
    if (preferences == null || vault == null) return;
    await preferences.setString(
      'nooka_mobile_data',
      jsonEncode(vault.toJson()),
    );
    if (_user != null) {
      await preferences.setString('nooka_mobile_user', jsonEncode(_user));
    }
    if (_gistId != null) {
      await preferences.setString('nooka_mobile_gist_id', _gistId!);
    }
  }

  Future<void> _connect(String token) async {
    setState(() {
      _error = null;
      _syncMessage = 'Connecting to GitHub…';
      _syncing = true;
    });
    try {
      final connection = await _github.connect(token);
      await _secureStorage.write(key: 'nooka_github_token', value: token);
      final preferences = _preferences;
      if (preferences != null) {
        await preferences.setString('nooka_mobile_gist_id', connection.gistId);
        await preferences.setString(
          'nooka_mobile_user',
          jsonEncode(connection.user),
        );
      }
      if (!mounted) return;
      setState(() {
        _token = token;
        _gistId = connection.gistId;
        _user = connection.user;
        _vault = connection.vault;
        _baseVault = connection.vault;
        _lastSyncedAt = DateTime.now().toUtc().toIso8601String();
        _syncMessage = 'Connected to your private Nooka Gist';
        _syncing = false;
      });
      await _saveLocal();
      await _preferences?.setString(
        'nooka_mobile_base',
        jsonEncode(connection.vault.toJson()),
      );
      await _preferences?.setString('nooka_mobile_last_synced', _lastSyncedAt!);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = _displayError(error);
        _syncMessage = 'Connection failed';
        _syncing = false;
      });
    }
  }

  Future<void> _sync() async {
    if (_token == null || _gistId == null || _vault == null) return;
    if (_syncing) {
      _syncAgain = true;
      return;
    }
    setState(() {
      _syncing = true;
      _error = null;
      _syncMessage = 'Syncing with GitHub…';
    });
    try {
      do {
        _syncAgain = false;
        final revision = _revision;
        final local = _vault!;
        final base = _baseVault ?? local;
        final result = await _github.sync(
          token: _token!,
          gistId: _gistId!,
          local: local,
          base: base,
        );
        if (!mounted) return;
        final newerLocalChanges = _revision != revision;
        setState(() {
          _vault = newerLocalChanges
              ? mergeVaults(local, _vault!, result.vault)
              : result.vault;
          _baseVault = result.vault;
          _lastSyncedAt = result.updatedAt;
          _syncMessage = newerLocalChanges
              ? 'Saving recent changes…'
              : 'Synced just now';
        });
        await _saveLocal();
        await _preferences?.setString(
          'nooka_mobile_base',
          jsonEncode(result.vault.toJson()),
        );
        await _preferences?.setString(
          'nooka_mobile_last_synced',
          result.updatedAt,
        );
        if (newerLocalChanges) _syncAgain = true;
      } while (_syncAgain);
      if (mounted) setState(() => _syncMessage = 'Synced just now');
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = _displayError(error);
        _syncMessage = 'Offline changes are saved on this device';
      });
    } finally {
      if (mounted) setState(() => _syncing = false);
    }
  }

  String _displayError(Object error) {
    if (error is GitHubException) return error.message;
    return 'GitHub sync failed: $error';
  }

  Future<void> _updateVault(
    NookaVault Function(NookaVault current) update,
  ) async {
    if (_vault == null) return;
    setState(() {
      _vault = update(_vault!);
      _revision++;
      _error = null;
      _syncMessage = 'Saved on this device';
    });
    await _saveLocal();
    unawaited(_sync());
  }

  Future<void> _addBookmark({
    required String url,
    required String title,
    required String description,
    required String tags,
    String? collectionId,
  }) async {
    final now = DateTime.now().toUtc().toIso8601String();
    final candidate = <String, dynamic>{
      'id': 'bm_${DateTime.now().microsecondsSinceEpoch}',
      'url': normalizeUrl(url),
      'title': title.trim().isEmpty ? normalizeUrl(url) : title.trim(),
      'description': description.trim(),
      'favicon':
          'https://www.google.com/s2/favicons?domain=${Uri.encodeComponent(Uri.parse(normalizeUrl(url)).host)}&sz=64',
      'collectionId': collectionId,
      'tags': tags
          .split(RegExp(r'[,#\s]+'))
          .map((tag) => tag.trim().toLowerCase())
          .where((tag) => tag.isNotEmpty)
          .toSet()
          .toList(),
      'isFavorite': false,
      'isTrash': false,
      'created_at': now,
      'updated_at': now,
    };
    final bookmark = applyBookmarkRules(candidate, _vault!.rules);
    await _updateVault((vault) {
      final bookmarks = [...vault.bookmarks, bookmark];
      final newTags = [...vault.tags];
      final knownTags = newTags
          .map((tag) => tag['name'].toString().toLowerCase())
          .toSet();
      for (final tagName in bookmark['tags'] as List<String>) {
        if (knownTags.add(tagName)) {
          newTags.add({
            'id': 'tag_${DateTime.now().microsecondsSinceEpoch}_$tagName',
            'name': tagName,
          });
        }
      }
      return vault.withLists(bookmarks: bookmarks, tags: newTags);
    });
  }

  Future<void> _toggleFavorite(Map<String, dynamic> bookmark) async {
    await _updateBookmark(bookmark, {
      'isFavorite': !(bookmark['isFavorite'] == true),
    });
  }

  Future<void> _moveToTrash(Map<String, dynamic> bookmark, bool inTrash) async {
    await _updateBookmark(bookmark, {'isTrash': inTrash});
  }

  Future<void> _updateBookmark(
    Map<String, dynamic> bookmark,
    Map<String, dynamic> updates,
  ) async {
    final now = DateTime.now().toUtc().toIso8601String();
    await _updateVault(
      (vault) => vault.withLists(
        bookmarks: vault.bookmarks
            .map(
              (item) => item['id'] == bookmark['id']
                  ? {...item, ...updates, 'updated_at': now}
                  : item,
            )
            .toList(),
      ),
    );
  }

  Future<void> _permanentlyDelete(Map<String, dynamic> bookmark) async {
    await _updateVault(
      (vault) => vault.withLists(
        bookmarks: vault.bookmarks
            .where((item) => item['id'] != bookmark['id'])
            .toList(),
      ),
    );
  }

  Future<void> _addCollection() async {
    final controller = TextEditingController();
    final name = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('New collection'),
        content: TextField(
          controller: controller,
          autofocus: true,
          textCapitalization: TextCapitalization.words,
          decoration: const InputDecoration(hintText: 'Collection name'),
          onSubmitted: (value) => Navigator.pop(context, value.trim()),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text.trim()),
            child: const Text('Create'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (name == null || name.isEmpty) return;
    final now = DateTime.now().toUtc().toIso8601String();
    await _updateVault(
      (vault) => vault.withLists(
        collections: [
          ...vault.collections,
          {
            'id': 'col_${DateTime.now().microsecondsSinceEpoch}',
            'name': name,
            'parentId': null,
            'icon': 'Folder',
            'color': '#2684FF',
            'created_at': now,
            'updated_at': now,
          },
        ],
      ),
    );
  }

  Future<void> _toggleRule(Map<String, dynamic> rule) async {
    final now = DateTime.now().toUtc().toIso8601String();
    await _updateVault(
      (vault) => vault.withLists(
        rules: vault.rules
            .map(
              (item) => item['id'] == rule['id']
                  ? {
                      ...item,
                      'enabled': item['enabled'] != true,
                      'updated_at': now,
                    }
                  : item,
            )
            .toList(),
      ),
    );
  }

  Future<void> _logout() async {
    await _secureStorage.delete(key: 'nooka_github_token');
    final preferences = _preferences;
    if (preferences != null) {
      await preferences.remove('nooka_mobile_gist_id');
      await preferences.remove('nooka_mobile_user');
      await preferences.remove('nooka_mobile_data');
      await preferences.remove('nooka_mobile_base');
      await preferences.remove('nooka_mobile_last_synced');
    }
    if (!mounted) return;
    setState(() {
      _token = null;
      _gistId = null;
      _user = null;
      _vault = null;
      _baseVault = null;
      _lastSyncedAt = null;
      _error = null;
      _syncMessage = 'Connect to your private GitHub Gist';
      _quickFilter = 'all';
      _collectionFilter = null;
      _tagFilter = null;
      _tabIndex = 0;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const _LoadingScreen();
    if (_token == null || _vault == null) {
      return _SignInScreen(
        error: _error,
        connecting: _syncing,
        onConnect: _connect,
      );
    }

    final titles = ['Bookmarks', 'Collections', 'Tags', 'Rules', 'Settings'];
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 20,
        title: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [_blue, Color(0xFF5765F2)],
                ),
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(
                Icons.bookmark_rounded,
                color: Colors.white,
                size: 20,
              ),
            ),
            const SizedBox(width: 10),
            Text(
              titles[_tabIndex],
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
            ),
          ],
        ),
        actions: [
                  IconButton(
                    tooltip: 'Sync with GitHub',
                    onPressed: _syncing ? null : _sync,
                    icon: _syncing
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.sync_rounded),
                  ),
                  IconButton(
                    tooltip: 'Toggle theme',
                    onPressed: () {
                      setState(() {
                        _themeMode = _themeMode == ThemeMode.dark
                            ? ThemeMode.light
                            : _themeMode == ThemeMode.light
                            ? ThemeMode.system
                            : ThemeMode.dark;
                      });
                    },
                    icon: _themeMode == ThemeMode.dark
                        ? const Icon(Icons.wb_sunny_rounded)
                        : _themeMode == ThemeMode.light
                        ? const Icon(Icons.nightlight_rounded)
                        : const Icon(Icons.auto_graph_rounded),
                  ),
                  const SizedBox(width: 6),
                ],
      ),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Expanded(child: _buildTab()),
            _SyncStatusBar(
              message: _syncMessage,
              lastSyncedAt: _lastSyncedAt,
              error: _error,
              onTap: _error == null ? _sync : null,
            ),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (index) {
          HapticFeedback.selectionClick();
          setState(() {
            _tabIndex = index;
            _collectionFilter = null;
            _tagFilter = null;
          });
        },
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.bookmarks_outlined),
            selectedIcon: Icon(Icons.bookmarks_rounded),
            label: 'Saved',
          ),
          NavigationDestination(
            icon: Icon(Icons.folder_open_outlined),
            selectedIcon: Icon(Icons.folder_rounded),
            label: 'Folders',
          ),
          NavigationDestination(
            icon: Icon(Icons.tag_outlined),
            selectedIcon: Icon(Icons.tag_rounded),
            label: 'Tags',
          ),
          NavigationDestination(
            icon: Icon(Icons.auto_awesome_outlined),
            selectedIcon: Icon(Icons.auto_awesome),
            label: 'Rules',
          ),
          NavigationDestination(
            icon: Icon(Icons.tune_rounded),
            selectedIcon: Icon(Icons.tune_rounded),
            label: 'Settings',
          ),
        ],
      ),
      floatingActionButton: _tabIndex == 0
          ? FloatingActionButton.extended(
              onPressed: _showAddBookmark,
              icon: const Icon(Icons.add_rounded),
              label: const Text('Save link'),
            )
          : _tabIndex == 1
          ? FloatingActionButton(
              onPressed: _addCollection,
              tooltip: 'New collection',
              child: const Icon(Icons.create_new_folder_outlined),
            )
          : null,
    );
  }

  Widget _buildTab() {
    switch (_tabIndex) {
      case 1:
        return _buildCollections();
      case 2:
        return _buildTags();
      case 3:
        return _buildRules();
      case 4:
        return _buildSettings();
      default:
        return _buildBookmarks();
    }
  }

  Widget _buildBookmarks() {
    final vault = _vault!;
    final allVisible = _collectionFilter == null && _tagFilter == null;
    final items = vault.bookmarks.where((bookmark) {
      final trashed = bookmark['isTrash'] == true;
      if (_quickFilter == 'trash' && !trashed) return false;
      if (_quickFilter != 'trash' && trashed) return false;
      if (_quickFilter == 'favorites' && bookmark['isFavorite'] != true) {
        return false;
      }
      if (_quickFilter == 'unsorted' && bookmark['collectionId'] != null) {
        return false;
      }
      if (_collectionFilter != null &&
          bookmark['collectionId'] != _collectionFilter) {
        return false;
      }
      if (_tagFilter != null &&
          !bookmarkTags(
            bookmark,
          ).any((tag) => tag.toLowerCase() == _tagFilter!.toLowerCase())) {
        return false;
      }
      if (_query.trim().isNotEmpty) {
        final searchable = [
          bookmark['title'],
          bookmark['url'],
          bookmark['description'],
          ...bookmarkTags(bookmark),
        ].join(' ').toLowerCase();
        if (!searchable.contains(_query.toLowerCase())) return false;
      }
      return true;
    }).toList()..sort((a, b) => _dateOf(b).compareTo(_dateOf(a)));

    return CustomScrollView(
      slivers: [
        SliverToBoxAdapter(child: _heroHeader(vault)),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 18, 20, 10),
            child: TextField(
              onChanged: (value) => setState(() => _query = value),
              decoration: const InputDecoration(
                hintText: 'Search bookmarks, URLs, and tags',
                prefixIcon: Icon(Icons.search_rounded),
                isDense: true,
              ),
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                _filterChip('All', 'all', Icons.grid_view_rounded),
                _filterChip('Favorites', 'favorites', Icons.star_rounded),
                _filterChip('Unsorted', 'unsorted', Icons.inbox_rounded),
                _filterChip('Trash', 'trash', Icons.delete_outline_rounded),
              ],
            ),
          ),
        ),
        if (_collectionFilter != null || _tagFilter != null)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 6, 20, 2),
              child: Align(
                alignment: Alignment.centerLeft,
                child: ActionChip(
                  avatar: const Icon(Icons.close_rounded, size: 16),
                  label: Text(
                    _collectionFilter != null
                        ? vault.collectionName(_collectionFilter!)
                        : '#$_tagFilter',
                  ),
                  onPressed: () => setState(() {
                    _collectionFilter = null;
                    _tagFilter = null;
                  }),
                ),
              ),
            ),
          ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 8),
            child: Row(
              children: [
                Text(
                  _quickFilter == 'trash'
                      ? 'Recently deleted'
                      : allVisible
                      ? 'Recently saved'
                      : 'Filtered bookmarks',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                  ),
                ),
                const Spacer(),
                Text(
                  '${items.length} ${items.length == 1 ? 'link' : 'links'}',
                  style: const TextStyle(color: _muted, fontSize: 12),
                ),
              ],
            ),
          ),
        ),
        if (items.isEmpty)
          SliverFillRemaining(
            hasScrollBody: false,
            child: _EmptyState(
              icon: _quickFilter == 'trash'
                  ? Icons.delete_outline_rounded
                  : Icons.bookmark_border_rounded,
              title: _quickFilter == 'trash'
                  ? 'Trash is empty'
                  : 'Nothing saved here yet',
              subtitle: _quickFilter == 'trash'
                  ? 'Deleted links will stay here until you remove them.'
                  : 'Save a link to keep it close and find it later.',
              action: _quickFilter == 'trash' ? null : _showAddBookmark,
            ),
          )
        else
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 110),
            sliver: SliverList.separated(
              itemCount: items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (context, index) => _BookmarkCard(
                bookmark: items[index],
                collectionName: vault.collectionNameOrUnsorted(
                  items[index]['collectionId']?.toString(),
                ),
                onEdit: () => _showEditBookmark(items[index]),
                onFavorite: () => _toggleFavorite(items[index]),
                onTrash: () => _moveToTrash(items[index], true),
                onRestore: () => _moveToTrash(items[index], false),
                onDelete: () => _permanentlyDelete(items[index]),
              ),
            ),
          ),
      ],
    );
  }

  Widget _heroHeader(NookaVault vault) {
    final liveCount = vault.bookmarks
        .where((item) => item['isTrash'] != true)
        .length;
    final favCount = vault.bookmarks
        .where((item) => item['isTrash'] != true && item['isFavorite'] == true)
        .length;
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF1F75F2), Color(0xFF5655D9)],
        ),
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: _blue.withValues(alpha: .2),
            blurRadius: 22,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Good $_greeting, ${_user?['name']?.toString().split(' ').first ?? _user?['login'] ?? 'there'}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Your little corner\nof the internet.',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 21,
                    height: 1.18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 15),
                Row(
                  children: [
                    _HeroStat(
                      icon: Icons.bookmark_rounded,
                      value: '$liveCount saved',
                    ),
                    const SizedBox(width: 14),
                    _HeroStat(
                      icon: Icons.star_rounded,
                      value: '$favCount favorites',
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            width: 66,
            height: 66,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: .17),
              borderRadius: BorderRadius.circular(22),
            ),
            child: const Icon(
              Icons.auto_awesome_rounded,
              color: Colors.white,
              size: 33,
            ),
          ),
        ],
      ),
    );
  }

  String get _greeting {
    final hour = DateTime.now().hour;
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';
    return 'evening';
  }

  Widget _filterChip(String label, String value, IconData icon) {
    final selected = _quickFilter == value;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        selected: selected,
        showCheckmark: false,
        avatar: Icon(icon, size: 16, color: selected ? Colors.white : _muted),
        label: Text(label),
        labelStyle: TextStyle(
          color: selected ? Colors.white : _ink,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
        backgroundColor: Colors.white,
        selectedColor: _ink,
        side: BorderSide(color: selected ? _ink : const Color(0xFFE5EAF0)),
        onSelected: (_) => setState(() {
          _quickFilter = value;
          _collectionFilter = null;
          _tagFilter = null;
        }),
      ),
    );
  }

  Widget _buildCollections() {
    final vault = _vault!;
    if (vault.collections.isEmpty) {
      return _EmptyState(
        icon: Icons.folder_open_rounded,
        title: 'Make room for your links',
        subtitle: 'Create collections to organize bookmarks by topic.',
        action: _addCollection,
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 110),
      children: [
        const _SectionIntro(
          eyebrow: 'YOUR LIBRARY',
          title: 'Collections',
          subtitle: 'A home for every interest and idea.',
        ),
        const SizedBox(height: 10),
        ...vault.collections.map(
          (collection) => _collectionTile(vault, collection),
        ),
      ],
    );
  }

  Widget _collectionTile(NookaVault vault, Map<String, dynamic> collection) {
    final id = collection['id']?.toString() ?? '';
    final color = parseHexColor(collection['color']?.toString()) ?? _blue;
    final count = vault.bookmarks
        .where((item) => item['isTrash'] != true && item['collectionId'] == id)
        .length;
    final childCount = vault.collections
        .where((item) => item['parentId'] == id)
        .length;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: _SurfaceCard(
        onTap: () {
          setState(() {
            _collectionFilter = id;
            _tagFilter = null;
            _quickFilter = 'all';
            _tabIndex = 0;
          });
        },
        child: Row(
          children: [
            _IconTile(icon: Icons.folder_rounded, color: color),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    collection['name']?.toString() ?? 'Collection',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    '$count ${count == 1 ? 'bookmark' : 'bookmarks'}${childCount > 0 ? ' · $childCount subcollections' : ''}',
                    style: const TextStyle(color: _muted, fontSize: 12),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right_rounded, color: _muted),
          ],
        ),
      ),
    );
  }

  Widget _buildTags() {
    final vault = _vault!;
    final counts = <String, int>{};
    for (final bookmark in vault.bookmarks.where(
      (item) => item['isTrash'] != true,
    )) {
      for (final tag in bookmarkTags(bookmark)) {
        counts.update(tag, (count) => count + 1, ifAbsent: () => 1);
      }
    }
    final tags = counts.keys.toList()..sort();
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 110),
      children: [
        const _SectionIntro(
          eyebrow: 'QUICK FIND',
          title: 'Tags',
          subtitle: 'Jump straight to a topic.',
        ),
        const SizedBox(height: 16),
        if (tags.isEmpty)
          const _EmptyState(
            icon: Icons.tag_rounded,
            title: 'No tags yet',
            subtitle: 'Add tags to bookmarks and they will show up here.',
          )
        else
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: tags
                .map(
                  (tag) => ActionChip(
                    avatar: const Icon(
                      Icons.tag_rounded,
                      size: 16,
                      color: _blue,
                    ),
                    label: Text('$tag  ${counts[tag]}'),
                    onPressed: () => setState(() {
                      _tagFilter = tag;
                      _collectionFilter = null;
                      _quickFilter = 'all';
                      _tabIndex = 0;
                    }),
                  ),
                )
                .toList(),
          ),
      ],
    );
  }

  Widget _buildRules() {
    final rules = [..._vault!.rules]
      ..sort((a, b) => _asInt(a['order']).compareTo(_asInt(b['order'])));
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 110),
      children: [
        const _SectionIntro(
          eyebrow: 'AUTOMATION',
          title: 'Bookmark rules',
          subtitle: 'Your extension rules travel with your Gist.',
        ),
        const SizedBox(height: 12),
        if (rules.isEmpty)
          Column(
            children: [
              const _EmptyState(
                icon: Icons.auto_awesome_rounded,
                title: 'No rules set up',
                subtitle:
                    'Create a domain-based rule here, or add advanced rules in the Nooka browser extension.',
              ),
              FilledButton.tonalIcon(
                onPressed: _addRule,
                icon: const Icon(Icons.add_rounded),
                label: const Text('New rule'),
              ),
            ],
          )
        else ...[
          Align(
            alignment: Alignment.centerLeft,
            child: Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: FilledButton.tonalIcon(
                onPressed: _addRule,
                icon: const Icon(Icons.add_rounded),
                label: const Text('New rule'),
              ),
            ),
          ),
          ...rules.map((rule) {
            final enabled = rule['enabled'] == true;
            final conditions = (rule['conditions'] as List?)?.length ?? 0;
            final actions = (rule['actions'] as List?)?.length ?? 0;
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: _SurfaceCard(
                child: Row(
                  children: [
                    _IconTile(
                      icon: Icons.bolt_rounded,
                      color: enabled ? const Color(0xFFF0A51B) : _muted,
                    ),
                    const SizedBox(width: 13),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            rule['name']?.toString() ?? 'Untitled rule',
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 14,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '$conditions conditions · $actions actions',
                            style: const TextStyle(color: _muted, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                    Switch.adaptive(
                      value: enabled,
                      onChanged: (_) => _toggleRule(rule),
                    ),
                  ],
                ),
              ),
            );
          }),
        ],
      ],
    );
  }

  Widget _buildSettings() {
    final user = _user ?? {};
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 12, 18, 40),
      children: [
        const _SectionIntro(
          eyebrow: 'YOUR ACCOUNT',
          title: 'Settings',
          subtitle: 'Your private data stays in your GitHub account.',
        ),
        const SizedBox(height: 14),
        _SurfaceCard(
          child: Row(
            children: [
              CircleAvatar(
                radius: 25,
                backgroundColor: const Color(0xFFE6F0FF),
                backgroundImage:
                    user['avatar_url'] is String &&
                        (user['avatar_url'] as String).isNotEmpty
                    ? NetworkImage(user['avatar_url'] as String)
                    : null,
                child:
                    user['avatar_url'] is String &&
                        (user['avatar_url'] as String).isNotEmpty
                    ? null
                    : const Icon(Icons.person_rounded, color: _blue),
              ),
              const SizedBox(width: 13),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user['name']?.toString() ??
                          user['login']?.toString() ??
                          'GitHub user',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    Text(
                      '@${user['login'] ?? ''}',
                      style: const TextStyle(color: _muted, fontSize: 12),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.verified_rounded, color: Color(0xFF19A974)),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _SurfaceCard(
          child: Column(
            children: [
              _SettingRow(
                icon: Icons.cloud_done_rounded,
                color: const Color(0xFF19A974),
                title: 'Private GitHub Gist',
                subtitle: _gistId == null
                    ? 'Nooka-Bookmarks'
                    : 'Connected · ${_gistId!.substring(0, _gistId!.length > 8 ? 8 : _gistId!.length)}…',
              ),
              const Divider(height: 22),
              _SettingRow(
                icon: Icons.schedule_rounded,
                color: _blue,
                title: 'Last synced',
                subtitle: _formatDate(_lastSyncedAt),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _SurfaceCard(
          onTap: _sync,
          child: const _SettingRow(
            icon: Icons.sync_rounded,
            color: _blue,
            title: 'Sync now',
            subtitle: 'Pull the latest from your Nooka Gist',
            trailing: Icon(Icons.chevron_right_rounded, color: _muted),
          ),
        ),
        const SizedBox(height: 12),
        _SurfaceCard(
          onTap: _logout,
          child: const _SettingRow(
            icon: Icons.logout_rounded,
            color: Color(0xFFE25252),
            title: 'Disconnect account',
            subtitle: 'Remove this device’s saved token and data',
            trailing: Icon(Icons.chevron_right_rounded, color: _muted),
          ),
        ),
        const SizedBox(height: 22),
        const Center(
          child: Text(
            'Nooka Mobile · Your data, your GitHub',
            style: TextStyle(color: _muted, fontSize: 11),
          ),
        ),
      ],
    );
  }

  Future<void> _showEditBookmark(Map<String, dynamic> bookmark) async {
    final result = await showModalBottomSheet<_BookmarkInput>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _AddBookmarkSheet(
        collections: _vault!.collections,
        bookmark: bookmark,
      ),
    );
    if (result == null) return;
    final now = DateTime.now().toUtc().toIso8601String();
    final tags = result.tags
        .split(RegExp(r'[,#\s]+'))
        .map((tag) => tag.trim().toLowerCase())
        .where((tag) => tag.isNotEmpty)
        .toSet()
        .toList();
    await _updateVault((vault) {
      final updated = vault.bookmarks.map((item) {
        if (item['id'] != bookmark['id']) return item;
        return {
          ...item,
          'url': normalizeUrl(result.url),
          'title': result.title.trim().isEmpty
              ? normalizeUrl(result.url)
              : result.title.trim(),
          'description': result.description.trim(),
          'collectionId': result.collectionId,
          'tags': tags,
          'updated_at': now,
        };
      }).toList();
      final allTags = [...vault.tags];
      final knownTags = allTags
          .map((tag) => tag['name']?.toString().toLowerCase())
          .toSet();
      for (final tag in tags) {
        if (knownTags.add(tag)) {
          allTags.add({
            'id': 'tag_${DateTime.now().microsecondsSinceEpoch}_$tag',
            'name': tag,
          });
        }
      }
      return vault.withLists(bookmarks: updated, tags: allTags);
    });
  }

  Future<void> _addRule() async {
    final result = await showModalBottomSheet<_RuleInput>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _AddRuleSheet(collections: _vault!.collections),
    );
    if (result == null) return;
    final now = DateTime.now().toUtc().toIso8601String();
    final actions = <Map<String, dynamic>>[];
    final tags = result.tags
        .split(RegExp(r'[,#\s]+'))
        .map((tag) => tag.trim().toLowerCase())
        .where((tag) => tag.isNotEmpty)
        .toSet()
        .toList();
    if (tags.isNotEmpty) {
      actions.add({
        'id': 'action_tags_${DateTime.now().microsecondsSinceEpoch}',
        'type': 'add_tags',
        'tags': tags,
      });
    }
    if (result.collectionId != null) {
      actions.add({
        'id': 'action_collection_${DateTime.now().microsecondsSinceEpoch}',
        'type': 'set_collection',
        'collectionId': result.collectionId,
      });
    }
    if (actions.isEmpty) {
      setState(
        () => _error = 'Add tags or choose a collection for the rule action.',
      );
      return;
    }
    await _updateVault(
      (vault) => vault.withLists(
        rules: [
          ...vault.rules,
          {
            'id': 'rule_${DateTime.now().microsecondsSinceEpoch}',
            'name': result.name,
            'enabled': true,
            'order': vault.rules.length,
            'stopOnMatch': false,
            'conditionLogic': 'AND',
            'conditions': [
              {
                'id': 'condition_${DateTime.now().microsecondsSinceEpoch}',
                'field': 'domain',
                'operator': 'contains',
                'value': result.domain,
                'caseSensitive': false,
              },
            ],
            'actions': actions,
            'created_at': now,
            'updated_at': now,
          },
        ],
      ),
    );
  }

  Future<void> _showAddBookmark() async {
    final result = await showModalBottomSheet<_BookmarkInput>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => _AddBookmarkSheet(collections: _vault!.collections),
    );
    if (result != null) {
      await _addBookmark(
        url: result.url,
        title: result.title,
        description: result.description,
        tags: result.tags,
        collectionId: result.collectionId,
      );
    }
  }
}

class _SignInScreen extends StatefulWidget {
  const _SignInScreen({
    required this.error,
    required this.connecting,
    required this.onConnect,
  });

  final String? error;
  final bool connecting;
  final Future<void> Function(String token) onConnect;

  @override
  State<_SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<_SignInScreen> {
  final _tokenController = TextEditingController();
  bool _obscureToken = true;

  @override
  void dispose() {
    _tokenController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Stack(
        children: [
          Positioned(
            top: -120,
            right: -90,
            child: Container(
              width: 300,
              height: 300,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: const Color(0xFF8FBFFF).withValues(alpha: .22),
              ),
            ),
          ),
          SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 420),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 58,
                        height: 58,
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [_blue, Color(0xFF5765F2)],
                          ),
                          borderRadius: BorderRadius.circular(20),
                          boxShadow: [
                            BoxShadow(
                              color: _blue.withValues(alpha: .25),
                              blurRadius: 20,
                              offset: const Offset(0, 8),
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.bookmark_rounded,
                          color: Colors.white,
                          size: 29,
                        ),
                      ),
                      const SizedBox(height: 25),
                      const Text(
                        'Your bookmarks,\neverywhere.',
                        style: TextStyle(
                          fontSize: 32,
                          height: 1.12,
                          fontWeight: FontWeight.w900,
                          letterSpacing: -.6,
                        ),
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Connect Nooka Mobile to the same private GitHub Gist as your browser extension.',
                        style: TextStyle(
                          color: _muted,
                          fontSize: 15,
                          height: 1.5,
                        ),
                      ),
                      const SizedBox(height: 28),
                      _SurfaceCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Row(
                              children: [
                                Icon(
                                  Icons.lock_outline_rounded,
                                  size: 18,
                                  color: _blue,
                                ),
                                SizedBox(width: 8),
                                Text(
                                  'Private by design',
                                  style: TextStyle(fontWeight: FontWeight.w800),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            const Text(
                              'Your token is stored securely on this device and sent directly to GitHub. Nooka has no middleman server.',
                              style: TextStyle(
                                color: _muted,
                                fontSize: 12,
                                height: 1.5,
                              ),
                            ),
                            const SizedBox(height: 20),
                            TextField(
                              controller: _tokenController,
                              obscureText: _obscureToken,
                              autocorrect: false,
                              enableSuggestions: false,
                              textCapitalization: TextCapitalization.none,
                              decoration: InputDecoration(
                                labelText: 'GitHub Personal Access Token',
                                hintText: 'Paste your token',
                                prefixIcon: const Icon(Icons.key_rounded),
                                suffixIcon: IconButton(
                                  onPressed: () => setState(
                                    () => _obscureToken = !_obscureToken,
                                  ),
                                  icon: Icon(
                                    _obscureToken
                                        ? Icons.visibility_outlined
                                        : Icons.visibility_off_outlined,
                                  ),
                                ),
                              ),
                            ),
                            if (widget.error != null) ...[
                              const SizedBox(height: 12),
                              Text(
                                widget.error!,
                                style: const TextStyle(
                                  color: Color(0xFFD14343),
                                  fontSize: 12,
                                ),
                              ),
                            ],
                            const SizedBox(height: 14),
                            SizedBox(
                              width: double.infinity,
                              height: 52,
                              child: FilledButton.icon(
                                onPressed: widget.connecting
                                    ? null
                                    : () {
                                        final token = _tokenController.text
                                            .trim();
                                        if (token.isNotEmpty) {
                                          widget.onConnect(token);
                                        }
                                      },
                                icon: widget.connecting
                                    ? const SizedBox(
                                        width: 18,
                                        height: 18,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : const Icon(Icons.bolt_rounded),
                                label: Text(
                                  widget.connecting
                                      ? 'Connecting to GitHub…'
                                      : 'Connect Nooka',
                                ),
                              ),
                            ),
                            const SizedBox(height: 13),
                            Center(
                              child: TextButton(
                                onPressed: () => launchUrl(
                                  Uri.parse(
                                    'https://github.com/settings/tokens/new?scopes=gist,read:user&description=Nooka+Bookmark+Manager',
                                  ),
                                ),
                                child: const Text(
                                  'Create a token with gist access',
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),
                      const Center(
                        child: Text(
                          'Use the same token you use with the Nooka extension.',
                          textAlign: TextAlign.center,
                          style: TextStyle(color: _muted, fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _AddBookmarkSheet extends StatefulWidget {
  const _AddBookmarkSheet({required this.collections, this.bookmark});

  final List<Map<String, dynamic>> collections;
  final Map<String, dynamic>? bookmark;

  @override
  State<_AddBookmarkSheet> createState() => _AddBookmarkSheetState();
}

class _AddBookmarkSheetState extends State<_AddBookmarkSheet> {
  final _url = TextEditingController();
  final _title = TextEditingController();
  final _description = TextEditingController();
  final _tags = TextEditingController();
  String? _collectionId;
  String? _error;

  @override
  void initState() {
    super.initState();
    final bookmark = widget.bookmark;
    if (bookmark == null) return;
    _url.text = bookmark['url']?.toString() ?? '';
    _title.text = bookmark['title']?.toString() ?? '';
    _description.text = bookmark['description']?.toString() ?? '';
    _tags.text = bookmarkTags(bookmark).join(', ');
    _collectionId = bookmark['collectionId']?.toString();
  }

  @override
  void dispose() {
    _url.dispose();
    _title.dispose();
    _description.dispose();
    _tags.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: Container(
        decoration: const BoxDecoration(
          color: _canvas,
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
        child: SafeArea(
          top: false,
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 15, 20, 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 36,
                    height: 4,
                    decoration: BoxDecoration(
                      color: const Color(0xFFD3DCE7),
                      borderRadius: BorderRadius.circular(9),
                    ),
                  ),
                ),
                const SizedBox(height: 19),
                Text(
                  widget.bookmark == null ? 'Save a link' : 'Edit bookmark',
                  style: const TextStyle(
                    fontSize: 21,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Keep something good for later.',
                  style: TextStyle(color: _muted, fontSize: 13),
                ),
                const SizedBox(height: 18),
                TextField(
                  controller: _url,
                  autofocus: true,
                  keyboardType: TextInputType.url,
                  textCapitalization: TextCapitalization.none,
                  decoration: const InputDecoration(
                    labelText: 'Link URL',
                    hintText: 'https://example.com',
                    prefixIcon: Icon(Icons.link_rounded),
                  ),
                  onChanged: (value) {
                    if (_title.text.isEmpty) {
                      final uri = Uri.tryParse(normalizeUrl(value));
                      if (uri?.host.isNotEmpty == true) {
                        _title.text = uri!.host.replaceFirst('www.', '');
                      }
                    }
                  },
                ),
                const SizedBox(height: 11),
                TextField(
                  controller: _title,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: const InputDecoration(
                    labelText: 'Title',
                    prefixIcon: Icon(Icons.title_rounded),
                  ),
                ),
                const SizedBox(height: 11),
                TextField(
                  controller: _description,
                  textCapitalization: TextCapitalization.sentences,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Notes',
                    prefixIcon: Icon(Icons.notes_rounded),
                  ),
                ),
                const SizedBox(height: 11),
                TextField(
                  controller: _tags,
                  decoration: const InputDecoration(
                    labelText: 'Tags',
                    hintText: 'design, reading, ideas',
                    prefixIcon: Icon(Icons.tag_rounded),
                  ),
                ),
                if (widget.collections.isNotEmpty) ...[
                  const SizedBox(height: 11),
                  DropdownButtonFormField<String?>(
                    initialValue: _collectionId,
                    isExpanded: true,
                    decoration: const InputDecoration(
                      labelText: 'Collection',
                      prefixIcon: Icon(Icons.folder_outlined),
                    ),
                    items: [
                      const DropdownMenuItem<String?>(
                        value: null,
                        child: Text('Unsorted'),
                      ),
                      ...widget.collections.map(
                        (collection) => DropdownMenuItem<String?>(
                          value: collection['id']?.toString(),
                          child: Text(
                            collection['name']?.toString() ?? 'Collection',
                          ),
                        ),
                      ),
                    ],
                    onChanged: (value) => setState(() => _collectionId = value),
                  ),
                ],
                if (_error != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    _error!,
                    style: const TextStyle(
                      color: Color(0xFFD14343),
                      fontSize: 12,
                    ),
                  ),
                ],
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  height: 52,
                  child: FilledButton.icon(
                    onPressed: () {
                      final url = _url.text.trim();
                      final uri = Uri.tryParse(normalizeUrl(url));
                      if (uri == null ||
                          !uri.hasAuthority ||
                          !uri.host.contains('.')) {
                        setState(() => _error = 'Enter a valid website URL.');
                        return;
                      }
                      Navigator.pop(
                        context,
                        _BookmarkInput(
                          url: url,
                          title: _title.text,
                          description: _description.text,
                          tags: _tags.text,
                          collectionId: _collectionId,
                        ),
                      );
                    },
                    icon: Icon(
                      widget.bookmark == null
                          ? Icons.bookmark_add_rounded
                          : Icons.save_rounded,
                    ),
                    label: Text(
                      widget.bookmark == null
                          ? 'Save bookmark'
                          : 'Save changes',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _AddRuleSheet extends StatefulWidget {
  const _AddRuleSheet({required this.collections});

  final List<Map<String, dynamic>> collections;

  @override
  State<_AddRuleSheet> createState() => _AddRuleSheetState();
}

class _AddRuleSheetState extends State<_AddRuleSheet> {
  final _name = TextEditingController();
  final _domain = TextEditingController();
  final _tags = TextEditingController();
  String? _collectionId;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _domain.dispose();
    _tags.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: Container(
        decoration: const BoxDecoration(
          color: _canvas,
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
        child: SafeArea(
          top: false,
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 15, 20, 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 36,
                    height: 4,
                    decoration: BoxDecoration(
                      color: const Color(0xFFD3DCE7),
                      borderRadius: BorderRadius.circular(9),
                    ),
                  ),
                ),
                const SizedBox(height: 19),
                const Text(
                  'New bookmark rule',
                  style: TextStyle(fontSize: 21, fontWeight: FontWeight.w900),
                ),
                const SizedBox(height: 5),
                const Text(
                  'Automatically organize links from a domain.',
                  style: TextStyle(color: _muted, fontSize: 13),
                ),
                const SizedBox(height: 18),
                TextField(
                  controller: _name,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: const InputDecoration(
                    labelText: 'Rule name',
                    hintText: 'GitHub projects',
                    prefixIcon: Icon(Icons.auto_awesome_rounded),
                  ),
                ),
                const SizedBox(height: 11),
                TextField(
                  controller: _domain,
                  keyboardType: TextInputType.url,
                  autocorrect: false,
                  textCapitalization: TextCapitalization.none,
                  decoration: const InputDecoration(
                    labelText: 'Website domain',
                    hintText: 'github.com',
                    prefixIcon: Icon(Icons.language_rounded),
                  ),
                ),
                const SizedBox(height: 11),
                TextField(
                  controller: _tags,
                  decoration: const InputDecoration(
                    labelText: 'Add tags',
                    hintText: 'development, code',
                    prefixIcon: Icon(Icons.tag_rounded),
                  ),
                ),
                if (widget.collections.isNotEmpty) ...[
                  const SizedBox(height: 11),
                  DropdownButtonFormField<String?>(
                    initialValue: _collectionId,
                    isExpanded: true,
                    decoration: const InputDecoration(
                      labelText: 'Move to collection',
                      prefixIcon: Icon(Icons.folder_outlined),
                    ),
                    items: [
                      const DropdownMenuItem<String?>(
                        value: null,
                        child: Text('Keep current collection'),
                      ),
                      ...widget.collections.map(
                        (collection) => DropdownMenuItem<String?>(
                          value: collection['id']?.toString(),
                          child: Text(
                            collection['name']?.toString() ?? 'Collection',
                          ),
                        ),
                      ),
                    ],
                    onChanged: (value) => setState(() => _collectionId = value),
                  ),
                ],
                if (_error != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    _error!,
                    style: const TextStyle(
                      color: Color(0xFFD14343),
                      fontSize: 12,
                    ),
                  ),
                ],
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  height: 52,
                  child: FilledButton.icon(
                    onPressed: () {
                      final domain = _domain.text.trim().toLowerCase();
                      if (!domain.contains('.') ||
                          domain.contains('/') ||
                          domain.contains(' ')) {
                        setState(
                          () => _error = 'Enter a domain such as github.com.',
                        );
                        return;
                      }
                      if (_tags.text.trim().isEmpty && _collectionId == null) {
                        setState(
                          () => _error = 'Choose tags or a collection action.',
                        );
                        return;
                      }
                      Navigator.pop(
                        context,
                        _RuleInput(
                          name: _name.text.trim().isEmpty
                              ? 'Organize $domain'
                              : _name.text.trim(),
                          domain: domain,
                          tags: _tags.text,
                          collectionId: _collectionId,
                        ),
                      );
                    },
                    icon: const Icon(Icons.bolt_rounded),
                    label: const Text('Create rule'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _RuleInput {
  const _RuleInput({
    required this.name,
    required this.domain,
    required this.tags,
    required this.collectionId,
  });

  final String name;
  final String domain;
  final String tags;
  final String? collectionId;
}

class _BookmarkInput {
  const _BookmarkInput({
    required this.url,
    required this.title,
    required this.description,
    required this.tags,
    required this.collectionId,
  });

  final String url;
  final String title;
  final String description;
  final String tags;
  final String? collectionId;
}

class _BookmarkCard extends StatelessWidget {
  const _BookmarkCard({
    required this.bookmark,
    required this.collectionName,
    required this.onEdit,
    required this.onFavorite,
    required this.onTrash,
    required this.onRestore,
    required this.onDelete,
  });

  final Map<String, dynamic> bookmark;
  final String collectionName;
  final VoidCallback onEdit;
  final VoidCallback onFavorite;
  final VoidCallback onTrash;
  final VoidCallback onRestore;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final title = bookmark['title']?.toString().trim();
    final url = bookmark['url']?.toString() ?? '';
    final description = bookmark['description']?.toString() ?? '';
    final tags = bookmarkTags(bookmark);
    final favicon = bookmark['favicon']?.toString();
    final isFavorite = bookmark['isFavorite'] == true;
    final isTrash = bookmark['isTrash'] == true;
    return _SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _Favicon(url: url, favicon: favicon),
              const SizedBox(width: 11),
              Expanded(
                child: InkWell(
                  onTap: () => launchUrl(Uri.tryParse(url) ?? Uri()),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title == null || title.isEmpty ? url : title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          height: 1.3,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        Uri.tryParse(url)?.host ?? url,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: _blue,
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              PopupMenuButton<String>(
                padding: EdgeInsets.zero,
                iconSize: 21,
                onSelected: (value) {
                  if (value == 'edit') onEdit();
                  if (value == 'restore') onRestore();
                  if (value == 'trash') onTrash();
                  if (value == 'delete') {
                    showDialog<void>(
                      context: context,
                      builder: (context) => AlertDialog(
                        title: const Text('Delete permanently?'),
                        content: const Text(
                          'This bookmark will be removed from your Nooka Gist.',
                        ),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.pop(context),
                            child: const Text('Cancel'),
                          ),
                          TextButton(
                            onPressed: () {
                              Navigator.pop(context);
                              onDelete();
                            },
                            child: const Text('Delete'),
                          ),
                        ],
                      ),
                    );
                  }
                },
                itemBuilder: (context) => [
                  if (!isTrash)
                    const PopupMenuItem(
                      value: 'edit',
                      child: Text('Edit bookmark'),
                    ),
                  if (isTrash)
                    const PopupMenuItem(
                      value: 'restore',
                      child: Text('Restore bookmark'),
                    )
                  else
                    const PopupMenuItem(
                      value: 'trash',
                      child: Text('Move to trash'),
                    ),
                  if (isTrash)
                    const PopupMenuItem(
                      value: 'delete',
                      child: Text('Delete permanently'),
                    ),
                ],
              ),
            ],
          ),
          if (description.trim().isNotEmpty) ...[
            const SizedBox(height: 11),
            Text(
              description,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: _muted, fontSize: 12, height: 1.4),
            ),
          ],
          if (tags.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: tags
                  .take(4)
                  .map(
                    (tag) => Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF0F5FC),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        '#$tag',
                        style: const TextStyle(
                          color: Color(0xFF53739A),
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  )
                  .toList(),
            ),
          ],
          const Padding(
            padding: EdgeInsets.only(top: 12),
            child: Divider(height: 1),
          ),
          Row(
            children: [
              const Icon(Icons.folder_outlined, size: 14, color: _muted),
              const SizedBox(width: 5),
              Expanded(
                child: Text(
                  collectionName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: _muted, fontSize: 11),
                ),
              ),
              Text(
                _shortDate(bookmark['created_at']),
                style: const TextStyle(color: _muted, fontSize: 10),
              ),
              const SizedBox(width: 5),
              IconButton(
                visualDensity: VisualDensity.compact,
                tooltip: isFavorite
                    ? 'Remove from favorites'
                    : 'Add to favorites',
                onPressed: onFavorite,
                icon: Icon(
                  isFavorite ? Icons.star_rounded : Icons.star_outline_rounded,
                  color: isFavorite ? const Color(0xFFF2AC30) : _muted,
                  size: 21,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Favicon extends StatelessWidget {
  const _Favicon({required this.url, this.favicon});

  final String url;
  final String? favicon;

  @override
  Widget build(BuildContext context) {
    final source = favicon?.isNotEmpty == true
        ? favicon!
        : 'https://www.google.com/s2/favicons?domain=${Uri.encodeComponent(Uri.tryParse(url)?.host ?? '')}&sz=64';
    return Container(
      width: 40,
      height: 40,
      padding: const EdgeInsets.all(9),
      decoration: BoxDecoration(
        color: const Color(0xFFF2F5F9),
        borderRadius: BorderRadius.circular(13),
      ),
      child: Image.network(
        source,
        errorBuilder: (_, _, _) =>
            const Icon(Icons.language_rounded, color: _blue, size: 20),
      ),
    );
  }
}

class _SyncStatusBar extends StatelessWidget {
  const _SyncStatusBar({
    required this.message,
    required this.lastSyncedAt,
    required this.error,
    required this.onTap,
  });

  final String message;
  final String? lastSyncedAt;
  final String? error;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      child: InkWell(
        onTap: onTap,
        child: SafeArea(
          top: false,
          child: Container(
            height: 38,
            padding: const EdgeInsets.symmetric(horizontal: 20),
            decoration: const BoxDecoration(
              border: Border(top: BorderSide(color: Color(0xFFE9EDF3))),
            ),
            child: Row(
              children: [
                Icon(
                  error != null
                      ? Icons.cloud_off_rounded
                      : Icons.cloud_done_rounded,
                  size: 15,
                  color: error != null
                      ? const Color(0xFFD14343)
                      : const Color(0xFF19A974),
                ),
                const SizedBox(width: 7),
                Expanded(
                  child: Text(
                    error ?? message,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: error != null ? const Color(0xFFD14343) : _muted,
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                if (lastSyncedAt != null)
                  Text(
                    _shortTime(lastSyncedAt),
                    style: const TextStyle(color: _muted, fontSize: 10),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SectionIntro extends StatelessWidget {
  const _SectionIntro({
    required this.eyebrow,
    required this.title,
    required this.subtitle,
  });

  final String eyebrow;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 5),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            eyebrow,
            style: const TextStyle(
              color: _blue,
              fontSize: 10,
              letterSpacing: 1.2,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 5),
          Text(
            title,
            style: const TextStyle(
              color: _ink,
              fontSize: 25,
              fontWeight: FontWeight.w900,
              letterSpacing: -.4,
            ),
          ),
          const SizedBox(height: 5),
          Text(subtitle, style: const TextStyle(color: _muted, fontSize: 13)),
        ],
      ),
    );
  }
}

class _SurfaceCard extends StatelessWidget {
  const _SurfaceCard({required this.child, this.onTap});

  final Widget child;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(19),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(19),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(15),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(19),
            border: Border.all(color: const Color(0xFFE8EDF3)),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF182846).withValues(alpha: .035),
                blurRadius: 14,
                offset: const Offset(0, 5),
              ),
            ],
          ),
          child: child,
        ),
      ),
    );
  }
}

class _IconTile extends StatelessWidget {
  const _IconTile({required this.icon, required this.color});

  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 44,
      height: 44,
      decoration: BoxDecoration(
        color: color.withValues(alpha: .12),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Icon(icon, color: color, size: 21),
    );
  }
}

class _HeroStat extends StatelessWidget {
  const _HeroStat({required this.icon, required this.value});

  final IconData icon;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 13, color: Colors.white.withValues(alpha: .85)),
        const SizedBox(width: 4),
        Text(
          value,
          style: TextStyle(
            color: Colors.white.withValues(alpha: .9),
            fontSize: 10,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

class _SettingRow extends StatelessWidget {
  const _SettingRow({
    required this.icon,
    required this.color,
    required this.title,
    required this.subtitle,
    this.trailing,
  });

  final IconData icon;
  final Color color;
  final String title;
  final String subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        _IconTile(icon: icon, color: color),
        const SizedBox(width: 13),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                subtitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: _muted, fontSize: 11),
              ),
            ],
          ),
        ),
        if (trailing != null) ...[const SizedBox(width: 5), trailing!],
      ],
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.action,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? action;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 35, vertical: 38),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 68,
              height: 68,
              decoration: BoxDecoration(
                color: const Color(0xFFEAF2FF),
                borderRadius: BorderRadius.circular(23),
              ),
              child: Icon(icon, color: _blue, size: 31),
            ),
            const SizedBox(height: 17),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 18),
            ),
            const SizedBox(height: 7),
            Text(
              subtitle,
              textAlign: TextAlign.center,
              style: const TextStyle(color: _muted, fontSize: 13, height: 1.45),
            ),
            if (action != null) ...[
              const SizedBox(height: 17),
              FilledButton.tonalIcon(
                onPressed: action,
                icon: const Icon(Icons.add_rounded),
                label: const Text('Get started'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _LoadingScreen extends StatelessWidget {
  const _LoadingScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.bookmark_rounded, color: _blue, size: 42),
            SizedBox(height: 14),
            SizedBox(
              width: 22,
              height: 22,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
          ],
        ),
      ),
    );
  }
}

String normalizeUrl(String url) {
  final trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return 'https://$trimmed';
}

List<String> bookmarkTags(Map<String, dynamic> bookmark) {
  final rawTags = bookmark['tags'];
  if (rawTags is! List) return const [];
  return rawTags
      .map((tag) => tag.toString())
      .where((tag) => tag.isNotEmpty)
      .toList();
}

int _asInt(dynamic value) =>
    value is int ? value : int.tryParse(value?.toString() ?? '') ?? 0;

DateTime _dateOf(Map<String, dynamic> item) =>
    DateTime.tryParse(item['updated_at']?.toString() ?? '') ??
    DateTime.tryParse(item['created_at']?.toString() ?? '') ??
    DateTime.fromMillisecondsSinceEpoch(0);

String _shortDate(dynamic value) {
  final date = DateTime.tryParse(value?.toString() ?? '');
  if (date == null) return '';
  return '${date.day}/${date.month}/${date.year}';
}

String _shortTime(String? value) {
  final date = DateTime.tryParse(value ?? '');
  if (date == null) return '';
  final now = DateTime.now();
  if (now.difference(date.toLocal()).inMinutes < 1) return 'now';
  if (now.difference(date.toLocal()).inHours < 1) {
    return '${now.difference(date.toLocal()).inMinutes}m';
  }
  if (now.difference(date.toLocal()).inDays < 1) {
    return '${now.difference(date.toLocal()).inHours}h';
  }
  return '${date.day}/${date.month}';
}

String _formatDate(String? value) {
  final date = DateTime.tryParse(value ?? '')?.toLocal();
  if (date == null) return 'Not synced yet';
  return '${date.day}/${date.month}/${date.year} at ${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
}

Color? parseHexColor(String? value) {
  if (value == null) return null;
  final hex = value.replaceFirst('#', '');
  if (hex.length != 6) return null;
  final colorValue = int.tryParse('FF$hex', radix: 16);
  return colorValue == null ? null : Color(colorValue);
}

Future<void> launchUrl(Uri uri) async {
  if (!uri.hasAuthority || (uri.scheme != 'https' && uri.scheme != 'http')) {
    return;
  }
  final launched = await url_launcher.launchUrl(
    uri,
    mode: url_launcher.LaunchMode.externalApplication,
  );
  if (!launched) {
    throw Exception('No browser was able to open this link.');
  }
}
