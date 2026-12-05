# Microsoft Edge Add-ons — Privacy & Compliance Form Answers

Copy and paste the exact text below into each corresponding field on the Microsoft Partner Center **Privacy** tab.

---

### 1. Single purpose description *
*(Field limit: 1000 characters)*

```text
Nooka is a privacy-first bookmark manager that allows users to capture, organize, and search their web links. It provides nested collections, tag management, keyboard-driven universal search, and optional synchronization directly with a private GitHub Gist hosted on the user's personal GitHub account. All core functionality is strictly focused on bookmark saving and retrieval.
```
*(Character count: 374 / 1000)*

---

### 2. Permission justification

#### `storage` justification *
*(Field limit: 1000 characters)*

```text
The storage permission is required to store bookmarks, folder collections, tags, user preferences (theme, view mode, custom search hotkey), and automated organization rules locally on the user's device using chrome.storage.local and IndexedDB. This enables instant offline access to all saved links without latency.
```
*(Character count: 323 / 1000)*

#### `activeTab` justification *
*(Field limit: 1000 characters)*

```text
The activeTab permission is used solely when the user clicks the Nooka toolbar icon or presses the quick-save shortcut (Ctrl+Shift+S) to save the current webpage. It grants temporary access to read the active page's URL and title to pre-fill the bookmark creation card without requiring persistent access to all websites.
```
*(Character count: 321 / 1000)*

#### `tabs` justification *
*(Field limit: 1000 characters)*

```text
The tabs permission is used to read the active tab's metadata (URL, page title, and favicon) when the user opens the quick-save popup, and to open the full-screen Nooka Bookmark Manager dashboard (manager.html) in a dedicated browser tab when requested by the user.
```
*(Character count: 260 / 1000)*

#### `contextMenus` justification *
*(Field limit: 1000 characters)*

```text
The contextMenus permission enables the "Save to Nooka" option in the browser's right-click context menu. This allows users to quickly bookmark hyperlinks or current webpages directly without manually opening the extension popup.
```
*(Character count: 236 / 1000)*

#### Host permission justification * (`*://api.github.com/*`)
*(Field limit: 1000 characters)*

```text
The host permission (*://api.github.com/*) is required solely to connect to the official GitHub REST API (https://api.github.com/gists) using the user's personal GitHub Access Token. This allows users to backup and synchronize their bookmarks directly to a secret, private GitHub Gist on their own GitHub account. Nooka does not connect to any other external hosts or third-party servers.
```
*(Character count: 386 / 1000)*

---

### 3. Are you using remote code? *

**Select:** `No`

**Justification:** *(if required / requested)*
```text
No, Nooka does not use any remote code. All JavaScript, HTML, CSS, and icons are fully bundled locally within the extension package. The extension strictly adheres to Manifest V3 guidelines and does not utilize eval(), WebAssembly from remote sources, or externally hosted scripts.
```
*(Character count: 290 / 1000)*

---

### 4. Data usage

**What user data do you plan to collect from users now or in the future?**

- **Authentication Information:** **YES** (Check this box if prompted)
  - *Explanation if field appears:* "The user's GitHub Personal Access Token is stored locally in the browser's chrome.storage.local to authenticate directly with GitHub's Gist API for cloud backup. It is never transmitted to the developer or any third-party server."
- **Website content / Web History / Location / Personal info / Financial info:** **NO** (Leave unchecked)
  - Nooka only accesses the URL and title of pages that the user explicitly chooses to save as bookmarks.

---

### 5. Privacy policy URL *
*(Field limit: 2048 characters)*

```text
https://github.com/Arunkumar-Anbazhagan/Nooka/blob/master/documents/PRIVACY_POLICY.md
```
*(Or if you enabled GitHub Pages: `https://arunkumar-anbazhagan.github.io/Nooka/privacy`)*

---

### 6. I certify that the following disclosures are true: *

**Check all three checkboxes:**
- [x] The extension does not sell user data to third parties.
- [x] The extension does not use or transfer user data for purposes unrelated to the item's single purpose.
- [x] The extension does not use or transfer user data to determine creditworthiness or for lending purposes.
