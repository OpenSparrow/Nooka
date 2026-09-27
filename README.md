# Nooka 🔖 — Cross-Browser Extension

A fast, beautiful, and private bookmark manager browser extension inspired by **Raindrop.io** with **zero AI bloat**.

Supported on all modern desktop browsers: **Google Chrome**, **Microsoft Edge**, **Brave**, **Mozilla Firefox**, **Opera**, and **Safari** via **Manifest V3**.

All user bookmarks are stored and synced through your personal **private GitHub Gist** (`Nooka-Bookmarks`). You own 100% of your data with **zero external servers or databases**.

---

## ✨ Features & Highlights

### 1. 🪟 Glassmorphism Redesign
- Translucent frosted glass card architecture with `backdrop-filter: blur(24px)` and multi-layer depth borders.
- **Dynamic Ambient Aurora Lighting**: Background glowing meshes that react to theme colors.
- Modern glass pills, frosted dropdown menus, and glass modal dialogs with smooth micro-interactions.

### 2. 🎨 Expanded Themes (Light & Dark Modes)
Supports **8 Designer Color Themes**, each handcrafted with both **Light** and **Dark** modes (16 combinations total):
1. **Ocean Glass (Default)**: Modern translucent cyan, royal blue, and crystal glass.
2. **Monokai**: High-energy vivid magenta, electric lime, and yellow accents.
3. **Obsidian**: Deep amethyst, cosmic violet, and midnight glass.
4. **Night Owl**: Nocturnal turquoise, soft indigo, and deep navy luminescence.
5. **Dracula**: Vampiric orchid pink, electric cyan, and purple shadows.
6. **Nord**: Arctic frost, glacial blue, and polar night slate.
7. **Solarized**: Precision cyan, amber glow, and warm solar accents.
8. **Cyberpunk**: High-contrast electric yellow, laser crimson, and pitch black.

### 3. 🌧️ Raindrop.io Export Importer (.CSV & .HTML)
- Direct dropzone and file picker for your Raindrop.io exports.
- **Full RFC 4180 CSV Parser**: Parses quotes, multiline excerpts, notes, and commas without external dependencies.
- **Nested Folder Support**: Automatically splits paths like `Tech/Frontend/React` into nested collections.
- Preserves all tags (`#design`, `#dev`), descriptions/notes, created dates, URLs, and favorited states.
- Compatible with browser Netscape HTML bookmark exports from Chrome, Firefox, Safari, and Edge.

### 4. 📦 Bulk Selection & Batch Actions
- **Hover & Select**: Checkboxes appear on cards and rows, remaining active during selection.
- **Floating Glass Action Dock**:
  - `Select All Visible` / `Deselect All`
  - **Move to Collection**: Batch move selected bookmarks into any collection or *Unsorted*.
  - **Batch Tagging**: Add tags to multiple bookmarks simultaneously.
  - **Batch Star / Favorite**: Favorite or unfavorite in one click.
  - **Batch Delete**: Move to trash or permanently remove.

### 5. ⚡ Toolbar Quick-Save Popup (`popup.html`)
- Click the Nooka toolbar icon on any webpage.
- Automatically detects active tab's URL, page title, and favicon.
- Assign to collections (including nested folders), add tags, toggle favorite star, and save with one click.
- Built-in instant search across existing bookmarks.
- One-click button to launch the **Full Dashboard**.

### 6. 📂 Full-Page Dashboard Manager (`manager.html`)
- Opens in a full browser tab.
- **Collapsible Sidebar**: Quick views (*All Bookmarks*, *Favorites*, *Unsorted*, *Trash*).
- **Nested Collections Tree**: Expandable/collapsible folder hierarchies with custom colors and icons.
- **Tags System**: Colored tag chips, tag filtering, and instant suggestions.
- **Grid & List Views**: Switch between responsive glass card grid and compact list rows.
- **Search & Sort**: Instant search across titles, URLs, descriptions, and tags. Sort by date or title.

### 7. 🔗 Shortcuts & Context Menus
- Right-click any webpage: **"Save page to Nooka"**.
- Right-click any link: **"Save link to Nooka"**.
- Default keyboard shortcut: <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> (Mac: <kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd>).

### 8. 🔒 Private GitHub Gist Sync & Offline-First
- Connect using a GitHub Personal Access Token with `gist` scope.
- Creates or loads a private Gist named `Nooka-Bookmarks` (`nooka-bookmarks.json`).
- Offline-first caching via `chrome.storage.local`. Changes made while offline automatically sync when you reconnect.

---

## 🚀 How to Install in Your Browser

The extension is pre-built in the `dist/` directory.

### 1. Google Chrome / Brave / Opera
1. Open your browser and navigate to `chrome://extensions/`
2. Enable the **Developer mode** toggle in the top-right corner.
3. Click the **Load unpacked** button.
4. Select the `dist` folder located at:
   ```
   d:\Workspace\Nooka\dist
   ```
5. Pin the **Nooka** icon to your browser toolbar!

---

### 2. Microsoft Edge
1. Open Edge and navigate to `edge://extensions/`
2. Turn on the **Developer mode** toggle in the left navigation panel.
3. Click **Load unpacked**.
4. Select the `dist` folder (`d:\Workspace\Nooka\dist`).

---

### 3. Mozilla Firefox
1. Open Firefox and navigate to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on...**
3. Navigate into `d:\Workspace\Nooka\dist\` and select the `manifest.json` file.
4. The extension will load with full toolbar popup and options page support!

---

### 4. Apple Safari
1. Enable the **Develop** menu in Safari Settings > Advanced.
2. In Terminal, run Apple's converter:
   ```bash
   xcrun safari-web-extension-converter /path/to/Nooka/dist
   ```
3. Open the generated Xcode project and run the extension.

---

## 📱 Mobile App

Nooka can also be installed as a mobile web app from an HTTPS-hosted deployment. Open
`mobile.html` on your phone and use the browser's **Add to Home Screen** or **Install app**
option. The app reuses the extension's bookmark manager, rules, import/export, and GitHub Gist
sync; it does not require a separate account or server.

On first launch, connect with the **same GitHub Personal Access Token** used by the extension to
load the existing private `Nooka-Bookmarks` Gist. Browser extensions and mobile websites have
separate credential storage, so the token must be entered once on each device. The mobile app
caches its app shell for offline launches and never caches GitHub API responses.

### Native Android app

The Flutter application lives in `flutter_app/`. It uses the same private Gist and token, stores
the token in Android secure storage, and keeps an offline bookmark cache on the device.

```bash
cd flutter_app
flutter pub get
flutter run
flutter build apk --release
```

The APK is written to `flutter_app/build/app/outputs/flutter-apk/app-release.apk`.

---

## 🛠️ Development & Building from Source

```bash
# Install dependencies
npm install

# Run Vite in dev mode
npm run dev

# Build production extension package into dist/
npm run build
```

---

## 🔒 Security & Privacy

- **100% Client-Side**: No middleman servers, analytics, or AI trackers.
- **Private Gist Only**: All bookmarks are saved in private GitHub Gists (`public: false`).
- **Data Portability**: If you ever stop using Nooka, all your bookmarks remain accessible directly in your GitHub account as standard JSON.
