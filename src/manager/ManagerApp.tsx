import React, { useEffect } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Navbar } from '@/components/navbar/Navbar';
import { BookmarkGrid } from '@/components/bookmarks/BookmarkGrid';
import { BookmarkModal } from '@/components/bookmarks/BookmarkModal';
import { CollectionModal } from '@/components/collections/CollectionModal';
import { SettingsModal } from '@/components/settings/SettingsModal';
import { ThemeHandler } from '@/components/layout/ThemeHandler';
import { Loader2, Bookmark as BookmarkIcon } from 'lucide-react';

export function ManagerApp() {
  const { init, isInitialized } = useBookmarkStore();

  useEffect(() => {
    init();
  }, [init]);

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <ThemeHandler />
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-sky-500 flex items-center justify-center text-white shadow-lg shadow-sky-500/30 animate-pulse">
            <BookmarkIcon size={24} className="fill-white" />
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 font-medium">
            <Loader2 size={16} className="animate-spin text-sky-500" />
            <span>Loading your bookmarks...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <ThemeHandler />
      {/* Sidebar navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col min-h-screen">
        <Navbar />
        <div className="flex-1 overflow-y-auto">
          <BookmarkGrid />
        </div>
      </main>

      {/* Modals */}
      <BookmarkModal />
      <CollectionModal />
      <SettingsModal />
    </div>
  );
}
