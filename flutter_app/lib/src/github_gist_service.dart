import 'dart:convert';

import 'package:http/http.dart' as http;

import 'nooka_vault.dart';

const _gistFilename = 'nooka-bookmarks.json';
const _gistDescription = 'Nooka-Bookmarks';
const _apiRoot = 'https://api.github.com';

class GitHubException implements Exception {
  const GitHubException(this.message);

  final String message;

  @override
  String toString() => message;
}

class GistConnection {
  const GistConnection({
    required this.gistId,
    required this.user,
    required this.vault,
  });

  final String gistId;
  final JsonMap user;
  final NookaVault vault;
}

class GistSyncResult {
  const GistSyncResult({required this.vault, required this.updatedAt});

  final NookaVault vault;
  final String updatedAt;
}

class GitHubGistService {
  GitHubGistService({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;

  void close() => _client.close();

  Map<String, String> _headers(String token) => {
    'Authorization': 'Bearer $token',
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Nooka-Mobile',
  };

  Future<http.Response> _request(
    String token,
    String method,
    Uri uri, {
    Object? body,
  }) async {
    try {
      final headers = _headers(token);
      if (body != null) {
        headers['Content-Type'] = 'application/json; charset=utf-8';
      }
      late final http.Response response;
      switch (method) {
        case 'POST':
          response = await _client.post(
            uri,
            headers: headers,
            body: jsonEncode(body),
          );
        case 'PATCH':
          response = await _client.patch(
            uri,
            headers: headers,
            body: jsonEncode(body),
          );
        default:
          response = await _client.get(uri, headers: headers);
      }
      if (response.statusCode == 401) {
        throw const GitHubException(
          'GitHub rejected this token. Check that it is valid and has gist access.',
        );
      }
      if (response.statusCode == 403 || response.statusCode == 429) {
        throw const GitHubException(
          'GitHub rate limit reached. Try syncing again later.',
        );
      }
      if (response.statusCode == 404) {
        throw const GitHubException(
          'The Nooka Gist was not found. Check your GitHub account or reconnect.',
        );
      }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw GitHubException(
          'GitHub request failed (${response.statusCode}). ${_responseMessage(response.body)}',
        );
      }
      return response;
    } on GitHubException {
      rethrow;
    } catch (error) {
      throw GitHubException(
        'Could not reach GitHub. Check your internet connection. ($error)',
      );
    }
  }

  String _responseMessage(String body) {
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map && decoded['message'] is String) {
        return decoded['message'] as String;
      }
    } catch (_) {
      return '';
    }
    return '';
  }

  Future<GistConnection> connect(String token) async {
    final userResponse = await _request(
      token,
      'GET',
      Uri.parse('$_apiRoot/user'),
    );
    final user = jsonMap(jsonDecode(userResponse.body));
    final gistsResponse = await _request(
      token,
      'GET',
      Uri.parse('$_apiRoot/gists?per_page=100'),
    );
    final gists = jsonDecode(gistsResponse.body);
    if (gists is! List) {
      throw const GitHubException('GitHub returned an invalid Gist list.');
    }
    Map<String, dynamic>? existing;
    for (final raw in gists) {
      final gist = jsonMap(raw);
      final files = jsonMap(gist['files']);
      if ((gist['description']?.toString().toLowerCase().contains(
                'nooka-bookmarks',
              ) ??
              false) ||
          files.containsKey(_gistFilename)) {
        existing = gist;
        break;
      }
    }
    if (existing != null) {
      final gistId = existing['id']?.toString();
      if (gistId == null || gistId.isEmpty) {
        throw const GitHubException(
          'GitHub returned a Nooka Gist without an ID.',
        );
      }
      final vault = await _fetchVault(token, gistId);
      return GistConnection(gistId: gistId, user: user, vault: vault);
    }

    final emptyVault = NookaVault({
      'version': 1,
      'app': 'Nooka',
      'last_updated': DateTime.now().toUtc().toIso8601String(),
      'collections': <JsonMap>[],
      'bookmarks': <JsonMap>[],
      'tags': <JsonMap>[],
      'rules': <JsonMap>[],
      'settings': <String, dynamic>{},
    });
    final created = await _request(
      token,
      'POST',
      Uri.parse('$_apiRoot/gists'),
      body: {
        'description': _gistDescription,
        'public': false,
        'files': {
          _gistFilename: {
            'content': const JsonEncoder.withIndent(
              '  ',
            ).convert(emptyVault.toJson()),
          },
        },
      },
    );
    final gist = jsonMap(jsonDecode(created.body));
    final gistId = gist['id']?.toString();
    if (gistId == null || gistId.isEmpty) {
      throw const GitHubException(
        'GitHub did not return the new Nooka Gist ID.',
      );
    }
    return GistConnection(gistId: gistId, user: user, vault: emptyVault);
  }

  Future<NookaVault> fetchVault(String token, String gistId) =>
      _fetchVault(token, gistId);

  Future<NookaVault> _fetchVault(String token, String gistId) async {
    final response = await _request(
      token,
      'GET',
      Uri.parse('$_apiRoot/gists/${Uri.encodeComponent(gistId)}'),
    );
    final gist = jsonMap(jsonDecode(response.body));
    final files = jsonMap(gist['files']);
    final file = jsonMap(
      files[_gistFilename] ?? (files.isEmpty ? null : files.values.first),
    );
    var content = file['content']?.toString();
    if (content == null || content.isEmpty) {
      final rawUrl = file['raw_url']?.toString();
      if (rawUrl == null || rawUrl.isEmpty) {
        throw const GitHubException(
          'The Nooka Gist does not contain a bookmark data file.',
        );
      }
      final rawResponse = await _request(token, 'GET', Uri.parse(rawUrl));
      content = rawResponse.body;
    }
    try {
      final parsed = jsonDecode(content);
      if (parsed is! Map) {
        throw const GitHubException(
          'The bookmark file is not a valid Nooka backup.',
        );
      }
      return NookaVault.fromJson(jsonMap(parsed));
    } on FormatException {
      throw const GitHubException('The bookmark file contains invalid JSON.');
    }
  }

  Future<GistSyncResult> sync({
    required String token,
    required String gistId,
    required NookaVault local,
    required NookaVault base,
  }) async {
    final remote = await _fetchVault(token, gistId);
    final merged = mergeVaults(base, local, remote);
    final updatedAt = DateTime.now().toUtc().toIso8601String();
    final payload = merged.withUpdatedAt(updatedAt);
    await _request(
      token,
      'PATCH',
      Uri.parse('$_apiRoot/gists/${Uri.encodeComponent(gistId)}'),
      body: {
        'description': _gistDescription,
        'files': {
          _gistFilename: {
            'content': const JsonEncoder.withIndent(
              '  ',
            ).convert(payload.toJson()),
          },
        },
      },
    );
    return GistSyncResult(vault: payload, updatedAt: updatedAt);
  }
}
