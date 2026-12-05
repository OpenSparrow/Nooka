import React, { useState } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Collection } from '@/types';
import {
  Bookmark,
  Star,
  Inbox,
  Trash2,
  Folder,
  ChevronRight,
  ChevronDown,
  Plus,
  Settings,
  RefreshCw,
  LogOut,
  FolderTree,
  MoreVertical,
  Code,
  Palette,
  Wrench,
  BookOpen,
  Globe,
  Briefcase,
  Heart,
  FileText,
  X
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

export function Sidebar() {
  const {
    user,
    bookmarks,
    collections,
    tags,
    activeFilter,
    setActiveFilter,
    openModal,
    deleteCollection,
    deleteTag,
    moveBookmarksToCollection,
    clearSelection,
    syncStatus,
    syncWithGist,
    isMobileSidebarOpen,
    setMobileSidebarOpen,
    logout,
  } = useBookmarkStore();

  const [collapsedCols, setCollapsedCols] = useState<Record<string, boolean>>({});
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

  const handleDropOnTarget = async (e: React.DragEvent, targetCollectionId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverTarget(null);
    const raw = e.dataTransfer.getData('application/x-nooka-bookmark-ids');
    if (!raw) return;
    try {
      const ids = JSON.parse(raw) as string[];
      if (Array.isArray(ids) && ids.length > 0) {
        await moveBookmarksToCollection(ids, targetCollectionId);
        clearSelection();
      }
    } catch {
      // Ignore malformed drag payload
    }
  };

  const toggleCollapse = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedCols((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const nonTrashBookmarks = bookmarks.filter((b) => !b.isTrash);
  const totalCount = nonTrashBookmarks.length;
  const favoritesCount = nonTrashBookmarks.filter((b) => b.isFavorite).length;
  const unsortedCount = nonTrashBookmarks.filter((b) => !b.collectionId).length;
  const trashCount = bookmarks.filter((b) => b.isTrash).length;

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

  const countForTag = (tagName: string): number => {
    return nonTrashBookmarks.filter((b) => b.tags.some((t) => t.toLowerCase() === tagName.toLowerCase())).length;
  };

  const rootCollections = collections.filter(
    (c) => !c.parentId || !collections.some((p) => p.id === c.parentId)
  );

  const getChildren = (parentId: string) => collections.filter((c) => c.parentId === parentId);

  const renderCollectionTree = (col: Collection, depth = 0) => {
    const children = getChildren(col.id);
    const hasChildren = children.length > 0;
    const isCollapsed = Boolean(collapsedCols[col.id]);
    const isSelected = activeFilter.type === 'collection' && activeFilter.id === col.id;
    const isDropActive = dragOverTarget === col.id;
    const count = countForCollection(col.id);
    const IconComponent = (col.icon && ICON_MAP[col.icon]) || Folder;

    return (
      <div key={col.id} className="select-none">
        <div
          onClick={() => setActiveFilter({ type: 'collection', id: col.id })}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/x-nooka-bookmark-ids')) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dragOverTarget !== col.id) setDragOverTarget(col.id);
            }
          }}
          onDragLeave={() => {
            if (dragOverTarget === col.id) setDragOverTarget(null);
          }}
          onDrop={(e) => handleDropOnTarget(e, col.id)}
          className={`group relative flex items-center justify-between px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer transition-all duration-200 ${
            isDropActive
              ? 'bg-sky-500/25 text-sky-700 dark:text-sky-200 ring-2 ring-sky-500/70'
              : isSelected
              ? 'bg-sky-500/15 dark:bg-sky-400/15 text-sky-700 dark:text-sky-300 font-semibold border border-sky-500/30 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-white/40 dark:hover:bg-slate-800/40 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
          }`}
          style={{ paddingLeft: `${12 + depth * 14}px` }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {hasChildren ? (
              <button
                onClick={(e) => toggleCollapse(col.id, e)}
                className="p-0.5 -ml-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
              >
                {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
              </button>
            ) : (
              <span className="w-3 inline-block" />
            )}

            <span
              className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-1 ring-white/50 shadow-xs"
              style={{ backgroundColor: col.color || '#3b82f6' }}
            />

            <IconComponent size={14} className="flex-shrink-0 opacity-80" />
            <span className="truncate">{col.name}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-normal px-1.5 py-0.2 rounded-md glass-pill">
              {count}
            </span>

            {/* Collection Actions Menu */}
            <div className="relative">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveMenuId(activeMenuId === col.id ? null : col.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md transition-opacity"
              >
                <MoreVertical size={13} />
              </button>

              {activeMenuId === col.id && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-6 z-50 w-44 glass-modal rounded-xl shadow-xl py-1 text-xs"
                >
                  <button
                    onClick={() => {
                      setActiveMenuId(null);
                      openModal('edit_collection', col);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-sky-500/10 text-slate-700 dark:text-slate-200"
                  >
                    Edit Collection
                  </button>
                  <button
                    onClick={() => {
                      setActiveMenuId(null);
                      openModal('add_collection');
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-sky-500/10 text-slate-700 dark:text-slate-200"
                  >
                    Add Subcollection
                  </button>
                  <button
                    onClick={() => {
                      setActiveMenuId(null);
                      if (confirm(`Delete collection "${col.name}"? Bookmarks inside will move to Unsorted.`)) {
                        deleteCollection(col.id);
                      }
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-red-500/10 text-red-600 dark:text-red-400"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div className="mt-0.5 space-y-0.5">
            {children.map((child) => renderCollectionTree(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {isMobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 h-full w-64 md:w-64 glass-panel border-r border-white/50 dark:border-white/10 flex flex-col shrink-0 transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="px-4 py-4 border-b border-white/40 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-md shadow-sky-500/25 ring-1 ring-white/40">
              <Bookmark size={17} className="fill-white" />
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-slate-900 dark:text-white leading-none">
                Nooka
              </h1>
              <p className="text-[10px] text-sky-600 dark:text-sky-400 font-medium mt-0.5">
                GitHub Gist Sync
              </p>
            </div>
          </div>

          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="md:hidden text-slate-400 hover:text-slate-600 p-1"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Content */}
        <div className="flex-1 overflow-y-auto px-3 py-3.5 space-y-5 scrollbar-thin">
          {/* Quick Views */}
          <div className="space-y-1">
            <button
              onClick={() => setActiveFilter({ type: 'all' })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                activeFilter.type === 'all'
                  ? 'bg-sky-500/15 dark:bg-sky-400/15 text-sky-700 dark:text-sky-300 font-semibold border border-sky-500/30 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-white/40 dark:hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Bookmark size={15} className="opacity-80" />
                <span>All Bookmarks</span>
              </div>
              <span className="text-xs text-slate-400 font-normal px-1.5 py-0.2 rounded-md glass-pill">{totalCount}</span>
            </button>

            <button
              onClick={() => setActiveFilter({ type: 'favorites' })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                activeFilter.type === 'favorites'
                  ? 'bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-300 font-semibold border border-amber-500/30 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-white/40 dark:hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Star size={15} className="text-amber-500 fill-amber-500/30 opacity-90" />
                <span>Favorites</span>
              </div>
              <span className="text-xs text-slate-400 font-normal px-1.5 py-0.2 rounded-md glass-pill">{favoritesCount}</span>
            </button>

            <button
              onClick={() => setActiveFilter({ type: 'unsorted' })}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('application/x-nooka-bookmark-ids')) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverTarget !== 'unsorted') setDragOverTarget('unsorted');
                }
              }}
              onDragLeave={() => {
                if (dragOverTarget === 'unsorted') setDragOverTarget(null);
              }}
              onDrop={(e) => handleDropOnTarget(e, null)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                dragOverTarget === 'unsorted'
                  ? 'bg-sky-500/25 text-sky-700 dark:text-sky-200 ring-2 ring-sky-500/70'
                  : activeFilter.type === 'unsorted'
                  ? 'bg-sky-500/15 dark:bg-sky-400/15 text-sky-700 dark:text-sky-300 font-semibold border border-sky-500/30 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-white/40 dark:hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Inbox size={15} className="opacity-80" />
                <span>Unsorted</span>
              </div>
              <span className="text-xs text-slate-400 font-normal px-1.5 py-0.2 rounded-md glass-pill">{unsortedCount}</span>
            </button>

            <button
              onClick={() => setActiveFilter({ type: 'trash' })}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                activeFilter.type === 'trash'
                  ? 'bg-red-500/15 dark:bg-red-400/15 text-red-700 dark:text-red-300 font-semibold border border-red-500/30 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-white/40 dark:hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Trash2 size={15} className="opacity-80 text-red-500" />
                <span>Trash</span>
              </div>
              <span className="text-xs text-slate-400 font-normal px-1.5 py-0.2 rounded-md glass-pill">{trashCount}</span>
            </button>
          </div>

          {/* Collections Section */}
          <div>
            <div className="flex items-center justify-between px-3 mb-2">
              <span className="text-[11px] uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500">
                Collections
              </span>
              <button
                onClick={() => openModal('add_collection')}
                title="Create Collection"
                className="glass-pill p-1 text-slate-500 dark:text-slate-400 hover:text-sky-500 rounded-lg transition-colors"
              >
                <Plus size={13} />
              </button>
            </div>

            <div className="space-y-0.5">
              {rootCollections.length === 0 ? (
                <div className="px-3 py-2 text-xs text-slate-400 italic">No collections yet</div>
              ) : (
                rootCollections.map((col) => renderCollectionTree(col))
              )}
            </div>
          </div>

          {/* Tags Section */}
          {tags.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-3 mb-2">
                <span className="text-[11px] uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500">
                  Tags
                </span>
                <span className="text-[11px] text-slate-400">{tags.length}</span>
              </div>

              <div className="space-y-0.5">
                {tags.map((tag) => {
                  const isSelected = activeFilter.type === 'tag' && activeFilter.name === tag.name;
                  const count = countForTag(tag.name);
                  return (
                    <div
                      key={tag.id}
                      onClick={() => setActiveFilter({ type: 'tag', name: tag.name })}
                      className={`group flex items-center justify-between px-3 py-1.5 rounded-xl text-xs cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-sky-500/15 dark:bg-sky-400/15 text-sky-700 dark:text-sky-300 font-semibold border border-sky-500/30'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-white/40 dark:hover:bg-slate-800/40 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0 ring-1 ring-white/50"
                          style={{ backgroundColor: tag.color || '#6366f1' }}
                        />
                        <span className="truncate font-medium">#{tag.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-slate-400 px-1.5 py-0.2 rounded-md glass-pill">{count}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Delete tag "#${tag.name}"?`)) {
                              deleteTag(tag.name);
                            }
                          }}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 p-0.5"
                          title="Remove tag"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Glass Footer */}
        <div className="p-3 border-t border-white/40 dark:border-white/10 space-y-2">
          {/* Sync status card */}
          <div className="glass-panel flex items-center justify-between px-3 py-2 rounded-xl text-xs">
            <div className="flex items-center gap-2">
              <RefreshCw
                size={13}
                className={`${
                  syncStatus === 'syncing'
                    ? 'animate-spin text-sky-500'
                    : syncStatus === 'error'
                    ? 'text-red-500'
                    : syncStatus === 'offline'
                    ? 'text-amber-500'
                    : 'text-emerald-500'
                }`}
              />
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 capitalize">
                {syncStatus === 'syncing' ? 'Syncing...' : syncStatus === 'offline' ? 'Offline' : syncStatus === 'error' ? 'Sync error' : 'Gist Synced'}
              </span>
            </div>

            <button
              onClick={() => syncWithGist(true)}
              disabled={syncStatus === 'syncing'}
              title="Force Sync Now"
              className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50 font-medium"
            >
              Sync
            </button>
          </div>

          {/* User Profile Bar */}
          {user ? (
            <div className="glass-panel flex items-center justify-between px-2.5 py-1.5 rounded-xl">
              <a
                href={user.html_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 min-w-0 flex-1 hover:opacity-80 transition-opacity"
              >
                <img
                  src={user.avatar_url || 'https://github.githubassets.com/favicons/favicon.svg'}
                  alt={user.login}
                  className="w-7 h-7 rounded-full ring-2 ring-sky-500/30 object-cover"
                />
                <div className="truncate">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {user.name || user.login}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">@{user.login}</p>
                </div>
              </a>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActiveFilter({ type: 'settings' })}
                  title="Settings & Export"
                  className={`p-1.5 rounded-lg transition-colors ${
                    activeFilter.type === 'settings'
                      ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 font-semibold'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white/40 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Settings size={15} />
                </button>
                <button
                  onClick={async () => {
                    await logout();
                  }}
                  title="Sign out"
                  className="p-1.5 text-slate-500 hover:text-red-500 rounded-lg hover:bg-red-500/10 transition-colors"
                >
                  <LogOut size={15} />
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setActiveFilter({ type: 'settings' })}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-md shadow-sky-500/25 transition-all cursor-pointer"
            >
              Connect GitHub Gist
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
