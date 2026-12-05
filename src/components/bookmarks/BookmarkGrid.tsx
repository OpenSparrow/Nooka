import React, { useEffect, useMemo, useState } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { BookmarkCard } from './BookmarkCard';
import { BookmarkRow } from './BookmarkRow';
import { BulkActionBar } from './BulkActionBar';
import { matchesBookmarkSearch } from '@/lib/utils';
import { Plus, BookmarkX, Trash2 } from 'lucide-react';

const PAGE_SIZE = 60;

export function BookmarkGrid() {
  const {
    bookmarks,
    collections,
    activeFilter,
    searchQuery,
    viewMode,
    settings,
    openModal,
    emptyTrash,
  } = useBookmarkStore();

  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [activeFilter, searchQuery, settings.sortBy]);

  const collectionMap = useMemo(() => {
    return new Map(collections.map((c) => [c.id, c]));
  }, [collections]);

  const filteredBookmarks = useMemo(() => {
    return bookmarks.filter((bm) => {
      if (activeFilter.type === 'trash') {
        if (!bm.isTrash) return false;
      } else {
        if (bm.isTrash) return false;
      }

      if (activeFilter.type === 'favorites') {
        if (!bm.isFavorite) return false;
      } else if (activeFilter.type === 'unsorted') {
        if (bm.collectionId !== null) return false;
      } else if (activeFilter.type === 'collection') {
        const validCollectionIds = new Set<string>([activeFilter.id]);
        let added = true;
        while (added) {
          added = false;
          for (const c of collections) {
            if (c.parentId && validCollectionIds.has(c.parentId) && !validCollectionIds.has(c.id)) {
              validCollectionIds.add(c.id);
              added = true;
            }
          }
        }
        if (!bm.collectionId || !validCollectionIds.has(bm.collectionId)) return false;
      } else if (activeFilter.type === 'tag') {
        if (!bm.tags.some((t) => t.toLowerCase() === activeFilter.name.toLowerCase())) return false;
      }

      if (searchQuery.trim() && !matchesBookmarkSearch(bm, searchQuery)) {
        return false;
      }

      return true;
    });
  }, [bookmarks, collections, activeFilter, searchQuery]);

  const sortedBookmarks = useMemo(() => {
    const list = [...filteredBookmarks];
    const sortBy = settings.sortBy || 'created_desc';

    list.sort((a, b) => {
      if (sortBy === 'created_desc') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      } else if (sortBy === 'created_asc') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      } else if (sortBy === 'title_asc') {
        return (a.title || '').localeCompare(b.title || '');
      } else if (sortBy === 'title_desc') {
        return (b.title || '').localeCompare(a.title || '');
      }
      return 0;
    });

    return list;
  }, [filteredBookmarks, settings.sortBy]);

  const displayedBookmarks = useMemo(() => {
    return sortedBookmarks.slice(0, visibleLimit);
  }, [sortedBookmarks, visibleLimit]);

  const isTrashView = activeFilter.type === 'trash';

  if (sortedBookmarks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[440px] p-8 text-center">
        <div className="glass-card p-8 rounded-3xl max-w-sm flex flex-col items-center shadow-lg">
          <div className="w-16 h-16 rounded-2xl bg-sky-500/15 border border-sky-500/25 flex items-center justify-center text-sky-500 mb-4 shadow-sm">
            <BookmarkX size={32} />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">
            {searchQuery ? 'No bookmarks found' : isTrashView ? 'Trash is empty' : 'No bookmarks here'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
            {searchQuery
              ? `No bookmarks match "${searchQuery}". Try a different keyword or tag.`
              : isTrashView
              ? 'Bookmarks moved to trash will appear here.'
              : 'Save links, articles, and dev tools to your private GitHub Gist.'}
          </p>

          {!isTrashView && !searchQuery && (
            <button
              onClick={() => openModal('add_bookmark')}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-md shadow-sky-500/25 transition-all"
            >
              <Plus size={16} />
              <span>Add First Bookmark</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* Trash notification banner */}
      {isTrashView && (
        <div className="flex items-center justify-between p-3.5 bg-red-500/10 border border-red-500/25 backdrop-blur-md rounded-2xl text-xs sm:text-sm text-red-700 dark:text-red-300 shadow-xs">
          <div className="flex items-center gap-2">
            <Trash2 size={16} className="text-red-500 flex-shrink-0" />
            <span>Bookmarks in Trash can be restored or permanently removed.</span>
          </div>
          <button
            onClick={() => {
              if (confirm('Permanently delete all items in trash?')) {
                emptyTrash();
              }
            }}
            className="font-bold text-red-600 dark:text-red-400 hover:underline flex-shrink-0 ml-3"
          >
            Empty Trash
          </button>
        </div>
      )}

      {/* Grid or List Layout */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {displayedBookmarks.map((bm) => (
            <BookmarkCard
              key={bm.id}
              bookmark={bm}
              collection={bm.collectionId ? collectionMap.get(bm.collectionId) : undefined}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {displayedBookmarks.map((bm) => (
            <BookmarkRow
              key={bm.id}
              bookmark={bm}
              collection={bm.collectionId ? collectionMap.get(bm.collectionId) : undefined}
            />
          ))}
        </div>
      )}

      {/* Pagination Load More */}
      {sortedBookmarks.length > visibleLimit && (
        <div className="flex justify-center pt-2 pb-6">
          <button
            onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
            className="glass-pill px-5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
          >
            Load more ({sortedBookmarks.length - visibleLimit} remaining)
          </button>
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      <BulkActionBar
        totalVisibleCount={sortedBookmarks.length}
        visibleIds={sortedBookmarks.map((b) => b.id)}
      />
    </div>
  );
}
