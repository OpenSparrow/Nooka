import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:nooka_mobile/src/github_gist_service.dart';
import 'package:nooka_mobile/src/nooka_vault.dart';

void main() {
  test(
    'connects to the existing Nooka Gist using the supplied token',
    () async {
      final client = _FakeGitHubClient(
        vaultJson: _vault(bookmarkTitle: 'From extension'),
      );
      final service = GitHubGistService(client: client);
      addTearDown(service.close);

      final result = await service.connect('same-pat-as-extension');

      expect(result.gistId, 'gist-123');
      expect(result.user['login'], 'nooka-user');
      expect(result.vault.bookmarks.single['title'], 'From extension');
      expect(
        client.requests.every(
          (request) =>
              request.headers['authorization'] ==
              'Bearer same-pat-as-extension',
        ),
        isTrue,
      );
      expect(client.requests.map((request) => request.url.path), [
        '/user',
        '/gists',
        '/gists/gist-123',
      ]);
    },
  );

  test(
    'sync merges local edits with newer fields from the shared Gist',
    () async {
      final base = NookaVault(_vault(bookmarkTitle: 'Original'));
      final local = base.withLists(
        bookmarks: [
          {
            ...base.bookmarks.single,
            'description': 'Added from Android',
            'updated_at': '2025-01-02T00:00:00Z',
          },
        ],
      );
      final remoteJson = _vault(bookmarkTitle: 'Renamed in extension');
      final client = _FakeGitHubClient(vaultJson: remoteJson);
      final service = GitHubGistService(client: client);
      addTearDown(service.close);

      final result = await service.sync(
        token: 'token',
        gistId: 'gist-123',
        local: local,
        base: base,
      );

      final bookmark = result.vault.bookmarks.single;
      expect(bookmark['title'], 'Renamed in extension');
      expect(bookmark['description'], 'Added from Android');
      expect(
        client.patchedVault?['bookmarks'].single['title'],
        'Renamed in extension',
      );
      expect(client.requests.last.method, 'PATCH');
      expect(
        client.requests.last.headers['content-type'],
        'application/json; charset=utf-8',
      );
    },
  );
}

Map<String, dynamic> _vault({required String bookmarkTitle}) => {
  'version': 1,
  'app': 'Nooka',
  'last_updated': '2025-01-01T00:00:00Z',
  'bookmarks': [
    {
      'id': 'bookmark-1',
      'url': 'https://example.com',
      'title': bookmarkTitle,
      'description': '',
      'tags': <String>[],
      'collectionId': null,
      'isFavorite': false,
      'isTrash': false,
      'created_at': '2025-01-01T00:00:00Z',
      'updated_at': '2025-01-01T00:00:00Z',
    },
  ],
  'collections': <dynamic>[],
  'tags': <dynamic>[],
  'rules': <dynamic>[],
  'settings': <String, dynamic>{},
};

class _FakeGitHubClient extends http.BaseClient {
  _FakeGitHubClient({required this.vaultJson});

  final Map<String, dynamic> vaultJson;
  final List<http.BaseRequest> requests = [];
  Map<String, dynamic>? patchedVault;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    requests.add(request);
    late final int statusCode;
    late final String body;
    if (request.url.path == '/user') {
      statusCode = 200;
      body = jsonEncode({
        'id': 42,
        'login': 'nooka-user',
        'name': 'Nooka User',
        'avatar_url': '',
      });
    } else if (request.url.path == '/gists' && request.method == 'GET') {
      statusCode = 200;
      body = jsonEncode([
        {
          'id': 'gist-123',
          'description': 'Nooka-Bookmarks',
          'files': {'nooka-bookmarks.json': {}},
        },
      ]);
    } else if (request.url.path == '/gists/gist-123' &&
        request.method == 'GET') {
      statusCode = 200;
      body = jsonEncode({
        'id': 'gist-123',
        'files': {
          'nooka-bookmarks.json': {'content': jsonEncode(vaultJson)},
        },
      });
    } else if (request.url.path == '/gists/gist-123' &&
        request.method == 'PATCH') {
      final payload =
          jsonDecode(await request.finalize().bytesToString())
              as Map<String, dynamic>;
      patchedVault =
          jsonDecode(
                payload['files']['nooka-bookmarks.json']['content'] as String,
              )
              as Map<String, dynamic>;
      statusCode = 200;
      body = jsonEncode({'id': 'gist-123'});
    } else {
      statusCode = 404;
      body = jsonEncode({'message': 'Unexpected fake request'});
    }
    return http.StreamedResponse(
      Stream<List<int>>.value(utf8.encode(body)),
      statusCode,
      headers: {'content-type': 'application/json'},
    );
  }
}
