import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Bookmark as BookmarkType, BookmarkRule } from '@/types';
import { getFaviconFallback, formatUrl, matchesBookmarkSearch, normalizeUrl } from '@/lib/utils';
import { applyRules, extractDomain } from '@/lib/rulesEngine';
import { ThemeHandler } from '@/components/layout/ThemeHandler';
import { ConflictResolutionModal } from '@/components/sync/ConflictResolutionModal';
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
  Zap,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Clock,
  Trash2,
  X,
  Layers,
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
    addCollection,
    updateBookmark,
    deleteBookmark,
    syncStatus,
    syncWithGist,
    loginWithToken,
  } = useBookmarkStore();

  const [currentTab, setCurrentTab] = useState<{ url: string; title: string; favicon: string } | null>(null);
  const [existingBookmark, setExistingBookmark] = useState<BookmarkType | null>(null);

  // Active page save form state
  const [title, setTitle] = useState('');
  const [collectionId, setCollectionId] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [matchedRules, setMatchedRules] = useState<BookmarkRule[]>([]);

  // UI accordion & toast state
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [showSavedToast, setShowSavedToast] = useState(false);
  const [sessionToast, setSessionToast] = useState<string | null>(null);
  const [isSavingSession, setIsSavingSession] = useState(false);

  // Command palette search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Auth form state
  const [showAuthForm, setShowAuthForm] = useState(false);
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
      // Development mock
      setCurrentTab({
        url: 'https://news.ycombinator.com',
        title: 'Hacker News — Technology & Startup Discussions',
        favicon: 'https://news.ycombinator.com/favicon.ico',
      });
      setTitle('Hacker News — Technology & Startup Discussions');
    }
  }, [init]);

  // Synchronize active tab status with vault & rules
  useEffect(() => {
    if (currentTab && bookmarks.length > 0) {
      const targetNorm = normalizeUrl(currentTab.url);
      const match = bookmarks.find(
        (b) => !b.isTrash && normalizeUrl(b.url) === targetNorm
      );
      if (match) {
        setExistingBookmark(match);
        setTitle(match.title);
        setCollectionId(match.collectionId || '');
        setTags(match.tags || []);
        setIsFavorite(match.isFavorite);
        setIsSaved(true);
        setMatchedRules([]);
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
        setMatchedRules(rulesResult.matchedRules || []);
      }
    } else if (currentTab) {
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
      setMatchedRules(rulesResult.matchedRules || []);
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
    setShowSavedToast(true);
    setTimeout(() => {
      setShowSavedToast(false);
    }, 2400);
  };

  const handleRemove = async () => {
    if (existingBookmark) {
      await deleteBookmark(existingBookmark.id);
      setIsSaved(false);
      setExistingBookmark(null);
    }
  };

  const handleSaveAllTabs = async () => {
    if (isSavingSession) return;
    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) return;

    setIsSavingSession(true);
    try {
      const tabs = await new Promise<chrome.tabs.Tab[]>((resolve) => {
        chrome.tabs.query({ currentWindow: true }, resolve);
      });
      const validTabs = tabs.filter(
        (t) => t.url && (t.url.startsWith('http://') || t.url.startsWith('https://'))
      );
      if (validTabs.length === 0) {
        setSessionToast('No web tabs to save');
        setTimeout(() => setSessionToast(null), 2400);
        return;
      }

      const existingNorms = new Set(
        bookmarks.filter((b) => !b.isTrash).map((b) => normalizeUrl(b.url))
      );
      const uniqueTabs = validTabs.filter((t) => {
        const norm = normalizeUrl(t.url!);
        if (existingNorms.has(norm)) return false;
        existingNorms.add(norm);
        return true;
      });

      if (uniqueTabs.length === 0) {
        setSessionToast('All open tabs are already saved');
        setTimeout(() => setSessionToast(null), 2400);
        return;
      }

      const label = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date());
      const sessionCol = await addCollection(`Session · ${label}`, null, 'Globe', '#0ea5e9');

      for (const tab of uniqueTabs) {
        await addBookmark({
          url: tab.url!,
          title: tab.title?.trim() || tab.url!,
          description: '',
          favicon: tab.favIconUrl || getFaviconFallback(tab.url!),
          collectionId: sessionCol.id,
          tags: ['session'],
          isFavorite: false,
        });
      }

      setSessionToast(`Saved ${uniqueTabs.length} tab${uniqueTabs.length === 1 ? '' : 's'}`);
      setTimeout(() => setSessionToast(null), 2800);
    } finally {
      setIsSavingSession(false);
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
    } else {
      setShowAuthForm(false);
    }
  };

  // Instant Omnibar search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return bookmarks
      .filter((b) => !b.isTrash && matchesBookmarkSearch(b, q))
      .slice(0, 8);
  }, [searchQuery, bookmarks]);

  // Recent saves list (sorted by creation/update)
  const recentBookmarks = useMemo(() => {
    return [...bookmarks]
      .filter((b) => !b.isTrash)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 10);
  }, [bookmarks]);

  // Keyboard navigation inside search results
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const list = searchQuery.trim() ? searchResults : [];
    if (list.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < list.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : list.length - 1));
    } else if (e.key === 'Enter' && selectedIndex >= 0 && selectedIndex < list.length) {
      e.preventDefault();
      const target = list[selectedIndex];
      if (target) {
        window.open(target.url, '_blank');
      }
    } else if (e.key === 'Escape') {
      setSearchQuery('');
      setSelectedIndex(-1);
    }
  };

  const activeCollectionName = useMemo(() => {
    if (!collectionId) return 'Unsorted';
    const c = collections.find((col) => col.id === collectionId);
    return c ? c.name : 'Unsorted';
  }, [collectionId, collections]);

  return (
    <div className="relative w-full h-[580px] flex flex-col bg-slate-50/95 dark:bg-slate-950/95 text-slate-800 dark:text-slate-100 text-xs overflow-hidden select-none">
      <ThemeHandler />

      {/* Aurora Ambient Glow Effects */}
      <div className="absolute -top-12 -right-12 w-40 h-40 bg-sky-400/20 dark:bg-sky-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-indigo-400/20 dark:bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

      {/* 1. Header Bar: Logo, Gist Sync status, and visible Dashboard CTA */}
      <header className="relative z-20 px-3.5 py-2.5 border-b border-white/50 dark:border-white/10 glass-panel flex items-center justify-between gap-2 shrink-0 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-md shadow-sky-500/25 ring-1 ring-white/30">
            <Bookmark size={14} className="fill-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-xs tracking-tight text-slate-900 dark:text-white leading-none">
                Nooka
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 font-bold uppercase tracking-wider">
                Vault
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Sync Trigger button (min 32px click target) */}
          <button
            type="button"
            onClick={() => syncWithGist(true)}
            disabled={syncStatus === 'syncing'}
            title={
              syncStatus === 'syncing'
                ? 'Syncing with GitHub Gist...'
                : syncStatus === 'synced'
                ? 'Synced with GitHub Gist'
                : 'Sync with GitHub Gist'
            }
            className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
          >
            <RefreshCw
              size={13}
              className={syncStatus === 'syncing' ? 'animate-spin text-sky-500' : ''}
            />
          </button>

          {/* Lightweight Direct Link to Full Dashboard (min 32px tap target) */}
          <button
            type="button"
            onClick={openManagerTab}
            title="Open Full Dashboard in new tab"
            className="h-8 px-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold text-[11px] shadow-sm shadow-sky-500/20 transition-all flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Dashboard</span>
            <ArrowUpRight size={13} />
          </button>
        </div>
      </header>

      {/* 2. Command-Palette Omnibar Search Bar */}
      <div className="relative z-20 px-3.5 py-2 border-b border-white/40 dark:border-white/5 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md shrink-0">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelectedIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type to search vault bookmarks..."
            className="w-full glass-input text-xs pl-8 pr-8 py-2 rounded-xl text-slate-900 dark:text-slate-100 font-medium placeholder:text-slate-400 focus:outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedIndex(-1);
                searchInputRef.current?.focus();
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* 3. Main Body Container with zero outer scroll */}
      <div className="relative z-10 flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* If user is searching: display instant search results */}
        {searchQuery.trim() ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden p-3.5">
            <div className="flex items-center justify-between pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              <span>Search Results</span>
              <span>{searchResults.length} found</span>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
              {searchResults.length === 0 ? (
                <div className="glass-card p-8 rounded-2xl text-center space-y-2 text-slate-400">
                  <Search size={22} className="mx-auto text-slate-300 dark:text-slate-600" />
                  <p className="text-xs font-medium">No matching bookmarks found</p>
                  <p className="text-[10px] text-slate-400">
                    Try searching by title, URL domain, or tags
                  </p>
                </div>
              ) : (
                searchResults.map((bm, idx) => (
                  <a
                    key={bm.id}
                    href={bm.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`glass-card flex items-center gap-2.5 p-2 rounded-xl transition-all cursor-pointer min-h-[42px] ${
                      selectedIndex === idx
                        ? 'border-sky-500 bg-sky-500/10 shadow-sm'
                        : 'glass-card-hover'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-white/70 dark:bg-slate-800/70 p-1 flex items-center justify-center shrink-0 border border-white/40 dark:border-white/10">
                      <img
                        src={bm.favicon || getFaviconFallback(bm.url)}
                        alt=""
                        className="w-4 h-4 object-contain"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = getFaviconFallback(bm.url);
                        }}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 text-xs truncate leading-snug">
                        {bm.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 truncate">
                        <span className="truncate">{formatUrl(bm.url)}</span>
                        {bm.tags && bm.tags.length > 0 && (
                          <span className="text-sky-600 dark:text-sky-400 shrink-0 font-medium">
                            #{bm.tags[0]}
                          </span>
                        )}
                      </div>
                    </div>

                    {bm.isFavorite && (
                      <Star size={12} className="text-amber-500 fill-amber-500 shrink-0" />
                    )}
                    <ExternalLink size={12} className="text-slate-400 shrink-0" />
                  </a>
                ))
              )}
            </div>
          </div>
        ) : (
          /* Default Command-Palette View: Hero Quick Save Card + Recent Saves Feed */
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Hero Quick-Save Action Card (Fixed Top Panel) */}
            <div className="p-3 border-b border-white/40 dark:border-white/5 bg-white/20 dark:bg-slate-900/20 shrink-0">
              {currentTab ? (
                <div className="glass-card p-3 rounded-2xl border border-white/50 dark:border-white/10 space-y-2.5 shadow-sm">
                  {/* Tab Title & Favicon Row */}
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-white/80 dark:bg-slate-800/80 p-1.5 flex items-center justify-center shrink-0 border border-white/50 dark:border-white/10 mt-0.5 shadow-xs">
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
                        className="w-full bg-transparent font-bold text-slate-900 dark:text-slate-100 text-xs border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-sky-500 focus:outline-none transition-colors"
                        title="Click to edit bookmark title"
                      />
                      <p className="text-[10px] text-slate-400 truncate font-mono mt-0.5">
                        {formatUrl(currentTab.url)}
                      </p>
                    </div>

                    {/* Star Favorite Button (min 32px height) */}
                    <button
                      type="button"
                      onClick={() => setIsFavorite(!isFavorite)}
                      className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center text-slate-300 hover:text-amber-500 dark:text-slate-600 dark:hover:text-amber-400 transition-colors cursor-pointer shrink-0"
                      title={isFavorite ? 'Favorited' : 'Add to favorites'}
                    >
                      <Star
                        size={15}
                        className={isFavorite ? 'text-amber-500 fill-amber-500' : ''}
                      />
                    </button>
                  </div>

                  {/* Rules suggestion pill indicator */}
                  {matchedRules.length > 0 && !isSaved && (
                    <div className="flex items-center gap-1.5 text-[10px] text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2 py-1 rounded-xl">
                      <Zap size={11} className="text-amber-500 shrink-0" />
                      <span className="truncate">
                        Rules applied: <strong>{activeCollectionName}</strong>
                        {tags.length > 0 ? ` + #${tags.join(', #')}` : ''}
                      </span>
                    </div>
                  )}

                  {/* Primary Save Action Button (36px min tap height) */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSave}
                      className={`flex-1 h-9 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer ${
                        showSavedToast || isSaved
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-500/25 ring-2 ring-emerald-400/30'
                          : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-sky-500/25 active:scale-[0.98]'
                      }`}
                    >
                      {showSavedToast || isSaved ? (
                        <Check size={15} strokeWidth={3} className="animate-bounce" />
                      ) : (
                        <Plus size={15} strokeWidth={2.5} />
                      )}
                      <span>
                        {showSavedToast
                          ? 'Saved to Vault!'
                          : isSaved
                          ? 'Saved ✓ (Click to update)'
                          : 'Save to Nooka'}
                      </span>
                    </button>

                    {/* Customize Drawer Toggle Button (min 32px height) */}
                    <button
                      type="button"
                      onClick={() => setIsCustomizing(!isCustomizing)}
                      className={`h-9 px-2.5 rounded-xl glass-pill flex items-center gap-1 text-[11px] font-semibold transition-all cursor-pointer shrink-0 ${
                        isCustomizing
                          ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      title="Customize collection and tags"
                    >
                      <SlidersHorizontal size={12} />
                      <span>{isCustomizing ? 'Done' : 'Options'}</span>
                      {isCustomizing ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                  </div>

                  {/* Expandable Customization Panel */}
                  {isCustomizing && (
                    <div className="pt-2 border-t border-white/40 dark:border-white/10 space-y-2.5 animate-in fade-in duration-150">
                      {/* Collection Selector */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
                          <Folder size={11} className="text-sky-500" />
                          <span>Collection</span>
                        </label>
                        <select
                          value={collectionId}
                          onChange={(e) => setCollectionId(e.target.value)}
                          className="w-full glass-input text-xs px-2.5 py-1.5 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none"
                        >
                          <option value="" className="dark:bg-slate-900">
                            Unsorted (Root)
                          </option>
                          {collections.map((c) => (
                            <option key={c.id} value={c.id} className="dark:bg-slate-900">
                              {c.parentId ? '— ' : ''}
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Tags Picker */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
                          <TagIcon size={11} className="text-indigo-500" />
                          <span>Tags</span>
                        </label>
                        <div className="glass-input p-1.5 rounded-xl flex flex-wrap gap-1 min-h-[34px]">
                          {tags.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium"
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
                            placeholder={tags.length === 0 ? 'Type tag + Enter' : ''}
                            className="bg-transparent text-[10px] text-slate-900 dark:text-slate-100 focus:outline-none flex-1 min-w-[60px]"
                          />
                        </div>

                        {/* Tag suggestions */}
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
                                  className="text-[9px] px-1.5 py-0.5 rounded-md glass-pill text-slate-500 hover:text-sky-500 cursor-pointer"
                                >
                                  +{t.name}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>

                      {/* Delete action if saved */}
                      {existingBookmark && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={handleRemove}
                            className="inline-flex items-center gap-1 text-[11px] text-rose-500 hover:underline cursor-pointer"
                          >
                            <Trash2 size={11} />
                            <span>Delete from Vault</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 text-center text-slate-400">
                  <p>No active webpage detected</p>
                </div>
              )}
            </div>

            {/* Recent Saves List (Internal Scroll container) */}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden p-3.5">
              <div className="flex items-center justify-between pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                <div className="flex items-center gap-1">
                  <Clock size={11} />
                  <span>Recent Saves</span>
                </div>
                <div className="flex items-center gap-2">
                  {sessionToast ? (
                    <span className="text-[10px] font-semibold text-emerald-500 normal-case">
                      {sessionToast}
                    </span>
                  ) : (
                    typeof chrome !== 'undefined' &&
                    chrome.tabs && (
                      <button
                        type="button"
                        onClick={handleSaveAllTabs}
                        disabled={isSavingSession}
                        title="Save all open tabs in this window into a new session collection"
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-600 dark:text-sky-400 hover:underline normal-case cursor-pointer disabled:opacity-50"
                      >
                        <Layers size={11} />
                        <span>{isSavingSession ? 'Saving...' : 'Save All Tabs'}</span>
                      </button>
                    )
                  )}
                  <span>{recentBookmarks.length} items</span>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
                {recentBookmarks.length === 0 ? (
                  <div className="glass-card p-6 rounded-2xl text-center space-y-2 text-slate-400">
                    <Sparkles size={20} className="mx-auto text-sky-400/60" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Vault is Ready
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Save your current page above or import bookmarks in the dashboard.
                    </p>
                  </div>
                ) : (
                  recentBookmarks.map((bm) => (
                    <a
                      key={bm.id}
                      href={bm.url}
                      target="_blank"
                      rel="noreferrer"
                      className="glass-card glass-card-hover flex items-center gap-2.5 p-2 rounded-xl transition-all cursor-pointer min-h-[40px] group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-white/70 dark:bg-slate-800/70 p-1 flex items-center justify-center shrink-0 border border-white/40 dark:border-white/10">
                        <img
                          src={bm.favicon || getFaviconFallback(bm.url)}
                          alt=""
                          className="w-4 h-4 object-contain"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = getFaviconFallback(bm.url);
                          }}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 text-xs truncate leading-snug">
                          {bm.title}
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 truncate">
                          <span className="truncate">{formatUrl(bm.url)}</span>
                          {bm.tags && bm.tags.length > 0 && (
                            <span className="text-sky-600 dark:text-sky-400 shrink-0 font-medium">
                              #{bm.tags[0]}
                            </span>
                          )}
                        </div>
                      </div>

                      {bm.isFavorite && (
                        <Star size={12} className="text-amber-500 fill-amber-500 shrink-0" />
                      )}
                      <ExternalLink
                        size={12}
                        className="text-slate-400 group-hover:text-sky-500 transition-colors shrink-0"
                      />
                    </a>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Footer Bar: Gist status / login + Dashboard link */}
      <footer className="relative z-20 px-3.5 py-1.5 border-t border-white/50 dark:border-white/10 glass-panel flex items-center justify-between text-[11px] text-slate-400 shrink-0">
        <div className="flex items-center gap-1.5 truncate max-w-[210px]">
          {isAuthenticated && user ? (
            <span className="truncate font-medium text-slate-700 dark:text-slate-300">
              @{user.login}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setShowAuthForm(true)}
              className="h-8 px-2 rounded-lg flex items-center text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 hover:bg-sky-500/10 font-medium cursor-pointer transition-colors"
            >
              Connect Gist Sync
            </button>
          )}
          <span className="text-slate-300 dark:text-slate-700">•</span>
          <span className="text-[10px]">{bookmarks.length} saves</span>
        </div>

        <button
          type="button"
          onClick={openManagerTab}
          className="h-8 px-2 rounded-lg flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 hover:bg-sky-500/10 font-semibold cursor-pointer transition-colors"
        >
          <span>All Collections →</span>
        </button>
      </footer>

      {/* Auth Modal Drawer if user clicks Connect Gist */}
      {showAuthForm && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-md flex flex-col justify-center p-4 animate-in fade-in duration-150">
          <div className="glass-modal p-5 rounded-2xl border border-white/40 dark:border-white/10 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                Connect GitHub Gist
              </h4>
              <button
                type="button"
                onClick={() => setShowAuthForm(false)}
                className="p-1 rounded-lg glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Sync your bookmarks to a private Gist with a Personal Access Token (<code className="text-sky-500">gist</code> scope).
            </p>

            <form onSubmit={handleTokenLogin} className="space-y-2.5">
              {loginError && (
                <div className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-[10px]">
                  {loginError}
                </div>
              )}
              <input
                type="password"
                required
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                className="w-full glass-input text-xs px-3 py-2 rounded-xl text-slate-900 dark:text-slate-100 font-mono"
              />
              <button
                type="submit"
                disabled={isLoggingIn || !tokenInput.trim()}
                className="w-full h-9 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs shadow-md shadow-sky-500/25 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isLoggingIn ? 'Connecting...' : 'Connect to Gist'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Conflict Resolution Modal if sync conflict occurs */}
      <ConflictResolutionModal />
    </div>
  );
}
