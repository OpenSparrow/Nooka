import React, { useState, useMemo } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import {
  Trash2,
  AlertTriangle,
  Folder,
  Tag as TagIcon,
  Bookmark as BookmarkIcon,
  Search,
  Check,
  CheckCircle2,
  X,
  AlertCircle,
  Layers,
  Sparkles,
} from 'lucide-react';
import { getFaviconFallback, formatUrl } from '@/lib/utils';

interface ClearVaultViewProps {
  onSuccess?: () => void;
}

export function ClearVaultView({ onSuccess }: ClearVaultViewProps) {
  const { bookmarks, collections, tags, clearVault } = useBookmarkStore();

  const [activeSubTab, setActiveSubTab] = useState<'categories' | 'tags' | 'bookmarks'>('categories');
  const [selectedColIds, setSelectedColIds] = useState<Set<string>>(new Set());
  const [selectedTagNames, setSelectedTagNames] = useState<Set<string>>(new Set());
  const [selectedBmIds, setSelectedBmIds] = useState<Set<string>>(new Set());

  // Search filters for lists
  const [categorySearch, setCategorySearch] = useState('');
  const [tagSearch, setTagSearch] = useState('');
  const [bookmarkSearch, setBookmarkSearch] = useState('');

  // Confirmation state
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [confirmInput, setConfirmInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteResult, setDeleteResult] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Helper maps
  const collectionById = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);

  // Bookmarks count per collection
  const bmCountByCol = useMemo(() => {
    const map = new Map<string, number>();
    bookmarks.forEach((bm) => {
      if (bm.collectionId) {
        map.set(bm.collectionId, (map.get(bm.collectionId) || 0) + 1);
      }
    });
    return map;
  }, [bookmarks]);

  // Bookmarks count per tag
  const bmCountByTag = useMemo(() => {
    const map = new Map<string, number>();
    bookmarks.forEach((bm) => {
      bm.tags.forEach((t) => {
        const key = t.toLowerCase().trim();
        map.set(key, (map.get(key) || 0) + 1);
      });
    });
    return map;
  }, [bookmarks]);

  // Filtered lists
  const filteredCollections = useMemo(() => {
    if (!categorySearch.trim()) return collections;
    const q = categorySearch.toLowerCase().trim();
    return collections.filter((c) => c.name.toLowerCase().includes(q));
  }, [collections, categorySearch]);

  const filteredTags = useMemo(() => {
    if (!tagSearch.trim()) return tags;
    const q = tagSearch.toLowerCase().trim();
    return tags.filter((t) => t.name.toLowerCase().includes(q));
  }, [tags, tagSearch]);

  const filteredBookmarks = useMemo(() => {
    if (!bookmarkSearch.trim()) return bookmarks;
    const q = bookmarkSearch.toLowerCase().trim();
    return bookmarks.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.url.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [bookmarks, bookmarkSearch]);

  // Total selected count
  const totalSelectedCount = selectedColIds.size + selectedTagNames.size + selectedBmIds.size;

  // Toggle single item
  const toggleCol = (id: string) => {
    const next = new Set(selectedColIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedColIds(next);
  };

  const toggleTag = (name: string) => {
    const key = name.toLowerCase().trim();
    const next = new Set(selectedTagNames);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelectedTagNames(next);
  };

  const toggleBm = (id: string) => {
    const next = new Set(selectedBmIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedBmIds(next);
  };

  // Bulk toggles
  const toggleAllVisibleCols = () => {
    const visibleIds = filteredCollections.map((c) => c.id);
    const allSelected = visibleIds.every((id) => selectedColIds.has(id));
    const next = new Set(selectedColIds);
    if (allSelected) {
      visibleIds.forEach((id) => next.delete(id));
    } else {
      visibleIds.forEach((id) => next.add(id));
    }
    setSelectedColIds(next);
  };

  const toggleAllVisibleTags = () => {
    const visibleNames = filteredTags.map((t) => t.name.toLowerCase().trim());
    const allSelected = visibleNames.every((n) => selectedTagNames.has(n));
    const next = new Set(selectedTagNames);
    if (allSelected) {
      visibleNames.forEach((n) => next.delete(n));
    } else {
      visibleNames.forEach((n) => next.add(n));
    }
    setSelectedTagNames(next);
  };

  const toggleAllVisibleBms = () => {
    const visibleIds = filteredBookmarks.map((b) => b.id);
    const allSelected = visibleIds.every((id) => selectedBmIds.has(id));
    const next = new Set(selectedBmIds);
    if (allSelected) {
      visibleIds.forEach((id) => next.delete(id));
    } else {
      visibleIds.forEach((id) => next.add(id));
    }
    setSelectedBmIds(next);
  };

  // Presets
  const selectEntireVault = () => {
    setSelectedColIds(new Set(collections.map((c) => c.id)));
    setSelectedTagNames(new Set(tags.map((t) => t.name.toLowerCase().trim())));
    setSelectedBmIds(new Set(bookmarks.map((b) => b.id)));
  };

  const selectAllCategoriesOnly = () => {
    setSelectedColIds(new Set(collections.map((c) => c.id)));
  };

  const selectAllTagsOnly = () => {
    setSelectedTagNames(new Set(tags.map((t) => t.name.toLowerCase().trim())));
  };

  const selectAllBookmarksOnly = () => {
    setSelectedBmIds(new Set(bookmarks.map((b) => b.id)));
  };

  const deselectAll = () => {
    setSelectedColIds(new Set());
    setSelectedTagNames(new Set());
    setSelectedBmIds(new Set());
  };

  // Perform deletion after confirmation
  const handleProceedDelete = async () => {
    if (confirmInput.trim() !== 'DELETE') return;

    setIsDeleting(true);
    setDeleteResult(null);

    try {
      const res = await clearVault({
        bookmarkIds: Array.from(selectedBmIds),
        collectionIds: Array.from(selectedColIds),
        tagNames: Array.from(selectedTagNames),
      });

      setDeleteResult({
        type: 'success',
        message: `Cleared successfully: Deleted ${res.deletedBookmarks} bookmarks, ${res.deletedCollections} categories, and ${res.deletedTags} tags.`,
      });

      // Clear selections & input
      deselectAll();
      setConfirmInput('');
      setIsConfirmOpen(false);

      if (onSuccess) onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete selected items.';
      setDeleteResult({ type: 'error', message: msg });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Warning banner */}
      <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-3 text-rose-700 dark:text-rose-300">
        <AlertTriangle size={18} className="flex-shrink-0 mt-0.5 text-rose-500" />
        <div className="text-xs leading-relaxed">
          <p className="font-bold text-rose-600 dark:text-rose-400">Vault Danger Zone</p>
          <p className="text-slate-600 dark:text-slate-300 mt-0.5">
            Selectively or completely purge categories, tags, and bookmarks. Deletions are permanent and will synchronize with your connected GitHub Gist.
          </p>
        </div>
      </div>

      {deleteResult && (
        <div
          className={`p-3.5 rounded-2xl text-xs flex items-start gap-2.5 ${
            deleteResult.type === 'success'
              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {deleteResult.type === 'success' ? (
            <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5 text-emerald-500" />
          ) : (
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5 text-rose-500" />
          )}
          <span className="font-medium">{deleteResult.message}</span>
        </div>
      )}

      {/* Quick selection preset pills */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
          Quick Presets:
        </span>
        <button
          type="button"
          onClick={selectEntireVault}
          className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25 border border-rose-500/20 transition-all cursor-pointer"
        >
          Select All Vault ({bookmarks.length + collections.length + tags.length})
        </button>
        <button
          type="button"
          onClick={selectAllCategoriesOnly}
          className="px-2.5 py-1 rounded-xl text-xs font-semibold glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-all cursor-pointer"
        >
          All Categories ({collections.length})
        </button>
        <button
          type="button"
          onClick={selectAllTagsOnly}
          className="px-2.5 py-1 rounded-xl text-xs font-semibold glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-all cursor-pointer"
        >
          All Tags ({tags.length})
        </button>
        <button
          type="button"
          onClick={selectAllBookmarksOnly}
          className="px-2.5 py-1 rounded-xl text-xs font-semibold glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-all cursor-pointer"
        >
          All Bookmarks ({bookmarks.length})
        </button>
        {totalSelectedCount > 0 && (
          <button
            type="button"
            onClick={deselectAll}
            className="px-2.5 py-1 rounded-xl text-xs font-semibold glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all cursor-pointer ml-auto"
          >
            Clear Selection
          </button>
        )}
      </div>

      {/* Sub-tab navigation */}
      <div className="flex border-b border-white/40 dark:border-white/10 gap-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('categories')}
          className={`py-2 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all ${
            activeSubTab === 'categories'
              ? 'border-rose-500 text-rose-600 dark:text-rose-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Folder size={13} />
          <span>Categories ({collections.length})</span>
          {selectedColIds.size > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
              {selectedColIds.size}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('tags')}
          className={`py-2 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all ${
            activeSubTab === 'tags'
              ? 'border-rose-500 text-rose-600 dark:text-rose-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <TagIcon size={13} />
          <span>Tags ({tags.length})</span>
          {selectedTagNames.size > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
              {selectedTagNames.size}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('bookmarks')}
          className={`py-2 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all ${
            activeSubTab === 'bookmarks'
              ? 'border-rose-500 text-rose-600 dark:text-rose-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <BookmarkIcon size={13} />
          <span>Bookmarks ({bookmarks.length})</span>
          {selectedBmIds.size > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
              {selectedBmIds.size}
            </span>
          )}
        </button>
      </div>

      {/* Panel 1: Categories */}
      {activeSubTab === 'categories' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                placeholder="Search categories..."
                className="w-full glass-input text-xs pl-8 pr-3 py-1.5 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </div>
            {filteredCollections.length > 0 && (
              <button
                type="button"
                onClick={toggleAllVisibleCols}
                className="px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-500 transition-colors cursor-pointer flex-shrink-0"
              >
                {filteredCollections.every((c) => selectedColIds.has(c.id))
                  ? 'Deselect Tab'
                  : 'Select All in Tab'}
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {filteredCollections.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No categories found.</p>
            ) : (
              filteredCollections.map((col) => {
                const isSelected = selectedColIds.has(col.id);
                const count = bmCountByCol.get(col.id) || 0;
                const parentCol = col.parentId ? collectionById.get(col.parentId) : null;

                return (
                  <div
                    key={col.id}
                    onClick={() => toggleCol(col.id)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                      isSelected
                        ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300 shadow-xs'
                        : 'glass-card text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-4.5 h-4.5 rounded-md flex items-center justify-center border transition-all ${
                          isSelected
                            ? 'bg-rose-500 border-rose-500 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white/40 dark:bg-slate-800/40 text-transparent'
                        }`}
                      >
                        <Check size={11} strokeWidth={3} />
                      </div>
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0 shadow-xs"
                        style={{ backgroundColor: col.color || '#3b82f6' }}
                      />
                      <div className="min-w-0">
                        <span className="font-semibold truncate block">{col.name}</span>
                        {parentCol && (
                          <span className="text-[10px] text-slate-400 block truncate">
                            inside {parentCol.name}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 flex-shrink-0 px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/5">
                      {count} {count === 1 ? 'bookmark' : 'bookmarks'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Panel 2: Tags */}
      {activeSubTab === 'tags' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={tagSearch}
                onChange={(e) => setTagSearch(e.target.value)}
                placeholder="Search tags..."
                className="w-full glass-input text-xs pl-8 pr-3 py-1.5 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </div>
            {filteredTags.length > 0 && (
              <button
                type="button"
                onClick={toggleAllVisibleTags}
                className="px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-500 transition-colors cursor-pointer flex-shrink-0"
              >
                {filteredTags.every((t) => selectedTagNames.has(t.name.toLowerCase().trim()))
                  ? 'Deselect Tab'
                  : 'Select All in Tab'}
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {filteredTags.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No tags found.</p>
            ) : (
              filteredTags.map((t) => {
                const key = t.name.toLowerCase().trim();
                const isSelected = selectedTagNames.has(key);
                const count = bmCountByTag.get(key) || 0;

                return (
                  <div
                    key={t.id}
                    onClick={() => toggleTag(t.name)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                      isSelected
                        ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300 shadow-xs'
                        : 'glass-card text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-4.5 h-4.5 rounded-md flex items-center justify-center border transition-all ${
                          isSelected
                            ? 'bg-rose-500 border-rose-500 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white/40 dark:bg-slate-800/40 text-transparent'
                        }`}
                      >
                        <Check size={11} strokeWidth={3} />
                      </div>
                      <TagIcon size={12} className="text-indigo-500 flex-shrink-0" />
                      <span className="font-semibold truncate">#{t.name}</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 flex-shrink-0 px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/5">
                      {count} {count === 1 ? 'bookmark' : 'bookmarks'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Panel 3: Bookmarks */}
      {activeSubTab === 'bookmarks' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={bookmarkSearch}
                onChange={(e) => setBookmarkSearch(e.target.value)}
                placeholder="Search by title, url, or tag..."
                className="w-full glass-input text-xs pl-8 pr-3 py-1.5 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </div>
            {filteredBookmarks.length > 0 && (
              <button
                type="button"
                onClick={toggleAllVisibleBms}
                className="px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-500 transition-colors cursor-pointer flex-shrink-0"
              >
                {filteredBookmarks.every((b) => selectedBmIds.has(b.id))
                  ? 'Deselect Tab'
                  : 'Select All in Tab'}
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {filteredBookmarks.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No bookmarks found.</p>
            ) : (
              filteredBookmarks.map((bm) => {
                const isSelected = selectedBmIds.has(bm.id);
                const col = bm.collectionId ? collectionById.get(bm.collectionId) : null;

                return (
                  <div
                    key={bm.id}
                    onClick={() => toggleBm(bm.id)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                      isSelected
                        ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300 shadow-xs'
                        : 'glass-card text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-4.5 h-4.5 rounded-md flex items-center justify-center border transition-all ${
                          isSelected
                            ? 'bg-rose-500 border-rose-500 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white/40 dark:bg-slate-800/40 text-transparent'
                        }`}
                      >
                        <Check size={11} strokeWidth={3} />
                      </div>
                      <img
                        src={bm.favicon || getFaviconFallback(bm.url)}
                        alt=""
                        className="w-4 h-4 rounded-sm object-contain flex-shrink-0"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = getFaviconFallback(bm.url);
                        }}
                      />
                      <div className="min-w-0">
                        <span className="font-semibold truncate block">{bm.title}</span>
                        <span className="text-[10px] text-slate-400 block truncate">
                          {formatUrl(bm.url)}
                        </span>
                      </div>
                    </div>
                    {col && (
                      <span className="text-[10px] font-medium text-sky-600 dark:text-sky-400 flex-shrink-0 px-2 py-0.5 rounded-lg bg-sky-500/10 border border-sky-500/20 max-w-[110px] truncate ml-2">
                        {col.name}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Selection summary & Action button */}
      <div className="pt-3 border-t border-white/50 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          <span className="font-bold text-slate-900 dark:text-white">
            {totalSelectedCount}
          </span>{' '}
          items selected:{' '}
          <span className="font-semibold text-rose-600 dark:text-rose-400">
            {selectedColIds.size} categories
          </span>
          ,{' '}
          <span className="font-semibold text-rose-600 dark:text-rose-400">
            {selectedTagNames.size} tags
          </span>
          ,{' '}
          <span className="font-semibold text-rose-600 dark:text-rose-400">
            {selectedBmIds.size} bookmarks
          </span>
        </div>

        <button
          type="button"
          disabled={totalSelectedCount === 0}
          onClick={() => {
            setConfirmInput('');
            setIsConfirmOpen(true);
          }}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 text-white text-xs font-bold shadow-md shadow-rose-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <Trash2 size={14} />
          <span>Proceed to Delete ({totalSelectedCount})</span>
        </button>
      </div>

      {/* Confirmation Modal (Type DELETE to confirm) */}
      {isConfirmOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="glass-modal rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-rose-500/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
                  <AlertTriangle size={18} />
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Confirm Permanent Deletion
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>You are about to permanently delete the following items from your vault:</p>
              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 space-y-1 font-medium">
                {selectedColIds.size > 0 && (
                  <p className="text-rose-600 dark:text-rose-400">
                    • <strong>{selectedColIds.size}</strong> Categories (and any nested subcategories)
                  </p>
                )}
                {selectedTagNames.size > 0 && (
                  <p className="text-rose-600 dark:text-rose-400">
                    • <strong>{selectedTagNames.size}</strong> Tags
                  </p>
                )}
                {selectedBmIds.size > 0 && (
                  <p className="text-rose-600 dark:text-rose-400">
                    • <strong>{selectedBmIds.size}</strong> Bookmarks
                  </p>
                )}
              </div>
              <p className="text-rose-500 font-semibold">
                This action is irreversible. Deleted items cannot be restored.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Type <span className="font-mono text-rose-500 font-extrabold">DELETE</span> to confirm:
              </label>
              <input
                type="text"
                autoFocus
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                placeholder="Type DELETE"
                className="w-full glass-input text-sm px-3.5 py-2.5 rounded-xl font-mono text-center tracking-widest text-slate-900 dark:text-slate-100 uppercase"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold glass-pill text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmInput !== 'DELETE' || isDeleting}
                onClick={handleProceedDelete}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {isDeleting ? (
                  <span>Deleting...</span>
                ) : (
                  <>
                    <Trash2 size={13} />
                    <span>Permanently Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
