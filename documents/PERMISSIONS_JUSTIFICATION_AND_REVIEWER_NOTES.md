# Permissions Justification & Reviewer Notes for Microsoft Edge Add-ons

When submitting your extension to the **Microsoft Partner Center**, copy and paste the sections below into the **Notes for certification** text box under the submission form.

---

## 1. Notes for Certification (Reviewer Testing Guide)

*(Copy and paste this into the "Notes for certification" box on the Partner Center submission page)*

```text
Dear Microsoft Edge Review Team,

Thank you for reviewing Nooka — Bookmark Manager!

OVERVIEW:
Nooka is a privacy-first, offline-first bookmark manager that lets users organize bookmarks into nested folders, assign tags, search with customizable keyboard shortcuts, and optionally synchronize data directly with a private GitHub Gist on their personal GitHub account.

HOW TO TEST THE EXTENSION:
1. No Account Required for Offline Testing:
   - Click the extension icon in the toolbar on any webpage (or press Ctrl+Shift+S).
   - The quick-save popup will appear, auto-filling the page title and URL.
   - Click "Save Bookmark". The link is saved into the local offline vault (IndexedDB / chrome.storage.local).
   - Click "Open Full Manager" or open "manager.html" from the extension options.
   - In the Manager view, test creating nested folders, adding tags, searching bookmarks, categories, and tags using the search bar (or pressing Ctrl+K).
   - Go to Settings > General to configure the custom search hotkey.

2. Testing GitHub Gist Cloud Sync (Optional):
   - In the Manager, navigate to Settings > Account & Sync.
   - You can connect any GitHub Personal Access Token (PAT) with "gist" permission.
   - Nooka creates/syncs a private Gist named "Nooka-Bookmarks" containing the bookmarks JSON file.
   - All cloud traffic connects exclusively to the official GitHub API (https://api.github.com/gists). There are zero third-party tracking or intermediary servers.

PERMISSION JUSTIFICATIONS:
- "storage": Required to persist user bookmarks, folder collections, tags, automation rules, and preferences locally in the browser so the extension works offline with zero latency.
- "activeTab": Used to read the active webpage's URL, page title, and favicon when the user clicks the Nooka toolbar icon to save a bookmark.
- "tabs": Used to query the current active tab in the popup when saving links, extract the page favicon, and open the full-screen Nooka Manager dashboard tab.
- "contextMenus": Adds a convenient "Save to Nooka" option when a user right-clicks on links or webpages.
- "omnibox" (keyword "nk"): Enables users to type "nk <query>" in the browser address bar to search and open their locally stored Nooka bookmarks.
- "*://api.github.com/*": Required solely to communicate directly via HTTPS with the authenticated user's private GitHub Gists (POST / PATCH / GET /gists) for cross-device cloud synchronization.

No user data or browsing telemetry is collected or transmitted to any third-party server.

Thank you for your time and assistance in reviewing Nooka!
```

---

## 2. Permission Justification Table (Detailed Breakdown)

| Permission in `manifest.json` | Why it is strictly necessary | User-facing feature enabled |
| :--- | :--- | :--- |
| `storage` | Stores offline bookmarks in `chrome.storage.local` and IndexedDB cache. | Offline bookmark browsing, instant search, fast local loading. |
| `activeTab` | Temporary permission to access the active tab upon clicking the popup action. | Pre-fills title, URL, and metadata in the save card. |
| `tabs` | Required to query current tab details and open `manager.html` in a dedicated tab. | Seamless transition from quick popup to full manager view. |
| `contextMenus` | Creates context menu entries on web hyperlinks. | Right-click any link or page -> "Save to Nooka". |
| `omnibox` (`nk`) | Registers the `nk` address-bar keyword for local bookmark search. | Type `nk <query>` in the address bar to jump to saved bookmarks. |
| `*://api.github.com/*` | Calls `https://api.github.com/gists` using user's GitHub PAT. | Two-way backup and sync to private GitHub Gists. |

---

## 3. Single-Purpose Compliance Statement

Under Microsoft Edge Add-ons Developer Policies (Section 5.1):
> *"An extension must have a single purpose that is narrow and easy to understand."*

**Compliance Statement:**
Nooka's single purpose is **bookmark management and organization**. All features—nested collections, tags, search hotkeys, automated organization rules, and direct private Gist backup—are strictly in service of capturing, categorizing, and retrieving saved bookmarks. Nooka does not inject advertising, alter search results, modify affiliate links, or track browsing history.
