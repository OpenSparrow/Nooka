import React, { useEffect, useState } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Bookmark as BookmarkType, Collection } from '@/types';
import { getFaviconFallback, formatUrl } from '@/lib/utils';
import {
  Bookmark,
  Star,
  Folder,
  Tag as TagIcon,
  Check,
  ExternalLink,
  Plus,
  Search,
  Settings,
  RefreshCw,
  LogOut,
  Sparkles,
  ArrowUpRight
} from 'lucide-react';

export function PopupApp() {
  const {
    init,
    isInitialized,
    isAuthenticated,
    user,
    bookmarks,
    collections,
    tags: availableTags,
    addBookmark,
    updateBookmark,
    deleteBookmark,
    syncStatus,
    syncWithGist,
    loginWithToken,
  } = useBookmarkStore();

  // Active tab state
  const [currentTab, setCurrentTab] = useState<{ url: string; title: string; favicon: string } | null>(null);
  const [existingBookmark, setExistingBookmark] = useState<BookmarkType | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [collectionId, setCollectionId] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  // Quick search mode
  const [searchQuery, setSearchQuery] = useState('');

  // Login form
  const [tokenInput, setTokenInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    init();

    // Query active browser tab
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs[0];
        if (tab && tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
          const favicon = tab.favIconUrl || getFaviconFallback(tab.url);
          setCurrentTab({
            url: tab.url,
            title: tab.title || tab.url,
            favicon,
          });
          setTitle(tab.title || tab.url);
        }
      });
    } else {
      // Dev mode fallback
      setCurrentTab({
        url: 'https://raindrop.io',
        title: 'Raindrop.io — All-in-one bookmark manager',
        favicon: 'https://raindrop.io/favicon.ico',
      });
      setTitle('Raindrop.io — All-in-one bookmark manager');
    }
  }, [init]);

  // Check if active tab is already saved
  useEffect(() => {
    if (currentTab && bookmarks.length > 0) {
      const match = bookmarks.find(
        (b) => !b.isTrash && b.url.toLowerCase() === currentTab.url.toLowerCase()
      );
      if (match) {
        setExistingBookmark(match);
        setTitle(match.title);
        setCollectionId(match.collectionId || '');
        setTags(match.tags || []);
        setIsFavorite(match.isFavorite);
        setIsSaved(true);
      } else {
        setExistingBookmark(null);
        setIsSaved(false);
      }
    }
  }, [currentTab, bookmarks]);

  const openManagerTab = () => {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.create({ url: chrome.runtime.getURL('manager.html') });
    } else {
      window.open('/manager.html', '_blank');
    }
  };

  const handleSave = async () => {
    if (!currentTab) return;

    if (existingBookmark) {
      await updateBookmark(existingBookmark.id, {
        title: title.trim() || currentTab.url,
        collectionId: collectionId || null,
        tags,
        isFavorite,
      });
    } else {
      await addBookmark({
        url: currentTab.url,
        title: title.trim() || currentTab.url,
        description: '',
        favicon: currentTab.favicon,
        collectionId: collectionId || null,
        tags,
        isFavorite,
      });
    }

    setIsSaved(true);
  };

  const handleRemove = async () => {
    if (existingBookmark) {
      await deleteBookmark(existingBookmark.id);
      setIsSaved(false);
      setExistingBookmark(null);
    }
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const clean = tagInput.trim().replace(/^#/, '').toLowerCase();
      if (clean && !tags.includes(clean)) {
        setTags([...tags, clean]);
        setTagInput('');
      }
    }
  };

  const handleTokenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setIsLoggingIn(true);
    setLoginError('');

    const res = await loginWithToken(tokenInput.trim());
    setIsLoggingIn(false);
    if (!res.success) {
      setLoginError(res.error || 'Failed to authenticate');
    }
  };

  // Filtered search results
  const searchResults = searchQuery.trim()
    ? bookmarks
        .filter(
          (b) =>
            !b.isTrash &&
            (b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
              b.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
              b.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())))
        )
        .slice(0, 5)
    : [];

  return (
    <div className="w-[380px] min-h-[460px] max-h-[580px] flex flex-col bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs">
      {/* Top Navigation Bar */}
      <header className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/90">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-sky-500 flex items-center justify-center text-white shadow-xs">
            <Bookmark size={14} className="fill-white" />
          </div>
          <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-white">
            Nooka
          </span>
          <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-300 font-medium">
            Gist
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => syncWithGist(true)}
            disabled={syncStatus === 'syncing'}
            title="Sync with GitHub Gist"
            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <RefreshCw
              size={14}
              className={syncStatus === 'syncing' ? 'animate-spin text-sky-500' : ''}
            />
          </button>

          <button
            onClick={openManagerTab}
            title="Open Dashboard"
            className="flex items-center gap-1 px-2 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded-md text-[11px] font-medium shadow-xs"
          >
            <span>Dashboard</span>
            <ArrowUpRight size={12} />
          </button>
        </div>
      </header>

      {/* Quick Search */}
      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved bookmarks..."
            className="w-full bg-slate-100 dark:bg-slate-800/80 text-xs pl-8 pr-6 py-1.5 rounded-lg border border-transparent focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Search results overlay if searching */}
      {searchQuery.trim() ? (
        <div className="flex-1 p-3 overflow-y-auto space-y-1.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider mb-1">
            Search Results
          </p>
          {searchResults.length === 0 ? (
            <p className="text-slate-400 italic py-4 text-center">No bookmarks found</p>
          ) : (
            searchResults.map((bm) => (
              <a
                key={bm.id}
                href={bm.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 p-2 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <img
                  src={bm.favicon || getFaviconFallback(bm.url)}
                  alt=""
                  className="w-4 h-4 rounded object-contain flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {bm.title}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">{formatUrl(bm.url)}</p>
                </div>
                <ExternalLink size={12} className="text-slate-400" />
              </a>
            ))
          )}
        </div>
      ) : !isAuthenticated ? (
        /* Login Form for extension */
        <div className="flex-1 p-5 flex flex-col justify-center space-y-4">
          <div className="text-center space-y-1">
            <div className="w-10 h-10 rounded-xl bg-sky-500 text-white flex items-center justify-center mx-auto mb-2 shadow-sm">
              <Bookmark size={20} className="fill-white" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Connect to GitHub Gist
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
              Enter a GitHub Personal Access Token with <code className="font-mono text-sky-500">gist</code> scope to enable private sync.
            </p>
          </div>

          <form onSubmit={handleTokenLogin} className="space-y-3">
            {loginError && (
              <div className="p-2 rounded bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-[11px]">
                {loginError}
              </div>
            )}
            <div>
              <input
                type="password"
                required
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isLoggingIn || !tokenInput}
              className="w-full py-2 bg-sky-600 hover:bg-sky-500 text-white font-medium rounded-lg text-xs shadow-xs transition-all disabled:opacity-50"
            >
              {isLoggingIn ? 'Connecting...' : 'Connect GitHub Gist'}
            </button>
            <p className="text-[10px] text-slate-400 text-center">
              Token is saved locally in extension storage and never shared.
            </p>
          </form>
        </div>
      ) : (
        /* Main Quick Save View */
        <div className="flex-1 p-3.5 space-y-3.5 overflow-y-auto">
          {currentTab ? (
            <>
              {/* Active Tab Preview */}
              <div className="p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-start gap-2.5">
                <img
                  src={currentTab.favicon}
                  alt=""
                  className="w-5 h-5 rounded object-contain flex-shrink-0 mt-0.5"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = getFaviconFallback(currentTab.url);
                  }}
                />
                <div className="min-w-0 flex-1">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-transparent font-medium text-slate-900 dark:text-slate-100 text-xs border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-sky-500 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                    {formatUrl(currentTab.url)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsFavorite(!isFavorite)}
                  className="p-1 text-slate-300 hover:text-amber-500 dark:text-slate-600 dark:hover:text-amber-400"
                  title={isFavorite ? 'Favorited' : 'Add to favorites'}
                >
                  <Star
                    size={16}
                    className={isFavorite ? 'text-amber-500 fill-amber-500' : ''}
                  />
                </button>
              </div>

              {/* Collection Selection */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                  <Folder size={12} />
                  <span>Folder / Collection</span>
                </label>
                <select
                  value={collectionId}
                  onChange={(e) => setCollectionId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">Unsorted</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parentId ? '— ' : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tags Input */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                  <TagIcon size={12} />
                  <span>Tags (press Enter)</span>
                </label>
                <div className="p-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg flex flex-wrap gap-1 min-h-[34px]">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300"
                    >
                      #{t}
                      <button
                        type="button"
                        onClick={() => setTags(tags.filter((x) => x !== t))}
                        className="hover:text-red-500"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleAddTag}
                    placeholder={tags.length === 0 ? 'tools, web' : ''}
                    className="bg-transparent text-[11px] text-slate-900 dark:text-slate-100 focus:outline-none flex-1 min-w-[60px]"
                  />
                </div>

                {/* Suggestions */}
                {availableTags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {availableTags
                      .filter((t) => !tags.includes(t.name.toLowerCase()))
                      .slice(0, 4)
                      .map((t) => (
                        <button
                          type="button"
                          key={t.id}
                          onClick={() => setTags([...tags, t.name.toLowerCase()])}
                          className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-sky-500"
                        >
                          +{t.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className={`flex-1 py-2 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all ${
                    isSaved
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-sky-600 hover:bg-sky-500 text-white'
                  }`}
                >
                  {isSaved ? <Check size={14} /> : <Plus size={14} />}
                  <span>{isSaved ? 'Bookmark Saved' : 'Save to Nooka'}</span>
                </button>

                {existingBookmark && (
                  <button
                    type="button"
                    onClick={handleRemove}
                    className="px-3 py-2 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg border border-red-200 dark:border-red-900/50"
                  >
                    Delete
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-slate-400">
              <p>No active web page detected</p>
            </div>
          )}
        </div>
      )}

      {/* Footer Bar */}
      <footer className="px-3.5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between text-[11px] text-slate-400">
        {user ? (
          <span>@{user.login}</span>
        ) : (
          <span>Offline mode</span>
        )}

        <button
          onClick={openManagerTab}
          className="hover:text-sky-500 underline"
        >
          Full View
        </button>
      </footer>
    </div>
  );
}
