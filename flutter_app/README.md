# Nooka Mobile (Flutter)

Native Android companion to the Nooka browser extension. It connects directly to GitHub and
reads and updates the same private `Nooka-Bookmarks` Gist.

## Run

Install Flutter 3.38 or later and an Android SDK, then run:

```bash
flutter pub get
flutter run
```

On first launch, paste the GitHub Personal Access Token used by the Nooka extension. It needs
the `gist` scope and is saved in Android secure storage. Bookmark data is cached locally for
offline reading and changes are synchronized to the existing Gist when a connection is
available.

## Build an APK

```bash
flutter build apk --release
```

The APK is created at
`build/app/outputs/flutter-apk/app-release.apk`. The generated release build uses the debug
signing key for local installation; configure a release signing key before publishing.

## Included functionality

- GitHub PAT sign-in and private Gist create/load
- Search, collections, tags, favorites, and trash
- Save links with notes, tags, and collections
- Existing bookmark rules are displayed, can be enabled or disabled, and run on saved links
- Offline bookmark cache and three-way merge before Gist updates
