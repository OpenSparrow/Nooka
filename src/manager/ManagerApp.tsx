import React, { useEffect } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { Navbar } from '@/components/navbar/Navbar';
import { BookmarkGrid } from '@/components/bookmarks/BookmarkGrid';
import { BookmarkModal } from '@/components/bookmarks/BookmarkModal';
import { CollectionModal } from '@/components/collections/CollectionModal';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { ConflictResolutionModal } from '@/components/sync/ConflictResolutionModal';
import { SearchModal } from '@/components/search/SearchModal';
import { ThemeHandler } from '@/components/layout/ThemeHandler';
import { AuroraCanvas } from '@/components/layout/AuroraCanvas';
import { MobileLogin } from '@/mobile/MobileLogin';
import { isHotkeyMatch } from '@/lib/hotkey';
import { Loader2, Bookmark as BookmarkIcon } from 'lucide-react';

interface ManagerAppProps {
  requireAuthentication?: boolean;
}

export function ManagerApp({ requireAuthentication = false }: ManagerAppProps) {
  const { init, isInitialized, isAuthenticated, activeFilter, settings, setSearchOpen } =
    useBookmarkStore();

  useEffect(() => {
    init();
  }, [init]);

  // Global hotkey listener for opening search modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const hotkey = settings.searchHotkey || 'ctrl+k';
      if (isHotkeyMatch(e, hotkey)) {
        e.preventDefault();
        e.stopPropagation();
        setSearchOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [settings.searchHotkey, setSearchOpen]);

  if (!isInitialized) {
    return (
      <div className="relative min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
        <AuroraCanvas />
        <ThemeHandler />
        <div className="relative z-10 glass-card p-8 rounded-3xl flex flex-col items-center gap-3 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/30 animate-pulse ring-1 ring-white/50">
            <BookmarkIcon size={26} className="fill-white" />
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-semibold">
            <Loader2 size={16} className="animate-spin text-sky-500" />
            <span>Loading your bookmarks...</span>
          </div>
        </div>
      </div>
    );
  }

  if (requireAuthentication && !isAuthenticated) {
    return <MobileLogin />;
  }

  return (
    <div className="relative flex h-screen h-[100dvh] w-full bg-slate-100/70 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Aurora mesh light canvas in background */}
      <AuroraCanvas />
      <ThemeHandler />

      {/* Sidebar navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
        {activeFilter.type === 'settings' ? (
          <SettingsPage />
        ) : (
          <>
            <Navbar />
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              <BookmarkGrid />
            </div>
          </>
        )}
      </main>

      {/* Glass Modals */}
      <BookmarkModal />
      <CollectionModal />
      <ConflictResolutionModal />
      <SearchModal />
    </div>
  );
}
