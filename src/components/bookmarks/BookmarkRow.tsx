import React, { useState } from 'react';
import { Bookmark, Collection } from '@/types';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { formatUrl, formatDate, getFaviconFallback } from '@/lib/utils';
import {
  Star,
  ExternalLink,
  Edit2,
  Trash2,
  RotateCcw,
  Copy,
  Check,
  Folder
} from 'lucide-react';

interface BookmarkRowProps {
  bookmark: Bookmark;
  collection?: Collection;
}

export function BookmarkRow({ bookmark, collection }: BookmarkRowProps) {
  const {
    toggleFavorite,
    deleteBookmark,
    restoreBookmark,
    openModal,
    setActiveFilter,
    selectedBookmarkIds,
    toggleSelectBookmark,
  } = useBookmarkStore();
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);

  const isSelected = selectedBookmarkIds.includes(bookmark.id);
  const hasSelection = selectedBookmarkIds.length > 0;

  const faviconSrc = imgError || !bookmark.favicon ? getFaviconFallback(bookmark.url) : bookmark.favicon;

  const copyUrl = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(bookmark.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDragStart = (e: React.DragEvent) => {
    const ids = isSelected && selectedBookmarkIds.length > 0 ? selectedBookmarkIds : [bookmark.id];
    e.dataTransfer.setData('application/x-nooka-bookmark-ids', JSON.stringify(ids));
    e.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className={`group relative glass-card glass-card-hover rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-all ${
        isSelected ? 'ring-2 ring-sky-500/70 shadow-lg shadow-sky-500/10' : ''
      }`}
    >
      {/* Left: Checkbox, Favicon, Title, Description, Domain */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {/* Bulk Selection Checkbox */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleSelectBookmark(bookmark.id);
          }}
          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all flex-shrink-0 cursor-pointer ${
            isSelected
              ? 'bg-sky-500 text-white shadow-xs'
              : hasSelection
              ? 'bg-white/60 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-600 text-transparent hover:border-sky-400'
              : 'opacity-0 group-hover:opacity-100 bg-white/60 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-600 text-transparent hover:border-sky-400'
          }`}
          title={isSelected ? 'Deselect bookmark' : 'Select bookmark'}
        >
          {isSelected && <Check size={13} strokeWidth={3} />}
        </button>

        <div className="w-7 h-7 rounded-xl bg-white/90 dark:bg-slate-800/90 flex items-center justify-center p-1 overflow-hidden flex-shrink-0 border border-white/60 dark:border-white/10 shadow-xs">
          <img
            src={faviconSrc}
            alt=""
            onError={() => setImgError(true)}
            className="w-4 h-4 object-contain"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 truncate max-w-sm sm:max-w-md transition-colors"
            >
              {bookmark.title}
            </a>
            <span className="text-[11px] text-slate-400 hidden lg:inline font-medium">
              ({formatUrl(bookmark.url)})
            </span>
          </div>

          {bookmark.description && (
            <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-md hidden md:block mt-0.5">
              {bookmark.description}
            </p>
          )}
        </div>
      </div>

      {/* Center: Tags */}
      {bookmark.tags && bookmark.tags.length > 0 && (
        <div className="hidden sm:flex items-center gap-1.5 max-w-xs overflow-hidden">
          {bookmark.tags.slice(0, 3).map((tag) => (
            <button
              key={tag}
              onClick={() => setActiveFilter({ type: 'tag', name: tag })}
              className="text-[10px] font-medium px-2 py-0.5 rounded-lg glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-500 truncate"
            >
              #{tag}
            </button>
          ))}
          {bookmark.tags.length > 3 && (
            <span className="text-[10px] text-slate-400">+{bookmark.tags.length - 3}</span>
          )}
        </div>
      )}

      {/* Right: Collection, Date, and Actions */}
      <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
        {/* Collection */}
        <div className="hidden md:block text-xs text-slate-400 max-w-[110px] truncate">
          {collection ? (
            <button
              onClick={() => setActiveFilter({ type: 'collection', id: collection.id })}
              className="hover:text-sky-500 truncate flex items-center gap-1 font-medium"
            >
              <Folder size={12} className="flex-shrink-0 text-sky-500" />
              <span className="truncate">{collection.name}</span>
            </button>
          ) : (
            <span>Unsorted</span>
          )}
        </div>

        {/* Date */}
        <span className="text-[11px] text-slate-400 hidden xl:inline font-medium">
          {formatDate(bookmark.created_at)}
        </span>

        {/* Action Buttons */}
        <div className="flex items-center gap-1">
          {!bookmark.isTrash && (
            <button
              onClick={() => toggleFavorite(bookmark.id)}
              className={`p-1.5 rounded-xl transition-all ${
                bookmark.isFavorite
                  ? 'text-amber-500 bg-amber-500/15 border border-amber-500/30'
                  : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 glass-pill'
              }`}
              title={bookmark.isFavorite ? 'Remove favorite' : 'Add favorite'}
            >
              <Star
                size={14}
                className={bookmark.isFavorite ? 'fill-amber-500' : ''}
              />
            </button>
          )}

          <button
            onClick={copyUrl}
            title={copied ? 'Copied!' : 'Copy link'}
            className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
          </button>

          {!bookmark.isTrash ? (
            <>
              <button
                onClick={() => openModal('edit_bookmark', bookmark)}
                title="Edit bookmark"
                className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <Edit2 size={13} />
              </button>
              <button
                onClick={() => deleteBookmark(bookmark.id)}
                title="Move to trash"
                className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-red-500 transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => restoreBookmark(bookmark.id)}
                title="Restore bookmark"
                className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <RotateCcw size={13} />
              </button>
              <button
                onClick={() => {
                  if (confirm('Permanently delete this bookmark?')) {
                    deleteBookmark(bookmark.id, true);
                  }
                }}
                title="Delete permanently"
                className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-red-500 transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
