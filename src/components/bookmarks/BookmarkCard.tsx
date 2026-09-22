'use client';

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
  const { toggleFavorite, deleteBookmark, restoreBookmark, openModal, setActiveFilter } = useBookmarkStore();
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const faviconSrc = imgError || !bookmark.favicon ? getFaviconFallback(bookmark.url) : bookmark.favicon;

  const copyUrl = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(bookmark.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:shadow-md hover:border-sky-300 dark:hover:border-sky-800 transition-all">
      <div>
        {/* Top bar: Favicon, Domain, and Favorite button */}
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center overflow-hidden flex-shrink-0">
              <img
                src={faviconSrc}
                alt=""
                onError={() => setImgError(true)}
                className="w-4 h-4 object-contain"
              />
            </div>
            <span className="text-xs font-medium text-slate-400 dark:text-slate-400 truncate">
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
                className="p-1 rounded text-slate-300 hover:text-amber-500 dark:text-slate-600 dark:hover:text-amber-400 transition-colors"
                title={bookmark.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              >
                <Star
                  size={15}
                  className={bookmark.isFavorite ? 'text-amber-500 fill-amber-500' : ''}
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
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <MoreVertical size={15} />
              </button>

              {menuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-6 z-30 w-36 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg py-1 text-xs"
                >
                  <button
                    onClick={(e) => {
                      copyUrl(e);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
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
                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      >
                        <Edit2 size={13} />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          deleteBookmark(bookmark.id);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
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
                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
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
                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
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
          className="group/link block font-semibold text-sm sm:text-base text-slate-800 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 line-clamp-2 leading-snug mb-1.5 transition-colors"
        >
          {bookmark.title}
          <ExternalLink
            size={12}
            className="inline-block ml-1.5 opacity-0 group-hover/link:opacity-100 transition-opacity text-sky-500"
          />
        </a>

        {/* Description snippet */}
        {bookmark.description && (
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mb-3">
            {bookmark.description}
          </p>
        )}
      </div>

      {/* Footer: Tags, Collection, and Date */}
      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
        {/* Tag chips */}
        {bookmark.tags && bookmark.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {bookmark.tags.slice(0, 4).map((tag) => (
              <button
                key={tag}
                onClick={() => setActiveFilter({ type: 'tag', name: tag })}
                className="text-[11px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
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
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          {collection ? (
            <button
              onClick={() => setActiveFilter({ type: 'collection', id: collection.id })}
              className="flex items-center gap-1 hover:text-sky-500 transition-colors truncate max-w-[140px]"
            >
              <Folder size={11} className="flex-shrink-0" />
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
