'use client';

import React from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import {
  Search,
  LayoutGrid,
  List,
  Plus,
  ArrowUpDown,
  RefreshCw,
  Menu,
  Star,
  Inbox,
  Trash2,
  Bookmark as BookmarkIcon,
  Tag as TagIcon,
  Folder
} from 'lucide-react';

export function Navbar() {
  const {
    activeFilter,
    collections,
    tags,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    settings,
    openModal,
    syncStatus,
    syncWithGist,
    setMobileSidebarOpen,
    bookmarks,
    emptyTrash,
  } = useBookmarkStore();

  // Get display title / icon for active filter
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
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between gap-3">
      {/* Left side: Mobile Toggle & View Title / Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Open navigation menu"
        >
          <Menu size={19} />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <ViewIcon size={18} className="text-sky-500 flex-shrink-0" />
          <h2 className="font-semibold text-base sm:text-lg text-slate-800 dark:text-slate-100 truncate">
            {viewTitle}
          </h2>
        </div>
      </div>

      {/* Middle: Search Bar */}
      <div className="flex-1 max-w-md mx-2 sm:mx-4">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bookmarks, URLs, tags..."
            className="w-full bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs sm:text-sm pl-9 pr-8 py-1.5 rounded-lg border border-transparent focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        {/* Trash Actions */}
        {isTrashView && trashCount > 0 && (
          <button
            onClick={() => {
              if (confirm('Permanently delete all items in trash? This cannot be undone.')) {
                emptyTrash();
              }
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors border border-red-200 dark:border-red-900/50"
          >
            <Trash2 size={13} />
            <span>Empty Trash</span>
          </button>
        )}

        {/* View mode toggle */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200/60 dark:border-slate-700/60">
          <button
            onClick={() => setViewMode('grid')}
            title="Grid View"
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <LayoutGrid size={15} />
          </button>
          <button
            onClick={() => setViewMode('list')}
            title="List View"
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === 'list'
                ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <List size={15} />
          </button>
        </div>

        {/* Manual Sync Button */}
        <button
          onClick={() => syncWithGist(true)}
          disabled={syncStatus === 'syncing'}
          title="Sync with GitHub Gist"
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
        >
          <RefreshCw
            size={16}
            className={`${syncStatus === 'syncing' ? 'animate-spin text-sky-500' : ''}`}
          />
        </button>

        {/* Add Bookmark Button */}
        <button
          onClick={() => openModal('add_bookmark')}
          className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs sm:text-sm px-3 sm:px-3.5 py-1.5 rounded-lg shadow-sm shadow-sky-600/20 transition-all hover:shadow"
        >
          <Plus size={16} />
          <span className="hidden sm:inline">Add Bookmark</span>
          <span className="sm:hidden">Add</span>
        </button>
      </div>
    </header>
  );
}
