import { Bookmark, GistData } from '@/types';
import { generateId, getFaviconFallback } from '@/lib/utils';
import { updateGistContent } from '@/lib/github';

// Setup Context Menus on installation
chrome.runtime.onInstalled.addListener(() => {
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

  // Load existing data from storage
  chrome.storage.local.get(['nooka_data', 'nooka_token', 'nooka_gist_id'], async (res) => {
    const existingData: GistData = res.nooka_data || {
      version: 1,
      app: 'Nooka',
      last_updated: new Date().toISOString(),
      collections: [],
      bookmarks: [],
      tags: [],
      settings: {},
    };

    const newBookmark: Bookmark = {
      id: generateId(),
      url,
      title: title.trim() || url,
      description: '',
      favicon,
      collectionId: null,
      tags: [],
      isFavorite: false,
      isTrash: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const updatedData: GistData = {
      ...existingData,
      bookmarks: [newBookmark, ...(existingData.bookmarks || [])],
      last_updated: new Date().toISOString(),
    };

    // Save locally
    chrome.storage.local.set({ nooka_data: updatedData });

    // Show badge
    if (tab?.id) {
      chrome.action.setBadgeText({ text: '✓', tabId: tab.id });
      chrome.action.setBadgeBackgroundColor({ color: '#10b981', tabId: tab.id });
      setTimeout(() => {
        chrome.action.setBadgeText({ text: '', tabId: tab.id });
      }, 2000);
    }

    // Sync to GitHub if token exists
    if (res.nooka_token && res.nooka_gist_id) {
      try {
        await updateGistContent(res.nooka_token, res.nooka_gist_id, updatedData);
      } catch (err) {
        console.error('Background Gist sync failed:', err);
      }
    }
  });
});
