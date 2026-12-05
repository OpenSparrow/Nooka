# Complete Submission Guide: Publishing Nooka to Microsoft Edge Add-ons

This step-by-step guide walks you through publishing **Nooka — Bookmark Manager** to the official **Microsoft Edge Add-ons store** via the Microsoft Partner Center.

---

## Quick Reference to Prepared Files

All files required for your submission have been prepared inside this `documents/` directory:

| Document / Asset | Purpose |
| :--- | :--- |
| **[`nooka-edge-addon-v1.0.0.zip`](./nooka-edge-addon-v1.0.0.zip)** | **Ready-to-upload extension package** (contains `manifest.json` at root). |
| **[`STORE_LISTING.md`](./STORE_LISTING.md)** | Product name, short description (280 chars), full description, keywords. |
| **[`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md)** / **[`.html`](./PRIVACY_POLICY.html)** | Required privacy policy text and standalone HTML page for hosting. |
| **[`PERMISSIONS_JUSTIFICATION_AND_REVIEWER_NOTES.md`](./PERMISSIONS_JUSTIFICATION_AND_REVIEWER_NOTES.md)** | Exact text for "Notes for certification" to ensure first-try approval. |
| **[`assets/store-logo-300x300.png`](./assets/store-logo-300x300.png)** | 300 × 300 px Store Logo. |
| **[`assets/store-icon-128x128.png`](./assets/store-icon-128x128.png)** | 128 × 128 px Extension Icon. |
| **[`assets/promo-tile-440x280.png`](./assets/promo-tile-440x280.png)** | 440 × 280 px Small Promotional Banner. |
| **[`ASSET_SPECIFICATIONS.md`](./ASSET_SPECIFICATIONS.md)** | Screenshot guidelines (1280 × 800 px) and captions. |

---

## Step 1: Open Your Microsoft Partner Center Developer Account

1. Go to the **[Microsoft Partner Center — Edge Developer Dashboard](https://partner.microsoft.com/dashboard/microsoftedge)**.
2. Sign in with your Microsoft Account.
3. If you haven't registered as an Edge Developer yet:
   - Registration is free (or a one-time nominal developer fee depending on region).
   - Enter your developer name or organization details.

---

## Step 2: Create a New Extension Submission

1. On the Edge dashboard overview page, click the blue **Create new extension** button in the top right.
2. You will be prompted to upload your extension package zip file.
3. Drag and drop **`documents/nooka-edge-addon-v1.0.0.zip`**.
4. Partner Center will validate the package. It will verify that:
   - `manifest.json` is at the root.
   - Manifest V3 format is valid.
   - Version number is `1.0.0`.
5. Once validation passes, click **Continue**.

---

## Step 3: Fill in "Properties"

1. **Category:**
   - **Primary category:** Select **`Productivity`**.
   - **Secondary category (optional):** Select **`Search Tools`** or **`Developer Tools`**.
2. **Support Contact Info:**
   - Support URL: `https://github.com/Arunkumar-Anbazhagan/Nooka/issues` (or your personal support link).
   - Support email: Your email address.
3. **Privacy Policy URL (MANDATORY):**
   - Provide a public URL to your Privacy Policy.
   - *Option A:* Host `documents/PRIVACY_POLICY.html` on GitHub Pages (e.g., `https://<your-username>.github.io/Nooka/privacy`).
   - *Option B:* Link directly to `documents/PRIVACY_POLICY.md` on GitHub:
     `https://github.com/Arunkumar-Anbazhagan/Nooka/blob/master/documents/PRIVACY_POLICY.md`
4. Click **Save** (or proceed to next section).

---

## Step 4: Fill in "Store Listings"

1. Click on **English (United States)** (or add language).
2. **Product name:**
   - Paste: `Nooka — Bookmark Manager`
3. **Summary / Short description:**
   - Copy from [`STORE_LISTING.md`](./STORE_LISTING.md):
     > *Privacy-first bookmark manager inspired by Raindrop.io. Organize links with nested collections, tags, and automation rules, with private GitHub Gist sync and offline vault.*
4. **Detailed description:**
   - Copy the formatted markdown from Section 3 of [`STORE_LISTING.md`](./STORE_LISTING.md) and paste it into the description box.
5. **Search terms:**
   - Paste the comma-separated keywords from Section 4 of [`STORE_LISTING.md`](./STORE_LISTING.md).

---

## Step 5: Upload Store Visual Assets

In the **Store assets** section of the listing:

1. **Store Logo:**
   - Upload **`documents/assets/store-logo-300x300.png`** (300 × 300 px).
2. **Small Promotional Tile:**
   - Upload **`documents/assets/promo-tile-440x280.png`** (440 × 280 px).
3. **Extension Icon:**
   - Upload **`documents/assets/store-icon-128x128.png`** (128 × 128 px).
4. **Screenshots (1280 × 800 px):**
   - Capture 2–5 screenshots of Nooka using the ideas in [`ASSET_SPECIFICATIONS.md`](./ASSET_SPECIFICATIONS.md) (e.g. Manager grid, Ctrl+K search modal, Quick-save popup).
   - Upload your PNG/JPEG screenshots.

---

## Step 6: Pricing and Availability

1. **Visibility:** Public (anyone can search and install).
2. **Markets:** All markets (worldwide distribution).
3. **Price:** Free.

---

## Step 7: Notes for Certification (CRITICAL FOR FIRST-TRY APPROVAL)

Reviewers at Microsoft will test your extension against their certification criteria.
To prevent certification delays or false-positive permission inquiries:

1. Locate the **Notes for certification** text box (usually on the final review/submit step).
2. Open [`PERMISSIONS_JUSTIFICATION_AND_REVIEWER_NOTES.md`](./PERMISSIONS_JUSTIFICATION_AND_REVIEWER_NOTES.md).
3. Copy the entire template from **Section 1 ("Notes for Certification")** and paste it directly into the box.
   - It explains how reviewers can test Nooka offline with no credentials.
   - It explains how the optional GitHub Gist cloud sync functions.
   - It explicitly justifies every permission: `storage`, `activeTab`, `tabs`, `contextMenus`, and `*://api.github.com/*`.

---

## Step 8: Submit for Certification

1. Click **Submit**.
2. Status will update to: **In review** (Certification in progress).
3. **Review Timeline:**
   - Microsoft Edge Add-ons reviews typically take between **24 to 72 hours** (1 to 3 business days).
   - You will receive an automated email once Nooka is approved and published.
   - Once published, your extension will be live on `https://microsoftedge.microsoft.com/addons/detail/...`.

---

## How to Package Future Updates

Whenever you make future updates to Nooka:
1. Increment `"version": "1.0.1"` in both `package.json` and `public/manifest.json`.
2. Build the project:
   ```powershell
   npm run build
   ```
3. Re-create the zip package:
   ```powershell
   Compress-Archive -Path dist\* -DestinationPath documents\nooka-edge-addon-v1.0.1.zip -Force
   ```
4. In Microsoft Partner Center, click **Update** on your published extension and upload the new zip!
