import React from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import {
  Search,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Menu,
  Star,
  Inbox,
  Trash2,
  Bookmark as BookmarkIcon,
  Tag as TagIcon,
  Folder,
  AlertTriangle
} from 'lucide-react';

export function Navbar() {
  const {
    activeFilter,
    collections,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    openModal,
    syncStatus,
    activeConflict,
    syncWithGist,
    setMobileSidebarOpen,
    bookmarks,
    emptyTrash,
  } = useBookmarkStore();

  let viewTitle = 'All Bookmarks';
  let ViewIcon = BookmarkIcon;

  if (activeFilter.type === 'favorites') {
    viewTitle = 'Favorites';
    ViewIcon = Star;
  } else if (activeFilter.type === 'unsorted') {
    viewTitle = 'Unsorted';
    ViewIcon = Inbox;
  } else if (activeFilter.type === 'trash') {
    viewTitle = 'Trash';
    ViewIcon = Trash2;
  } else if (activeFilter.type === 'collection') {
    const col = collections.find((c) => c.id === activeFilter.id);
    viewTitle = col ? col.name : 'Collection';
    ViewIcon = Folder;
  } else if (activeFilter.type === 'tag') {
    viewTitle = `#${activeFilter.name}`;
    ViewIcon = TagIcon;
  }

  const isTrashView = activeFilter.type === 'trash';
  const trashCount = bookmarks.filter((b) => b.isTrash).length;

  return (
    <header className="sticky top-0 z-30 glass-panel border-b border-white/50 dark:border-white/10 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shadow-xs">
      {/* Left: Mobile Menu & Active View Indicator */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="md:hidden p-1.5 rounded-xl glass-pill text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/25 flex items-center justify-center flex-shrink-0">
            <ViewIcon size={16} />
          </div>
          <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white tracking-tight truncate">
            {viewTitle}
          </h2>
        </div>
      </div>

      {/* Middle: Glass Search Bar */}
      <div className="min-w-0 flex-1 max-w-md mx-2 sm:mx-6">
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bookmarks, URLs, tags..."
            className="w-full glass-input text-xs sm:text-sm pl-9 pr-8 py-2 rounded-xl transition-all text-slate-800 dark:text-slate-100"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {isTrashView && trashCount > 0 && (
          <button
            onClick={() => {
              if (confirm('Permanently delete all items in trash? This cannot be undone.')) {
                emptyTrash();
              }
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded-xl border border-red-500/20 transition-all"
          >
            <Trash2 size={13} />
            <span>Empty Trash</span>
          </button>
        )}

        {/* View Mode Toggle */}
        <div className="flex items-center glass-pill rounded-xl p-1 border border-white/50 dark:border-white/10">
          <button
            onClick={() => setViewMode('grid')}
            title="Grid View"
            className={`p-1.5 rounded-lg transition-all ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-slate-700/80 text-sky-600 dark:text-sky-400 shadow-sm border border-white/60 dark:border-white/10'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <LayoutGrid size={15} />
          </button>
          <button
            onClick={() => setViewMode('list')}
            title="List View"
            className={`p-1.5 rounded-lg transition-all ${
              viewMode === 'list'
                ? 'bg-white dark:bg-slate-700/80 text-sky-600 dark:text-sky-400 shadow-sm border border-white/60 dark:border-white/10'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <List size={15} />
          </button>
        </div>

        {/* Sync Conflict Alert Button */}
        {(syncStatus === 'conflict' || activeConflict !== null) && (
          <button
            onClick={() => syncWithGist(false)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-semibold animate-pulse"
            title="Sync conflict detected. Click to resolve."
          >
            <AlertTriangle size={14} className="text-amber-500" />
            <span className="hidden sm:inline">Resolve Conflict</span>
          </button>
        )}

        {/* Manual Sync Button */}
        <button
          onClick={() => syncWithGist(true)}
          disabled={syncStatus === 'syncing'}
          title="Sync with GitHub Gist"
          className="p-2 rounded-xl glass-pill text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-400 transition-colors"
        >
          <RefreshCw
            size={15}
            className={`${syncStatus === 'syncing' ? 'animate-spin text-sky-500' : ''}`}
          />
        </button>

        {/* Add Bookmark Button */}
        <button
          onClick={() => openModal('add_bookmark')}
          className="inline-flex items-center gap-1.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold text-xs sm:text-sm px-3.5 py-2 rounded-xl shadow-md shadow-sky-500/25 transition-all"
        >
          <Plus size={16} />
          <span className="hidden sm:inline">Add Bookmark</span>
          <span className="sm:hidden">Add</span>
        </button>
      </div>
    </header>
  );
}
