import { Bookmark, GistData } from '@/types';
import { escapeXml, generateId, getFaviconFallback, matchesBookmarkSearch, normalizeUrl } from '@/lib/utils';
import { fetchGistContent, updateGistContent } from '@/lib/github';
import { applyRules, extractDomain } from '@/lib/rulesEngine';
import { evaluateSync } from '@/lib/syncEngine';

// Setup Context Menus on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'nooka_save_page',
      title: 'Save page to Nooka',
      contexts: ['page'],
    });

    chrome.contextMenus.create({
      id: 'nooka_save_link',
      title: 'Save link to Nooka',
      contexts: ['link'],
    });
  });
});

function showBadge(tabId: number | undefined, text: string, color: string) {
  if (!tabId) return;
  chrome.action.setBadgeText({ text, tabId });
  chrome.action.setBadgeBackgroundColor({ color, tabId });
  setTimeout(() => {
    chrome.action.setBadgeText({ text: '', tabId });
  }, 2200);
}

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  let url = '';
  let title = '';
  let favicon = '';

  if (info.menuItemId === 'nooka_save_page') {
    url = info.pageUrl || tab?.url || '';
    title = tab?.title || url;
    favicon = tab?.favIconUrl || getFaviconFallback(url);
  } else if (info.menuItemId === 'nooka_save_link') {
    url = info.linkUrl || '';
    title = info.selectionText || url;
    favicon = getFaviconFallback(url);
  }

  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    return;
  }

  chrome.storage.local.get(
    ['nooka_data', 'nooka_token', 'nooka_gist_id', 'nooka_remote_etag', 'nooka_last_updated'],
    async (res) => {
      const existingData: GistData = res.nooka_data || {
        version: 1,
        app: 'Nooka',
        last_updated: new Date().toISOString(),
        collections: [],
        bookmarks: [],
        tags: [],
        rules: [],
        settings: {},
      };

      const normalizedTarget = normalizeUrl(url);
      const duplicate = (existingData.bookmarks || []).find(
        (b) => !b.isTrash && normalizeUrl(b.url) === normalizedTarget
      );

      if (duplicate) {
        showBadge(tab?.id, '•', '#0ea5e9');
        return;
      }

      const rules = existingData.rules || [];
      const rulesResult = applyRules(
        {
          url,
          title: title.trim() || url,
          domain: extractDomain(url),
        },
        rules
      );

      const now = new Date().toISOString();
      const newBookmark: Bookmark = {
        id: generateId(),
        url,
        title: title.trim() || url,
        description: '',
        favicon,
        collectionId: rulesResult.finalCollectionId,
        tags: rulesResult.finalTags,
        isFavorite: false,
        isTrash: false,
        created_at: now,
        updated_at: now,
      };

      const existingTagNames = new Set((existingData.tags || []).map((t) => t.name.toLowerCase()));
      const updatedTags = [...(existingData.tags || [])];
      for (const t of newBookmark.tags) {
        if (!existingTagNames.has(t.toLowerCase())) {
          updatedTags.push({ id: generateId(), name: t });
          existingTagNames.add(t.toLowerCase());
        }
      }

      const updatedData: GistData = {
        ...existingData,
        bookmarks: [newBookmark, ...(existingData.bookmarks || [])],
        tags: updatedTags,
        last_updated: now,
      };

      await chrome.storage.local.set({ nooka_data: updatedData, nooka_has_unsynced: true });
      showBadge(tab?.id, '✓', '#10b981');

      // ETag-aware sync to GitHub if authenticated
      if (res.nooka_token && res.nooka_gist_id) {
        try {
          const remote = await fetchGistContent(res.nooka_token, res.nooka_gist_id);
          const localEtag = res.nooka_remote_etag as string | undefined;
          let payloadToPush = updatedData;

          if (localEtag && remote.etag && localEtag !== remote.etag) {
            const evalRes = evaluateSync({
              localData: updatedData,
              remoteData: remote.data,
              lastSyncedAt: (res.nooka_last_updated as string) || null,
              localDeviceId: 'background',
            });
            if (evalRes.conflicts.length > 0) {
              // Defer conflict resolution to UI
              return;
            }
            payloadToPush = evalRes.autoMergedData;
          }

          const pushRes = await updateGistContent(res.nooka_token, res.nooka_gist_id, payloadToPush);
          await chrome.storage.local.set({
            nooka_data: { ...payloadToPush, last_updated: pushRes.updated_at },
            nooka_remote_etag: pushRes.etag,
            nooka_last_updated: pushRes.updated_at,
            nooka_has_unsynced: false,
          });
        } catch (err) {
          console.error('Background Gist sync failed (queued locally):', err);
        }
      }
    }
  );
});

// Omnibox quick-search ("nk <query>")
if (chrome.omnibox) {
  chrome.omnibox.setDefaultSuggestion({
    description: 'Search Nooka bookmarks: <match>%s</match>',
  });

  chrome.omnibox.onInputChanged.addListener((text, suggest) => {
    chrome.storage.local.get(['nooka_data'], (res) => {
      const data = res.nooka_data as GistData | undefined;
      const bookmarks = (data?.bookmarks || []).filter((b) => !b.isTrash);
      const q = text.trim();

      const matches = bookmarks
        .filter((b) => (!q ? true : matchesBookmarkSearch(b, q)))
        .slice(0, 6);

      const seenUrls = new Set<string>();
      const suggestions: chrome.omnibox.SuggestResult[] = [];
      for (const b of matches) {
        if (!b.url || seenUrls.has(b.url)) continue;
        seenUrls.add(b.url);
        suggestions.push({
          content: b.url,
          description: `${escapeXml(b.title || b.url)} <dim>—</dim> <url>${escapeXml(b.url)}</url>`,
        });
      }

      suggest(suggestions);
    });
  });

  chrome.omnibox.onInputEntered.addListener((text, disposition) => {
    const isUrl = text.startsWith('http://') || text.startsWith('https://');
    const targetUrl = isUrl ? text : chrome.runtime.getURL('manager.html');

    if (disposition === 'currentTab') {
      chrome.tabs.update({ url: targetUrl });
    } else {
      chrome.tabs.create({ url: targetUrl });
    }
  });
}
