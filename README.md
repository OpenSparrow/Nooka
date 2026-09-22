# Nooka 🔖 — Cross-Browser Extension

A fast, beautiful, and private bookmark manager browser extension inspired by **Raindrop.io** with **zero AI bloat**.

Supported on all modern desktop browsers: **Google Chrome**, **Microsoft Edge**, **Brave**, **Mozilla Firefox**, **Opera**, and **Safari** via **Manifest V3**.

All user bookmarks are stored and synced through your personal **private GitHub Gist** (`Nooka-Bookmarks`). You own 100% of your data with **zero external servers or databases**.

---

## ✨ Extension Highlights

1. **Toolbar Quick-Save Popup (`popup.html`)**
   - Click the Nooka toolbar icon on any webpage.
   - Automatically detects active tab's URL, page title, and favicon.
   - Assign to collections (including nested folders), add tags, toggle favorite star, and save with one click.
   - Built-in instant search across existing bookmarks.
   - One-click button to launch the **Full Dashboard**.

2. **Full-Page Dashboard Manager (`manager.html`)**
   - Opens in a full browser tab.
   - **Collapsible Sidebar**: Quick views (*All Bookmarks*, *Favorites*, *Unsorted*, *Trash*).
   - **Nested Collections Tree**: Expandable/collapsible folder hierarchies with custom colors and icons (Code, Palette, Wrench, Globe, etc.).
   - **Tags System**: Colored tag chips, tag filtering, and suggestions.
   - **Grid & List Views**: Switch between responsive card grid and compact list rows.
   - **Search & Sort**: Instant search across titles, URLs, descriptions, and tags. Sort by date or title.
   - **Import & Export**:
     - Netscape HTML Bookmarks (compatible with Chrome, Firefox, Safari, Edge, Raindrop.io exports).
     - JSON format matching Gist backup schema.

3. **Context Menus & Shortcuts**
   - Right-click any webpage: **"Save page to Nooka"**.
   - Right-click any link: **"Save link to Nooka"**.
   - Default keyboard shortcut: <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> (Mac: <kbd>Cmd</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd>).

4. **Private GitHub Gist Sync & Offline-First**
   - Connect using a GitHub Personal Access Token (classic or fine-grained) with `gist` scope.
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
