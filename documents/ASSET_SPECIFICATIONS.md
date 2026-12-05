# Microsoft Edge Add-ons Visual Asset Specifications

This guide details all graphical assets required by the **Microsoft Partner Center** for publishing Nooka to the Microsoft Edge Add-ons store.

All required icon and promotional banner assets have already been pre-rendered and placed in [`documents/assets/`](./assets/).

---

## 1. Summary of Required Store Images

| Asset Name | Required Dimensions | File Format | Status in `documents/assets/` | Description in Partner Center |
| :--- | :--- | :--- | :--- | :--- |
| **Store Logo** | **300 × 300 px** | PNG | `store-logo-300x300.png` | Main square logo displayed in search results and category lists on Edge Add-ons. |
| **Extension Icon** | **128 × 128 px** | PNG | `store-icon-128x128.png` | Standard high-resolution icon shown on the product details page. |
| **Small Promotional Tile** | **440 × 280 px** | PNG | `promo-tile-440x280.png` | Promotional card used when your extension is featured in curated lists or collections. |
| **Large Promotional Tile (Optional)** | **1400 × 560 px** | PNG | Optional | Hero banner for featured placement in top store carousels. |
| **Store Screenshots** | **1280 × 800 px** (16:10) | PNG or JPEG | User-captured (see guide below) | Minimum 1 required, 4–5 recommended to showcase features. |

---

## 2. Pre-Generated Store Assets in `documents/assets/`

1. **`store-logo-300x300.png`**
   - Exact size: 300 × 300 pixels
   - High-DPI transparent PNG rendering of the Nooka bookmark icon with gradient shading.
   - Upload this directly to the **Store logo (300x300)** upload field in Partner Center.

2. **`store-icon-128x128.png`**
   - Exact size: 128 × 128 pixels
   - Upload this to the **Extension icon (128x128)** field.

3. **`promo-tile-440x280.png`**
   - Exact size: 440 × 280 pixels
   - High-contrast slate card with the Nooka logo, tagline ("Bookmark Manager"), and key value proposition ("Private GitHub Gist Sync · Offline Vault").
   - Upload this to the **Small promotional tile (440x280)** field.

---

## 3. Recommended Screenshots (1280 × 800 px)

Microsoft Edge Add-ons requires at least **1 screenshot** (maximum 10). For the highest conversion and fast certification approval, take **4 or 5 clean screenshots** at **1280 × 800 px**:

### Screenshot 1: Full Bookmark Manager Grid
- **What to capture:** The main Nooka manager (`manager.html`) with grid view active, showing several saved bookmarks, colorful folder collections on the left sidebar, and the search bar at the top.
- **Caption in Partner Center:** *"Clean, glassmorphic bookmark manager with nested collections and tag filtering."*

### Screenshot 2: Universal Search Bar & Hotkeys (Ctrl+K)
- **What to capture:** The universal search bar modal open (`Ctrl+K`), showcasing live matching across Bookmarks, Categories, and Tags with keyboard navigation hints.
- **Caption in Partner Center:** *"Instant universal search with customizable hotkeys to jump across bookmarks, categories, and tags."*

### Screenshot 3: Quick Save Browser Popup
- **What to capture:** The extension popup (`popup.html` / `Ctrl+Shift+S`) open over a real webpage, showing auto-fetched title, favicon, collection dropdown, and tags input.
- **Caption in Partner Center:** *"One-click quick save popup with automated folder routing and tag autocomplete."*

### Screenshot 4: Automation Rules Engine
- **What to capture:** `Settings > General > Bookmark Automation Rules`, showing an example rule (e.g. "Domain contains github.com -> add tag #dev and move to Dev Tools").
- **Caption in Partner Center:** *"Automated rules engine to tag and categorize incoming bookmarks hands-free."*

### Screenshot 5: Private GitHub Gist Sync & Themes
- **What to capture:** `Settings > Appearance`, displaying the theme switcher (Ocean Glass, Monokai, Obsidian, Dracula, Cyberpunk) or the GitHub Gist sync status card.
- **Caption in Partner Center:** *"Direct private GitHub Gist sync with zero tracking, offline vault, and customizable themes."*

---

## 4. Tips for Screenshot Capture
- In Edge or Chrome, press `F12` to open Developer Tools, click the Device Toggle icon, set screen resolution to **1280 × 800**, and take a full screenshot (`Ctrl+Shift+P` -> type "Capture screenshot").
- Avoid having personal sensitive links visible in screenshots.
