import React, { useState } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { formatHotkeyDisplay } from '@/lib/hotkey';
import { PaletteCarousel } from '@/components/settings/PaletteCarousel';
import { THEMES } from '@/lib/themes';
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
  AlertTriangle,
  Palette,
  X,
  ArrowUpDown,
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
    settings,
    setSearchOpen,
    updateSettings,
  } = useBookmarkStore();

  const [isThemePickerOpen, setIsThemePickerOpen] = useState(false);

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
  const currentTheme = THEMES.find((t) => t.id === (settings.palette || 'default')) || THEMES[0];

  return (
    <div className="sticky top-0 z-30">
      <header className="glass-panel border-b border-white/50 dark:border-white/10 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shadow-xs">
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
          <div
            onClick={() => setSearchOpen(true)}
            className="relative cursor-pointer group"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSearchOpen(true);
              }
            }}
            aria-label="Open search for bookmarks, categories, and tags"
          >
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-sky-500 transition-colors pointer-events-none"
            />
            <div className="w-full glass-input text-xs sm:text-sm pl-9 pr-24 py-2 rounded-xl transition-all text-slate-700 dark:text-slate-200 flex items-center justify-between group-hover:border-sky-500/50 shadow-xs">
              <span className="truncate">
                {searchQuery ? (
                  <span className="text-sky-600 dark:text-sky-400 font-medium">
                    Filtering: "{searchQuery}"
                  </span>
                ) : (
                  <span className="text-slate-400">
                    Search bookmarks, categories, tags...
                  </span>
                )}
              </span>
              <div className="flex items-center gap-1 shrink-0 ml-2">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSearchQuery('');
                    }}
                    className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 mr-1"
                    title="Clear filter"
                  >
                    ✕
                  </button>
                )}
                <kbd className="hidden sm:inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border border-slate-300/60 dark:border-white/10 group-hover:border-sky-500/30 transition-colors">
                  {formatHotkeyDisplay(settings.searchHotkey || 'ctrl+k')}
                </kbd>
              </div>
            </div>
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

          {/* Quick Palette Chooser Button */}
          <button
            onClick={() => setIsThemePickerOpen(!isThemePickerOpen)}
            title={`Palette: ${currentTheme.name} (Click to scroll & change)`}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold glass-pill transition-all cursor-pointer ${
              isThemePickerOpen
                ? 'bg-sky-500/20 text-sky-600 dark:text-sky-400 border-sky-500/40 shadow-xs ring-1 ring-sky-500/30'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <div className="flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-full ring-1 ring-white/50"
                style={{ backgroundColor: currentTheme.colors[0] }}
              />
              <Palette size={14} className="opacity-80" />
            </div>
            <span className="hidden xl:inline text-[11px] truncate max-w-[80px]">
              {currentTheme.name}
            </span>
          </button>

          {/* Quick Sort Selector */}
          <div className="hidden md:flex items-center glass-pill rounded-xl px-2 py-1 text-xs text-slate-600 dark:text-slate-300">
            <ArrowUpDown size={13} className="mr-1.5 text-slate-400 flex-shrink-0" />
            <select
              value={settings.sortBy || 'created_desc'}
              onChange={(e) =>
                updateSettings({
                  sortBy: e.target.value as 'created_desc' | 'created_asc' | 'title_asc' | 'title_desc',
                })
              }
              aria-label="Sort bookmarks"
              className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer pr-1 dark:bg-slate-900/0"
            >
              <option value="created_desc" className="bg-white dark:bg-slate-900">Newest</option>
              <option value="created_asc" className="bg-white dark:bg-slate-900">Oldest</option>
              <option value="title_asc" className="bg-white dark:bg-slate-900">Title A–Z</option>
              <option value="title_desc" className="bg-white dark:bg-slate-900">Title Z–A</option>
            </select>
          </div>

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

      {/* Floating Horizontal Palette Picker Drawer (Scroll Rightward) */}
      {isThemePickerOpen && (
        <div className="glass-modal border-b border-white/50 dark:border-white/10 shadow-2xl px-4 sm:px-6 py-4 animate-in slide-in-from-top-3 duration-200">
          <div className="max-w-7xl mx-auto space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Palette size={16} className="text-sky-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Quick Palette Selector
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  — Scroll rightwards to browse and apply themes live
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsThemePickerOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Close theme drawer"
              >
                <X size={16} />
              </button>
            </div>

            <PaletteCarousel
              selectedPalette={settings.palette || 'default'}
              onSelectPalette={(palette) => updateSettings({ palette })}
              showViewToggle={false}
            />
          </div>
        </div>
      )}
    </div>
  );
}
