import React, { useEffect, useState } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Bookmark as BookmarkType } from '@/types';
import { getFaviconFallback, formatUrl } from '@/lib/utils';
import { applyRules, extractDomain } from '@/lib/rulesEngine';
import {
  Bookmark,
  Star,
  Folder,
  Tag as TagIcon,
  Check,
  ExternalLink,
  Plus,
  Search,
  RefreshCw,
  ArrowUpRight,
  Sparkles,
  Layers
} from 'lucide-react';

export function PopupApp() {
  const {
    init,
    isAuthenticated,
    user,
    bookmarks,
    collections,
    tags: availableTags,
    rules,
    addBookmark,
    updateBookmark,
    deleteBookmark,
    syncStatus,
    syncWithGist,
    loginWithToken,
  } = useBookmarkStore();

  const [currentTab, setCurrentTab] = useState<{ url: string; title: string; favicon: string } | null>(null);
  const [existingBookmark, setExistingBookmark] = useState<BookmarkType | null>(null);

  const [title, setTitle] = useState('');
  const [collectionId, setCollectionId] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');

  const [tokenInput, setTokenInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    init();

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
      setCurrentTab({
        url: 'https://raindrop.io',
        title: 'Raindrop.io — All-in-one bookmark manager',
        favicon: 'https://raindrop.io/favicon.ico',
      });
      setTitle('Raindrop.io — All-in-one bookmark manager');
    }
  }, [init]);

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
        const rulesResult = applyRules(
          {
            url: currentTab.url,
            title: currentTab.title || currentTab.url,
            domain: extractDomain(currentTab.url),
          },
          rules
        );
        setCollectionId(rulesResult.finalCollectionId || '');
        setTags(rulesResult.finalTags || []);
      }
    } else if (currentTab) {
      // No existing bookmarks loaded yet or empty vault, check rules
      const rulesResult = applyRules(
        {
          url: currentTab.url,
          title: currentTab.title || currentTab.url,
          domain: extractDomain(currentTab.url),
        },
        rules
      );
      setCollectionId(rulesResult.finalCollectionId || '');
      setTags(rulesResult.finalTags || []);
    }
  }, [currentTab, bookmarks, rules]);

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
    <div className="relative w-[380px] min-h-[470px] max-h-[580px] flex flex-col bg-slate-50/90 dark:bg-slate-950/90 text-slate-800 dark:text-slate-100 text-xs overflow-hidden">
      {/* Subtle glass background glow orbs */}
      <div className="absolute -top-10 -right-10 w-36 h-36 bg-sky-400/20 dark:bg-sky-500/15 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute -bottom-10 -left-10 w-36 h-36 bg-indigo-400/20 dark:bg-indigo-500/15 rounded-full blur-2xl pointer-events-none" />

      {/* Frosted Glass Header */}
      <header className="relative z-10 px-4 py-3 border-b border-white/40 dark:border-white/10 glass-panel flex items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-md shadow-sky-500/25 ring-1 ring-white/30">
            <Bookmark size={15} className="fill-white" />
          </div>
          <div>
            <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-white block leading-none">
              Nooka
            </span>
            <span className="text-[10px] text-sky-600 dark:text-sky-400 font-medium">
              Gist Glass
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => syncWithGist(true)}
            disabled={syncStatus === 'syncing'}
            title="Sync with GitHub Gist"
            className="p-1.5 rounded-lg glass-pill text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
          >
            <RefreshCw
              size={13}
              className={syncStatus === 'syncing' ? 'animate-spin text-sky-500' : ''}
            />
          </button>

          <button
            onClick={openManagerTab}
            title="Open Full Dashboard"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-medium text-[11px] shadow-sm shadow-sky-500/20 transition-all"
          >
            <span>Dashboard</span>
            <ArrowUpRight size={12} />
          </button>
        </div>
      </header>

      {/* Quick Search Bar */}
      <div className="relative z-10 px-3.5 py-2.5 border-b border-white/30 dark:border-white/5 bg-white/30 dark:bg-slate-900/30 backdrop-blur-md">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bookmarks in your Gist..."
            className="w-full glass-input text-xs pl-8 pr-7 py-1.5 rounded-xl transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Search results overlay */}
      {searchQuery.trim() ? (
        <div className="relative z-10 flex-1 p-3.5 overflow-y-auto space-y-2">
          <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
            Matching Bookmarks
          </p>
          {searchResults.length === 0 ? (
            <div className="glass-card p-6 rounded-2xl text-center text-slate-400 italic">
              No matching bookmarks found
            </div>
          ) : (
            searchResults.map((bm) => (
              <a
                key={bm.id}
                href={bm.url}
                target="_blank"
                rel="noreferrer"
                className="glass-card glass-card-hover flex items-center gap-2.5 p-2.5 rounded-xl transition-all"
              >
                <img
                  src={bm.favicon || getFaviconFallback(bm.url)}
                  alt=""
                  className="w-4 h-4 rounded-md object-contain flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {bm.title}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">{formatUrl(bm.url)}</p>
                </div>
                <ExternalLink size={12} className="text-slate-400 flex-shrink-0" />
              </a>
            ))
          )}
        </div>
      ) : !isAuthenticated ? (
        /* Glass Login Form */
        <div className="relative z-10 flex-1 p-5 flex flex-col justify-center space-y-4">
          <div className="glass-card p-5 rounded-2xl text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-white flex items-center justify-center mx-auto shadow-md shadow-sky-500/30">
              <Sparkles size={20} />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Connect GitHub Gist
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Sync bookmarks to your personal private Gist using a Personal Access Token with <code className="text-sky-500 font-mono">gist</code> scope.
              </p>
            </div>

            <form onSubmit={handleTokenLogin} className="space-y-3 pt-1">
              {loginError && (
                <div className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-[11px]">
                  {loginError}
                </div>
              )}
              <input
                type="password"
                required
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                className="w-full glass-input text-xs px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={isLoggingIn || !tokenInput}
                className="w-full py-2.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs shadow-md shadow-sky-500/25 transition-all disabled:opacity-50"
              >
                {isLoggingIn ? 'Connecting...' : 'Connect to Gist'}
              </button>
            </form>
          </div>
        </div>
      ) : (
        /* Main Glass Quick Save View */
        <div className="relative z-10 flex-1 p-3.5 space-y-3 overflow-y-auto">
          {currentTab ? (
            <>
              {/* Active Tab Glass Preview Card */}
              <div className="glass-card p-3 rounded-2xl flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/80 dark:bg-slate-800/80 p-1.5 flex items-center justify-center flex-shrink-0 shadow-xs border border-white/50 dark:border-white/10 mt-0.5">
                  <img
                    src={currentTab.favicon}
                    alt=""
                    className="w-5 h-5 object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = getFaviconFallback(currentTab.url);
                    }}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-transparent font-semibold text-slate-900 dark:text-slate-100 text-xs border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-sky-500 focus:outline-none transition-colors"
                  />
                  <p className="text-[10px] text-slate-400 truncate mt-0.5 font-medium">
                    {formatUrl(currentTab.url)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsFavorite(!isFavorite)}
                  className="p-1.5 rounded-xl glass-pill text-slate-300 hover:text-amber-500 dark:text-slate-600 dark:hover:text-amber-400 transition-colors"
                  title={isFavorite ? 'Favorited' : 'Add to favorites'}
                >
                  <Star
                    size={15}
                    className={isFavorite ? 'text-amber-500 fill-amber-500' : ''}
                  />
                </button>
              </div>

              {/* Collection Selection */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <Folder size={12} className="text-sky-500" />
                  <span>Collection</span>
                </label>
                <select
                  value={collectionId}
                  onChange={(e) => setCollectionId(e.target.value)}
                  className="w-full glass-input text-xs px-3 py-2 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none"
                >
                  <option value="" className="dark:bg-slate-900">Unsorted</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id} className="dark:bg-slate-900">
                      {c.parentId ? '— ' : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tags Input */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <TagIcon size={12} className="text-indigo-500" />
                  <span>Tags</span>
                </label>
                <div className="glass-input p-2 rounded-xl flex flex-wrap gap-1.5 min-h-[38px]">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/20 font-medium"
                    >
                      #{t}
                      <button
                        type="button"
                        onClick={() => setTags(tags.filter((x) => x !== t))}
                        className="hover:text-red-500 ml-0.5"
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
                    placeholder={tags.length === 0 ? 'Type tag and press Enter...' : ''}
                    className="bg-transparent text-[11px] text-slate-900 dark:text-slate-100 focus:outline-none flex-1 min-w-[70px]"
                  />
                </div>

                {/* Suggestions */}
                {availableTags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {availableTags
                      .filter((t) => !tags.includes(t.name.toLowerCase()))
                      .slice(0, 4)
                      .map((t) => (
                        <button
                          type="button"
                          key={t.id}
                          onClick={() => setTags([...tags, t.name.toLowerCase()])}
                          className="text-[10px] px-2 py-0.5 rounded-lg glass-pill text-slate-500 dark:text-slate-400 hover:text-sky-500"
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
                  className={`flex-1 py-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all ${
                    isSaved
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-500/25'
                      : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-sky-500/25'
                  }`}
                >
                  {isSaved ? <Check size={14} /> : <Plus size={14} />}
                  <span>{isSaved ? 'Bookmark Saved' : 'Save to Nooka'}</span>
                </button>

                {existingBookmark && (
                  <button
                    type="button"
                    onClick={handleRemove}
                    className="px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-500/10 rounded-xl glass-pill border-red-500/20"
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

      {/* Glass Footer */}
      <footer className="relative z-10 px-4 py-2.5 border-t border-white/40 dark:border-white/10 glass-panel flex items-center justify-between text-[11px] text-slate-400">
        {user ? (
          <span className="truncate max-w-[180px]">Signed in as @{user.login}</span>
        ) : (
          <span>Local offline mode</span>
        )}

        <button
          onClick={openManagerTab}
          className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
        >
          Open Dashboard →
        </button>
      </footer>
    </div>
  );
}
