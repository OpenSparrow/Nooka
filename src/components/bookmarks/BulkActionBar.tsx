import React, { useState } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import {
  Folder,
  Tag as TagIcon,
  Star,
  Trash2,
  X,
  CheckSquare,
  Square,
  ChevronDown,
  Plus,
  RotateCcw,
} from 'lucide-react';

interface BulkActionBarProps {
  totalVisibleCount?: number;
  visibleIds?: string[];
}

export function BulkActionBar({ totalVisibleCount = 0, visibleIds = [] }: BulkActionBarProps) {
  const {
    selectedBookmarkIds,
    collections,
    clearSelection,
    selectAllBookmarks,
    bulkMoveToCollection,
    bulkAddTags,
    bulkToggleFavorite,
    bulkDelete,
    bulkRestore,
    activeFilter,
  } = useBookmarkStore();

  const [showCollectionMenu, setShowCollectionMenu] = useState(false);
  const [showTagInput, setShowTagInput] = useState(false);
  const [newTagText, setNewTagText] = useState('');

  if (selectedBookmarkIds.length === 0) return null;

  const isTrashView = activeFilter.type === 'trash';
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedBookmarkIds.includes(id));

  const handleSelectAllToggle = () => {
    if (allVisibleSelected) {
      clearSelection();
    } else {
      selectAllBookmarks(visibleIds);
    }
  };

  const handleMoveCollection = async (collectionId: string | null) => {
    await bulkMoveToCollection(collectionId);
    setShowCollectionMenu(false);
  };

  const handleApplyTags = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagText.trim()) return;
    const tags = newTagText.split(',').map((t) => t.trim()).filter(Boolean);
    if (tags.length > 0) {
      await bulkAddTags(tags);
      setNewTagText('');
      setShowTagInput(false);
    }
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-[95vw] sm:max-w-2xl w-full px-2 animate-in fade-in slide-in-from-bottom-5 duration-200">
      <div className="glass-card bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl border border-white/40 dark:border-white/10 shadow-2xl rounded-2xl px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Count & Select All */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleSelectAllToggle}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 glass-pill px-2.5 py-1 rounded-xl transition-colors"
            title={allVisibleSelected ? 'Deselect visible' : 'Select all visible'}
          >
            {allVisibleSelected ? (
              <CheckSquare size={15} className="text-sky-500" />
            ) : (
              <Square size={15} className="text-slate-400" />
            )}
            <span>
              {selectedBookmarkIds.length} <span className="hidden sm:inline">selected</span>
            </span>
          </button>
        </div>

        {/* Center: Action Buttons */}
        <div className="flex items-center gap-1 sm:gap-2 relative">
          {/* Move to Collection */}
          {!isTrashView && (
            <div className="relative">
              <button
                onClick={() => {
                  setShowCollectionMenu(!showCollectionMenu);
                  setShowTagInput(false);
                }}
                className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl glass-pill text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                title="Move to collection"
              >
                <Folder size={14} className="text-sky-500" />
                <span className="hidden md:inline">Move</span>
                <ChevronDown size={12} className="opacity-70" />
              </button>

              {showCollectionMenu && (
                <div
                  className="absolute bottom-full mb-2 left-0 w-48 glass-modal rounded-xl shadow-2xl p-1.5 text-xs z-50 max-h-56 overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-2 py-1 font-bold text-[11px] text-slate-400 uppercase tracking-wider">
                    Move to...
                  </div>
                  <button
                    onClick={() => handleMoveCollection(null)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-sky-500/15 text-slate-700 dark:text-slate-200 font-medium flex items-center gap-2"
                  >
                    <span>Unsorted</span>
                  </button>
                  {collections.map((col) => (
                    <button
                      key={col.id}
                      onClick={() => handleMoveCollection(col.id)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-sky-500/15 text-slate-700 dark:text-slate-200 font-medium flex items-center gap-2 truncate"
                    >
                      <Folder size={13} className="text-sky-500 flex-shrink-0" />
                      <span className="truncate">{col.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Add Tag */}
          {!isTrashView && (
            <div className="relative">
              <button
                onClick={() => {
                  setShowTagInput(!showTagInput);
                  setShowCollectionMenu(false);
                }}
                className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl glass-pill text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                title="Add tags"
              >
                <TagIcon size={14} className="text-indigo-500" />
                <span className="hidden md:inline">Tag</span>
              </button>

              {showTagInput && (
                <form
                  onSubmit={handleApplyTags}
                  className="absolute bottom-full mb-2 left-0 w-64 glass-modal rounded-xl shadow-2xl p-2.5 text-xs z-50"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Add tags to {selectedBookmarkIds.length} items:
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="e.g. dev, design, react"
                      value={newTagText}
                      onChange={(e) => setNewTagText(e.target.value)}
                      className="glass-input flex-1 px-2.5 py-1 text-xs rounded-lg outline-hidden"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 bg-sky-500 hover:bg-sky-600 text-white rounded-lg font-medium transition-colors"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Favorite Toggle */}
          {!isTrashView && (
            <button
              onClick={() => bulkToggleFavorite()}
              className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl glass-pill text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors"
              title="Toggle Favorite"
            >
              <Star size={14} className="fill-amber-500/30 text-amber-500" />
              <span className="hidden md:inline">Star</span>
            </button>
          )}

          {/* Restore in Trash view */}
          {isTrashView && (
            <button
              onClick={() => bulkRestore()}
              className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl glass-pill text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
              title="Restore selected bookmarks"
            >
              <RotateCcw size={14} />
              <span className="hidden md:inline">Restore</span>
            </button>
          )}

          {/* Delete / Trash */}
          <button
            onClick={() => {
              if (isTrashView) {
                if (confirm(`Permanently delete ${selectedBookmarkIds.length} bookmarks?`)) {
                  bulkDelete(true);
                }
              } else {
                bulkDelete(false);
              }
            }}
            className="flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl glass-pill text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
            title={isTrashView ? 'Delete permanently' : 'Move to trash'}
          >
            <Trash2 size={14} />
            <span className="hidden md:inline">{isTrashView ? 'Delete' : 'Trash'}</span>
          </button>
        </div>

        {/* Right: Clear Selection (X) */}
        <button
          onClick={clearSelection}
          className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors flex-shrink-0"
          title="Clear selection"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
