import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Collection, Bookmark, Tag } from '@/types';
import { formatUrl, getFaviconFallback, matchesBookmarkSearch } from '@/lib/utils';
import { formatHotkeyDisplay } from '@/lib/hotkey';
import {
  Search,
  Folder,
  Tag as TagIcon,
  Bookmark as BookmarkIcon,
  ExternalLink,
  X,
  Code,
  Palette,
  Wrench,
  BookOpen,
  Globe,
  Briefcase,
  Heart,
  FileText,
  CornerDownLeft,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ElementType> = {
  Folder,
  Code,
  Palette,
  Wrench,
  BookOpen,
  Globe,
  Briefcase,
  Heart,
  FileText,
};

type SearchTab = 'all' | 'bookmarks' | 'categories' | 'tags';

interface FlatSearchItem {
  id: string;
  type: 'category' | 'tag' | 'bookmark';
  item: Collection | Tag | Bookmark;
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: React.ElementType;
  iconColor?: string;
  count?: number;
}

export function SearchModal() {
  const {
    bookmarks,
    collections,
    tags,
    settings,
    isSearchOpen,
    setSearchOpen,
    setActiveFilter,
    setSearchQuery: setGridSearchQuery,
  } = useBookmarkStore();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Auto-focus input when opened
  useEffect(() => {
    if (isSearchOpen) {
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    } else {
      setQuery('');
      setActiveTab('all');
    }
  }, [isSearchOpen]);

  // Compute collection parent map for breadcrumbs
  const collectionById = useMemo(() => {
    return new Map(collections.map((c) => [c.id, c]));
  }, [collections]);

  const getCollectionPath = (col: Collection): string => {
    const parts: string[] = [col.name];
    let curr = col;
    while (curr.parentId && collectionById.has(curr.parentId)) {
      curr = collectionById.get(curr.parentId)!;
      parts.unshift(curr.name);
    }
    return parts.join(' / ');
  };

  const nonTrashBookmarks = useMemo(() => {
    return bookmarks.filter((b) => !b.isTrash);
  }, [bookmarks]);

  // Counts for collections
  const countForCollection = (colId: string): number => {
    const childColIds = new Set<string>([colId]);
    let added = true;
    while (added) {
      added = false;
      for (const c of collections) {
        if (c.parentId && childColIds.has(c.parentId) && !childColIds.has(c.id)) {
          childColIds.add(c.id);
          added = true;
        }
      }
    }
    return nonTrashBookmarks.filter((b) => b.collectionId && childColIds.has(b.collectionId)).length;
  };

  // Counts for tags
  const countForTag = (tagName: string): number => {
    return nonTrashBookmarks.filter((b) =>
      b.tags.some((t) => t.toLowerCase() === tagName.toLowerCase())
    ).length;
  };

  // All unique tags (from tags store + bookmarks)
  const allTags = useMemo(() => {
    const map = new Map<string, Tag>();
    for (const t of tags) {
      map.set(t.name.toLowerCase(), t);
    }
    for (const b of nonTrashBookmarks) {
      for (const t of b.tags) {
        const lower = t.toLowerCase();
        if (!map.has(lower)) {
          map.set(lower, { id: lower, name: t });
        }
      }
    }
    return Array.from(map.values());
  }, [tags, nonTrashBookmarks]);

  const cleanQuery = query.toLowerCase().trim();

  // Matched Categories (Collections)
  const matchedCategories = useMemo(() => {
    if (!cleanQuery) {
      // If query is empty, show top 5 root or most populated collections
      return [...collections]
        .sort((a, b) => countForCollection(b.id) - countForCollection(a.id))
        .slice(0, 5);
    }
    return collections.filter((c) => {
      const path = getCollectionPath(c).toLowerCase();
      return path.includes(cleanQuery) || c.name.toLowerCase().includes(cleanQuery);
    });
  }, [collections, cleanQuery, nonTrashBookmarks]);

  // Matched Tags
  const matchedTags = useMemo(() => {
    const tagQuery = cleanQuery.replace(/^#/, '');
    if (!tagQuery) {
      // If query is empty, show top 6 most popular tags
      return [...allTags]
        .sort((a, b) => countForTag(b.name) - countForTag(a.name))
        .filter((t) => countForTag(t.name) > 0)
        .slice(0, 6);
    }
    return allTags.filter((t) => t.name.toLowerCase().includes(tagQuery));
  }, [allTags, cleanQuery, nonTrashBookmarks]);

  // Matched Bookmarks
  const matchedBookmarks = useMemo(() => {
    if (!cleanQuery) {
      // If empty query, show 5 most recently updated bookmarks
      return [...nonTrashBookmarks]
        .sort(
          (a, b) =>
            new Date(b.updated_at || b.created_at).getTime() -
            new Date(a.updated_at || a.created_at).getTime()
        )
        .slice(0, 5);
    }
    return nonTrashBookmarks.filter((bm) => matchesBookmarkSearch(bm, query));
  }, [nonTrashBookmarks, cleanQuery]);

  // Build flattened list according to active tab
  const flatItems = useMemo<FlatSearchItem[]>(() => {
    const list: FlatSearchItem[] = [];

    // Categories
    if (activeTab === 'all' || activeTab === 'categories') {
      for (const col of matchedCategories) {
        const IconComp = (col.icon && ICON_MAP[col.icon]) || Folder;
        list.push({
          id: `col-${col.id}`,
          type: 'category',
          item: col,
          title: col.name,
          subtitle: col.parentId ? getCollectionPath(col) : undefined,
          badge: 'Category',
          icon: IconComp,
          iconColor: col.color || '#0ea5e9',
          count: countForCollection(col.id),
        });
      }
    }

    // Tags
    if (activeTab === 'all' || activeTab === 'tags') {
      for (const tag of matchedTags) {
        list.push({
          id: `tag-${tag.name}`,
          type: 'tag',
          item: tag,
          title: `#${tag.name}`,
          badge: 'Tag',
          icon: TagIcon,
          iconColor: '#a855f7',
          count: countForTag(tag.name),
        });
      }
    }

    // Bookmarks
    if (activeTab === 'all' || activeTab === 'bookmarks') {
      for (const bm of matchedBookmarks) {
        const col = bm.collectionId ? collectionById.get(bm.collectionId) : undefined;
        list.push({
          id: `bm-${bm.id}`,
          type: 'bookmark',
          item: bm,
          title: bm.title || bm.url,
          subtitle: `${formatUrl(bm.url)}${col ? ` · ${col.name}` : ''}`,
          badge: 'Bookmark',
          icon: BookmarkIcon,
          iconColor: '#3b82f6',
        });
      }
    }

    return list;
  }, [
    activeTab,
    matchedCategories,
    matchedTags,
    matchedBookmarks,
    collectionById,
  ]);

  // Keep selected index within bounds
  useEffect(() => {
    if (selectedIndex >= flatItems.length) {
      setSelectedIndex(Math.max(0, flatItems.length - 1));
    }
  }, [flatItems.length, selectedIndex]);

  // Scroll active item into view
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.querySelector<HTMLElement>(
        `[data-index="${selectedIndex}"]`
      );
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isSearchOpen) return null;

  const handleSelectItem = (item: FlatSearchItem) => {
    if (item.type === 'category') {
      const col = item.item as Collection;
      setActiveFilter({ type: 'collection', id: col.id });
      setSearchOpen(false);
    } else if (item.type === 'tag') {
      const tag = item.item as Tag;
      setActiveFilter({ type: 'tag', name: tag.name });
      setSearchOpen(false);
    } else if (item.type === 'bookmark') {
      const bm = item.item as Bookmark;
      window.open(bm.url, '_blank', 'noopener,noreferrer');
      setSearchOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < flatItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : flatItems.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatItems.length > 0 && flatItems[selectedIndex]) {
        handleSelectItem(flatItems[selectedIndex]);
      } else if (query.trim()) {
        // If user presses enter with no items highlighted, filter grid with query
        setGridSearchQuery(query.trim());
        setSearchOpen(false);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSearchOpen(false);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      // Cycle through tabs
      const tabs: SearchTab[] = ['all', 'bookmarks', 'categories', 'tags'];
      const nextIdx = (tabs.indexOf(activeTab) + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length;
      setActiveTab(tabs[nextIdx]);
      setSelectedIndex(0);
    }
  };

  const handleFilterInGrid = () => {
    if (query.trim()) {
      setGridSearchQuery(query.trim());
      setSearchOpen(false);
    }
  };

  const totalMatchesCount = matchedBookmarks.length + matchedCategories.length + matchedTags.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Universal Search"
      className="fixed inset-0 z-50 flex items-start justify-center pt-10 sm:pt-20 px-3 sm:px-4 bg-slate-950/60 backdrop-blur-md animate-in fade-in duration-150"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl glass-modal rounded-2xl sm:rounded-3xl border border-white/60 dark:border-white/10 shadow-2xl flex flex-col max-h-[82vh] overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="relative p-4 sm:p-5 border-b border-slate-200/70 dark:border-white/10 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl shrink-0">
          <div className="relative flex items-center">
            <Search
              size={19}
              className="absolute left-3.5 text-sky-500 pointer-events-none shrink-0"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search bookmarks, categories, tags..."
              className="w-full pl-11 pr-24 py-2.5 text-sm sm:text-base bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 rounded-2xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 shadow-xs"
            />
            <div className="absolute right-3 flex items-center gap-1.5">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedIndex(0);
                    inputRef.current?.focus();
                  }}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors"
                  title="Clear search"
                >
                  <X size={15} />
                </button>
              )}
              <kbd className="hidden sm:inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border border-slate-300/60 dark:border-white/10">
                ESC
              </kbd>
            </div>
          </div>

          {/* Filter Pills / Categories Tabs */}
          <div className="flex items-center gap-1.5 mt-3 overflow-x-auto scrollbar-none pb-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setSelectedIndex(0);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-sky-500 text-white shadow-xs shadow-sky-500/30'
                  : 'bg-white/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-white/10'
              }`}
            >
              All {query && `(${totalMatchesCount})`}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('bookmarks');
                setSelectedIndex(0);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                activeTab === 'bookmarks'
                  ? 'bg-sky-500 text-white shadow-xs shadow-sky-500/30'
                  : 'bg-white/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-white/10'
              }`}
            >
              <BookmarkIcon size={12} />
              <span>Bookmarks</span>
              <span className="opacity-80">({matchedBookmarks.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('categories');
                setSelectedIndex(0);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                activeTab === 'categories'
                  ? 'bg-sky-500 text-white shadow-xs shadow-sky-500/30'
                  : 'bg-white/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-white/10'
              }`}
            >
              <Folder size={12} />
              <span>Categories</span>
              <span className="opacity-80">({matchedCategories.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('tags');
                setSelectedIndex(0);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                activeTab === 'tags'
                  ? 'bg-sky-500 text-white shadow-xs shadow-sky-500/30'
                  : 'bg-white/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-white/10'
              }`}
            >
              <TagIcon size={12} />
              <span>Tags</span>
              <span className="opacity-80">({matchedTags.length})</span>
            </button>
          </div>
        </div>

        {/* Results List */}
        <div
          ref={listRef}
          className="flex-1 overflow-y-auto custom-scrollbar p-2 sm:p-3 space-y-1 min-h-[160px]"
        >
          {flatItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center text-slate-500 dark:text-slate-400 space-y-2">
              <Search size={32} className="opacity-40 text-slate-400" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {query ? `No matches for "${query}"` : 'No items found'}
              </p>
              <p className="text-xs text-slate-400 max-w-sm">
                Try searching for bookmark titles, web links, category names (folders), or #tags.
              </p>
            </div>
          ) : (
            <>
              {!query && (
                <div className="px-3 pt-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                  <span>Quick Navigation & Recent</span>
                  <span className="text-[10px] lowercase font-normal opacity-70">
                    type to search anytime
                  </span>
                </div>
              )}

              {flatItems.map((item, idx) => {
                const isSelected = selectedIndex === idx;
                const IconComponent = item.icon || Folder;

                return (
                  <div
                    key={item.id}
                    data-index={idx}
                    onClick={() => handleSelectItem(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`group flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm cursor-pointer transition-all duration-150 ${
                      isSelected
                        ? 'bg-sky-500/15 dark:bg-sky-400/15 text-slate-900 dark:text-white border border-sky-500/30 shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-slate-800/50 border border-transparent'
                    }`}
                  >
                    {/* Left: Icon & Titles */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {item.type === 'bookmark' ? (
                        <div className="w-8 h-8 rounded-xl bg-white/80 dark:bg-slate-800/80 p-1.5 flex items-center justify-center shrink-0 border border-slate-200/60 dark:border-white/10 shadow-xs">
                          <img
                            src={
                              (item.item as Bookmark).favicon ||
                              getFaviconFallback((item.item as Bookmark).url)
                            }
                            alt=""
                            className="w-4 h-4 object-contain"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        </div>
                      ) : (
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
                          style={{
                            backgroundColor: `${item.iconColor || '#0ea5e9'}20`,
                            color: item.iconColor || '#0ea5e9',
                          }}
                        >
                          <IconComponent size={16} />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold truncate text-slate-900 dark:text-slate-100">
                            {item.title}
                          </span>
                          {item.type === 'category' && (
                            <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 shrink-0">
                              Category
                            </span>
                          )}
                          {item.type === 'tag' && (
                            <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
                              Tag
                            </span>
                          )}
                        </div>

                        {item.subtitle && (
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: Item details & Action cue */}
                    <div className="flex items-center gap-2 shrink-0">
                      {item.count !== undefined && (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 px-2 py-0.5 rounded-lg glass-pill">
                          {item.count} {item.count === 1 ? 'item' : 'items'}
                        </span>
                      )}

                      {item.type === 'bookmark' && (
                        <a
                          href={(item.item as Bookmark).url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1 text-slate-400 hover:text-sky-500 transition-colors"
                          title="Open link in new tab"
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}

                      {isSelected && (
                        <div className="hidden sm:flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                          <span>
                            {item.type === 'bookmark' ? 'Open' : 'Go to'}
                          </span>
                          <CornerDownLeft size={12} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-3 border-t border-slate-200/70 dark:border-white/10 bg-white/30 dark:bg-slate-900/30 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold">
                ↑↓
              </kbd>
              <span>navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold">
                ↵
              </kbd>
              <span>select</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold">
                Tab
              </kbd>
              <span>switch filter</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold">
                ESC
              </kbd>
              <span>close</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {query.trim() && (
              <button
                type="button"
                onClick={handleFilterInGrid}
                className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Filter grid with "{query}"
              </button>
            )}
            <span className="opacity-60">|</span>
            <span>
              Shortcut:{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {formatHotkeyDisplay(settings.searchHotkey || 'ctrl+k')}
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
