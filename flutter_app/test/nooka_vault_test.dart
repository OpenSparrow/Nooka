import 'package:flutter_test/flutter_test.dart';
import 'package:nooka_mobile/src/nooka_vault.dart';

void main() {
  group('mergeVaults', () {
    test('combines independent bookmark edits without losing either side', () {
      final base = NookaVault({
        'version': 1,
        'bookmarks': [
          {
            'id': 'bookmark-1',
            'title': 'Original',
            'url': 'https://example.com',
            'tags': ['saved'],
            'updated_at': '2025-01-01T00:00:00Z',
          },
        ],
        'collections': [],
        'tags': [],
        'rules': [],
        'settings': {},
      });
      final local = base.withLists(
        bookmarks: [
          {
            ...base.bookmarks.single,
            'title': 'Edited on phone',
            'updated_at': '2025-01-02T00:00:00Z',
          },
        ],
      );
      final remote = base.withLists(
        bookmarks: [
          {
            ...base.bookmarks.single,
            'tags': ['saved', 'shared'],
            'updated_at': '2025-01-03T00:00:00Z',
          },
        ],
      );

      final merged = mergeVaults(base, local, remote).bookmarks.single;

      expect(merged['title'], 'Edited on phone');
      expect(merged['tags'], ['saved', 'shared']);
    });

    test('preserves unknown Nooka data fields while merging', () {
      final local = NookaVault({
        'version': 1,
        'futureExtensionData': {'enabled': true},
        'bookmarks': [],
      });
      final merged = mergeVaults(local, local, local);

      expect(merged.toJson()['futureExtensionData'], {'enabled': true});
    });

    test(
      'retains a remote bookmark when it changed after a local deletion',
      () {
        final base = NookaVault({
          'version': 1,
          'bookmarks': [
            {'id': 'bookmark-1', 'title': 'Original'},
          ],
        });
        final local = base.withLists(bookmarks: []);
        final remote = base.withLists(
          bookmarks: [
            {'id': 'bookmark-1', 'title': 'Edited remotely'},
          ],
        );

        expect(
          mergeVaults(base, local, remote).bookmarks.single['title'],
          'Edited remotely',
        );
      },
    );
  });

  test('applies matching automatic rules to a new bookmark', () {
    final bookmark = applyBookmarkRules(
      {
        'url': 'https://github.com/nooka/app',
        'title': 'Nooka Mobile',
        'description': '',
        'tags': ['mobile'],
        'collectionId': null,
      },
      [
        {
          'id': 'rule-1',
          'enabled': true,
          'order': 1,
          'conditionLogic': 'AND',
          'conditions': [
            {
              'field': 'domain',
              'operator': 'exact',
              'value': 'github.com',
              'caseSensitive': false,
            },
          ],
          'actions': [
            {
              'type': 'add_tags',
              'tags': ['dev', 'mobile'],
            },
            {'type': 'set_collection', 'collectionId': 'development'},
          ],
          'stopOnMatch': true,
        },
      ],
    );

    expect(bookmark['collectionId'], 'development');
    expect(bookmark['tags'], containsAll(['mobile', 'dev']));
  });
}
