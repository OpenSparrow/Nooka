# Privacy Policy for Nooka — Bookmark Manager

**Effective Date:** September 29, 2026  
**Last Updated:** September 29, 2026  

Thank you for choosing **Nooka — Bookmark Manager** ("Nooka", "we", "our", or "the Extension"). Your privacy and data sovereignty are our highest priorities. Nooka is designed with an **offline-first, zero-telemetry, user-owned architecture**. We do not operate proprietary tracking servers, we do not collect personal analytics, and we never sell, monetize, or transmit your data to third parties.

---

## 1. Overview of Data Architecture

Nooka is an open-source, privacy-first bookmark manager.
- **Your bookmarks belong exclusively to you.**
- **No intermediary servers:** All bookmark creation, categorization, search indexing, and filtering occur locally inside your browser.
- **Direct GitHub Gist Sync:** If you enable cloud sync, Nooka communicates directly from your browser to GitHub's official API (`https://api.github.com`) using your own GitHub Personal Access Token (PAT). Your data is saved into a secret (private) GitHub Gist hosted on your own GitHub account.

---

## 2. Information We Collect and Process

### A. Bookmarks, Collections, and Tags
- **What is processed:** URLs, webpage titles, descriptions, favicons, tags, folder hierarchies (collections), and bookmark automation rules.
- **Where it is stored:** Locally in your browser's `chrome.storage.local` and IndexedDB databases.
- **Who has access:** Only you. We have no access to your saved links or browsing habits.

### B. GitHub Credentials (Optional)
- **What is processed:** Your GitHub Personal Access Token (PAT) with `gist` scope.
- **Where it is stored:** Securely inside your browser's private local storage (`chrome.storage.local`).
- **How it is used:** Solely to authenticate HTTPS requests directly to `https://api.github.com/gists` to upload and download your private bookmark backup file (`Nooka-Bookmarks`). It is never transmitted to any third-party server or developer endpoint.

### C. Analytics and Telemetry
- **We collect zero analytics.** There are no Google Analytics, PostHog, Mixpanel, Sentry, or tracking pixels bundled in Nooka.
- No user behavior, search queries, IP addresses, or device identifiers are recorded or sent anywhere.

---

## 3. Browser Permissions and Why They Are Required

Nooka adheres strictly to the Principle of Least Privilege:

| Permission | Purpose |
| :--- | :--- |
| `storage` | Required to cache your bookmarks, collections, tags, settings, and sync timestamps locally in browser storage so the extension works offline and opens instantly. |
| `activeTab` | Required when you open the Nooka popup or use the shortcut to read the current tab's URL and title for the "Save Bookmark" card. |
| `tabs` | Required to detect the active tab when saving bookmarks, retrieve the website's favicon, and open the full-screen Nooka Manager dashboard in a new tab. |
| `contextMenus` | Allows you to right-click on links or any webpage and select "Save to Nooka" directly from the context menu. |
| `*://api.github.com/*` | Required solely to sync your bookmarks directly with your private GitHub Gist via GitHub's official REST API. |

---

## 4. Third-Party Services

- **GitHub API (`api.github.com`):** Only engaged if you actively choose to connect your GitHub account. All interactions are governed by [GitHub's Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-privacy-statement).
- **Google Favicon Service (`google.com/s2/favicons`):** If a webpage does not specify an explicit favicon in its HTML headers, Nooka uses the public Google Favicon service to display a website icon. No personal identifier is attached to these icon image requests.

---

## 5. Data Retention, Portability, and Deletion

You have complete control over your data at all times:
- **Export Data:** You can export your entire vault as JSON or Netscape HTML (compatible with Chrome, Edge, Firefox, Safari, and Raindrop.io) anytime from **Settings > Import / Export**.
- **Clear Vault:** You can selectively or completely delete all local bookmarks, collections, and tags from **Settings > Account & Sync > Clear Vault**.
- **Disconnect & Delete Token:** You can log out anytime to purge your GitHub Personal Access Token and local credentials immediately.
- **Uninstall:** Removing Nooka from your browser immediately purges all extension-associated local storage from your device.

---

## 6. Children's Privacy

Nooka does not knowingly collect or solicit any personal information from children under the age of 13.

---

## 7. Changes to This Privacy Policy

If we update this Privacy Policy, the revised version will be published with an updated "Last Updated" date. Because Nooka does not collect email addresses, please review this document periodically or check our repository release notes.

---

## 8. Contact Us

If you have questions, feedback, or concerns regarding this Privacy Policy or Nooka's privacy practices, please contact us:
- **GitHub Repository & Issues:** https://github.com/Arunkumar-Anbazhagan/Nooka
- **Email:** support@nooka.local (or your developer contact email)
