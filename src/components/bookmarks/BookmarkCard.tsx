import React, { useState } from 'react';
import { Bookmark, Collection } from '@/types';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { formatUrl, formatDate, getFaviconFallback } from '@/lib/utils';
import {
  Star,
  ExternalLink,
  MoreVertical,
  Edit2,
  Trash2,
  RotateCcw,
  Copy,
  Check,
  Folder
} from 'lucide-react';

interface BookmarkCardProps {
  bookmark: Bookmark;
  collection?: Collection;
}

export function BookmarkCard({ bookmark, collection }: BookmarkCardProps) {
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
  const [menuOpen, setMenuOpen] = useState(false);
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
      className={`group relative glass-card glass-card-hover rounded-2xl p-4 flex flex-col justify-between transition-all ${
        isSelected ? 'ring-2 ring-sky-500/70 shadow-lg shadow-sky-500/10' : ''
      }`}
    >
      <div>
        {/* Top bar: Favicon, Domain, and Favorite button */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            {/* Selection Checkbox */}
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
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
              {formatUrl(bookmark.url)}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {!bookmark.isTrash && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(bookmark.id);
                }}
                className={`p-1.5 rounded-xl transition-all ${
                  bookmark.isFavorite
                    ? 'text-amber-500 bg-amber-500/15 border border-amber-500/30'
                    : 'text-slate-300 dark:text-slate-600 hover:text-amber-500 glass-pill'
                }`}
                title={bookmark.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              >
                <Star
                  size={14}
                  className={bookmark.isFavorite ? 'fill-amber-500' : ''}
                />
              </button>
            )}

            {/* Context menu */}
            <div className="relative">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(!menuOpen);
                }}
                className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <MoreVertical size={14} />
              </button>

              {menuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-7 z-30 w-38 glass-modal rounded-xl shadow-xl py-1 text-xs"
                >
                  <button
                    onClick={(e) => {
                      copyUrl(e);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-sky-500/10 text-slate-700 dark:text-slate-200"
                  >
                    {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    <span>{copied ? 'Copied' : 'Copy link'}</span>
                  </button>

                  {!bookmark.isTrash ? (
                    <>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          openModal('edit_bookmark', bookmark);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-sky-500/10 text-slate-700 dark:text-slate-200"
                      >
                        <Edit2 size={13} />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          deleteBookmark(bookmark.id);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-red-500/10 text-red-600 dark:text-red-400"
                      >
                        <Trash2 size={13} />
                        <span>Move to trash</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          restoreBookmark(bookmark.id);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-sky-500/10 text-slate-700 dark:text-slate-200"
                      >
                        <RotateCcw size={13} />
                        <span>Restore</span>
                      </button>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          if (confirm('Permanently delete this bookmark?')) {
                            deleteBookmark(bookmark.id, true);
                          }
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-red-500/10 text-red-600 dark:text-red-400"
                      >
                        <Trash2 size={13} />
                        <span>Delete permanently</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Title and external link */}
        <a
          href={bookmark.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group/link block font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 line-clamp-2 leading-snug mb-1.5 transition-colors"
        >
          {bookmark.title}
          <ExternalLink
            size={12}
            className="inline-block ml-1.5 opacity-0 group-hover/link:opacity-100 transition-opacity text-sky-500"
          />
        </a>

        {/* Description snippet */}
        {bookmark.description && (
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mb-3 leading-relaxed">
            {bookmark.description}
          </p>
        )}
      </div>

      {/* Footer: Tags, Collection, and Date */}
      <div className="mt-3 pt-3 border-t border-white/40 dark:border-white/5 space-y-2.5">
        {/* Tag chips */}
        {bookmark.tags && bookmark.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {bookmark.tags.slice(0, 4).map((tag) => (
              <button
                key={tag}
                onClick={() => setActiveFilter({ type: 'tag', name: tag })}
                className="text-[10px] font-medium px-2 py-0.5 rounded-lg glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-all"
              >
                #{tag}
              </button>
            ))}
            {bookmark.tags.length > 4 && (
              <span className="text-[10px] text-slate-400 self-center">
                +{bookmark.tags.length - 4}
              </span>
            )}
          </div>
        )}

        {/* Collection & Date */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
          {collection ? (
            <button
              onClick={() => setActiveFilter({ type: 'collection', id: collection.id })}
              className="flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-sky-500 transition-colors truncate max-w-[140px]"
            >
              <Folder size={11} className="flex-shrink-0 text-sky-500" />
              <span className="truncate">{collection.name}</span>
            </button>
          ) : (
            <span>Unsorted</span>
          )}

          <span>{formatDate(bookmark.created_at)}</span>
        </div>
      </div>
    </div>
  );
}
