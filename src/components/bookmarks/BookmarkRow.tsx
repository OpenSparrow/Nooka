'use client';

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
  const { toggleFavorite, deleteBookmark, restoreBookmark, openModal, setActiveFilter } = useBookmarkStore();
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);

  const faviconSrc = imgError || !bookmark.favicon ? getFaviconFallback(bookmark.url) : bookmark.favicon;

  const copyUrl = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(bookmark.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative bg-white dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 hover:border-sky-300 dark:hover:border-sky-800 hover:shadow-xs transition-all">
      {/* Left: Favicon, Title, Description, Domain */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center overflow-hidden flex-shrink-0">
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
              className="font-medium text-xs sm:text-sm text-slate-800 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 truncate max-w-sm sm:max-w-md"
            >
              {bookmark.title}
            </a>
            <span className="text-[11px] text-slate-400 hidden lg:inline">
              ({formatUrl(bookmark.url)})
            </span>
          </div>

          {bookmark.description && (
            <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-md hidden md:block">
              {bookmark.description}
            </p>
          )}
        </div>
      </div>

      {/* Center: Tags */}
      {bookmark.tags && bookmark.tags.length > 0 && (
        <div className="hidden sm:flex items-center gap-1 max-w-xs overflow-hidden">
          {bookmark.tags.slice(0, 3).map((tag) => (
            <button
              key={tag}
              onClick={() => setActiveFilter({ type: 'tag', name: tag })}
              className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-sky-500 truncate"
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
        <div className="hidden md:block text-xs text-slate-400 max-w-[100px] truncate">
          {collection ? (
            <button
              onClick={() => setActiveFilter({ type: 'collection', id: collection.id })}
              className="hover:text-sky-500 truncate flex items-center gap-1"
            >
              <Folder size={12} className="flex-shrink-0" />
              <span className="truncate">{collection.name}</span>
            </button>
          ) : (
            <span>Unsorted</span>
          )}
        </div>

        {/* Date */}
        <span className="text-[11px] text-slate-400 hidden xl:inline">
          {formatDate(bookmark.created_at)}
        </span>

        {/* Action Buttons */}
        <div className="flex items-center gap-1">
          {!bookmark.isTrash && (
            <button
              onClick={() => toggleFavorite(bookmark.id)}
              className="p-1 text-slate-300 hover:text-amber-500 dark:text-slate-600 dark:hover:text-amber-400 rounded"
              title={bookmark.isFavorite ? 'Remove favorite' : 'Add favorite'}
            >
              <Star
                size={15}
                className={bookmark.isFavorite ? 'text-amber-500 fill-amber-500' : ''}
              />
            </button>
          )}

          <button
            onClick={copyUrl}
            title={copied ? 'Copied!' : 'Copy link'}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
          </button>

          {!bookmark.isTrash ? (
            <>
              <button
                onClick={() => openModal('edit_bookmark', bookmark)}
                title="Edit bookmark"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
              >
                <Edit2 size={14} />
              </button>
              <button
                onClick={() => deleteBookmark(bookmark.id)}
                title="Move to trash"
                className="p-1 text-slate-400 hover:text-red-500 rounded"
              >
                <Trash2 size={14} />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => restoreBookmark(bookmark.id)}
                title="Restore bookmark"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
              >
                <RotateCcw size={14} />
              </button>
              <button
                onClick={() => {
                  if (confirm('Permanently delete this bookmark?')) {
                    deleteBookmark(bookmark.id, true);
                  }
                }}
                title="Delete permanently"
                className="p-1 text-slate-400 hover:text-red-500 rounded"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
