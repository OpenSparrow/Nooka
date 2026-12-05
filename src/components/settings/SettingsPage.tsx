import React, { useState, useRef, useEffect } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { ThemePalette } from '@/types';
import {
  Settings as SettingsIcon,
  Sliders,
  Palette,
  ArrowUpDown,
  User,
  Info,
  Sun,
  Moon,
  Laptop,
  Download,
  Upload,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  FileCode,
  Globe,
  Database,
  CheckCircle2,
  AlertCircle,
  Check,
  Layers,
  Sparkles,
  Trash2,
  GitMerge,
  History,
  Link2,
  X,
  ArrowLeft,
  LayoutGrid,
  List,
  FolderTree,
  Tag as TagIcon,
  Bookmark as BookmarkIcon,
  Key,
  Shield,
  Zap,
  Menu,
  Keyboard,
  RotateCcw,
} from 'lucide-react';
import { parseNetscapeBookmarks, exportToNetscapeHTML } from '@/lib/htmlBookmarks';
import { importRaindropExport } from '@/lib/raindropImporter';
import { formatDate } from '@/lib/utils';
import { normalizeHotkeyFromEvent, formatHotkeyDisplay, getHotkeyKeyBadges } from '@/lib/hotkey';
import { ClearVaultView } from './ClearVaultView';
import { RulesManagerView } from '@/components/rules/RulesManagerView';
import { THEMES } from '@/lib/themes';
import { PaletteCarousel } from './PaletteCarousel';


type SettingsSection = 'general' | 'appearance' | 'import_export' | 'account' | 'about';

export function SettingsPage() {
  const {
    user,
    bookmarks,
    collections,
    tags,
    rules,
    settings,
    syncStatus,
    lastSyncedAt,
    syncLogs,
    activeConflict,
    syncErrorMessage,
    syncWithGist,
    forceSyncNow,
    relinkGist,
    clearSyncError,
    exportData,
    importData,
    updateSettings,
    loginWithToken,
    logout,
    setActiveFilter,
    setMobileSidebarOpen,
  } = useBookmarkStore();

  const [activeSection, setActiveSection] = useState<SettingsSection>('general');
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [patToken, setPatToken] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [patError, setPatError] = useState('');

  const [showRelinkModal, setShowRelinkModal] = useState(false);
  const [relinkGistInput, setRelinkGistInput] = useState('');
  const [relinkError, setRelinkError] = useState('');
  const [isRelinking, setIsRelinking] = useState(false);

  const [showClearVaultInline, setShowClearVaultInline] = useState(false);
  const [isRecordingHotkey, setIsRecordingHotkey] = useState(false);
  const [recordedPreview, setRecordedPreview] = useState<string | null>(null);

  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const htmlFileInputRef = useRef<HTMLInputElement>(null);
  const raindropFileInputRef = useRef<HTMLInputElement>(null);

  const updateSetting = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    updateSettings({ [key]: value });
  };

  useEffect(() => {
    if (!isRecordingHotkey) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setIsRecordingHotkey(false);
        setRecordedPreview(null);
        return;
      }

      // If only modifier keys are pressed, update the live preview
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
        const modifiers: string[] = [];
        if (e.ctrlKey) modifiers.push('Ctrl');
        if (e.altKey) modifiers.push('Alt');
        if (e.shiftKey) modifiers.push('Shift');
        if (e.metaKey) modifiers.push('Cmd');
        setRecordedPreview(modifiers.join(' + ') + ' + ...');
        return;
      }

      const combo = normalizeHotkeyFromEvent(e);
      if (combo) {
        updateSetting('searchHotkey', combo);
        setIsRecordingHotkey(false);
        setRecordedPreview(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [isRecordingHotkey]);

  const handleExportJSON = () => {
    const data = exportData();
    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nooka-bookmarks-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportHTML = () => {
    const htmlString = exportToNetscapeHTML(bookmarks, collections);
    const blob = new Blob([htmlString], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookmarks-${new Date().toISOString().split('T')[0]}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleJSONFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportStatus(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (!parsed.bookmarks && !parsed.collections) {
        throw new Error('Invalid Nooka JSON backup file.');
      }

      await importData(parsed, false);
      setImportStatus({
        type: 'success',
        message: `Imported successfully: ${(parsed.bookmarks || []).length} bookmarks and ${(parsed.collections || []).length} collections.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse JSON file.';
      setImportStatus({ type: 'error', message: msg });
    } finally {
      setIsImporting(false);
      if (jsonFileInputRef.current) jsonFileInputRef.current.value = '';
    }
  };

  const handleHTMLFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportStatus(null);
    try {
      const htmlText = await file.text();
      const { bookmarks: parsedBookmarks, collections: parsedCollections, tags: parsedTags } = parseNetscapeBookmarks(htmlText);

      if (!parsedBookmarks.length && !parsedCollections.length) {
        throw new Error('No valid bookmarks or folders found in this HTML file.');
      }

      await importData({ bookmarks: parsedBookmarks, collections: parsedCollections, tags: parsedTags }, false);
      setImportStatus({
        type: 'success',
        message: `Imported ${parsedBookmarks.length} browser bookmarks, ${parsedCollections.length} folders, and ${(parsedTags || []).length} tags successfully!`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse bookmark HTML file.';
      setImportStatus({ type: 'error', message: msg });
    } finally {
      setIsImporting(false);
      if (htmlFileInputRef.current) htmlFileInputRef.current.value = '';
    }
  };

  const handleRaindropFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportStatus(null);
    try {
      const text = await file.text();
      const result = importRaindropExport(text, file.name);

      if (!result.bookmarks.length && !result.collections.length) {
        throw new Error('No valid bookmarks or collections found in this Raindrop.io export.');
      }

      await importData({ bookmarks: result.bookmarks, collections: result.collections }, false);
      setImportStatus({
        type: 'success',
        message: `Raindrop.io export imported! Added ${result.stats.totalBookmarks} bookmarks, ${result.stats.totalCollections} nested collections, and ${result.stats.totalTags} tags.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to import Raindrop.io file.';
      setImportStatus({ type: 'error', message: msg });
    } finally {
      setIsImporting(false);
      if (raindropFileInputRef.current) raindropFileInputRef.current.value = '';
    }
  };

  const totalBytes = new Blob([JSON.stringify(exportData())]).size;
  const sizeKB = (totalBytes / 1024).toFixed(1);

  const navItems: { id: SettingsSection; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'general', label: 'General', icon: Sliders, badge: rules.length > 0 ? rules.length : undefined },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'import_export', label: 'Import / Export', icon: ArrowUpDown },
    { id: 'account', label: 'Account & Sync', icon: User },
    { id: 'about', label: 'About', icon: Info },
  ];

  return (
    <div className="w-full h-full flex flex-col min-h-0 md:flex-row bg-slate-50/50 dark:bg-slate-950/50 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Settings Left Sidebar (240px on desktop, top horizontal tabs on mobile) */}
      <aside className="w-full md:w-60 md:min-w-[240px] md:max-w-[240px] border-b md:border-b-0 md:border-r border-slate-200/80 dark:border-white/10 flex md:flex-col bg-white/60 dark:bg-slate-900/60 backdrop-blur-md p-3 sm:p-4 gap-1 md:gap-1.5 shrink-0 overflow-x-auto md:overflow-x-hidden md:overflow-y-auto z-20">
        {/* Header with Back Button */}
        <div className="hidden md:flex items-center justify-between pb-3 mb-2 border-b border-slate-200/70 dark:border-white/10 px-2">
          <button
            onClick={() => setActiveFilter({ type: 'all' })}
            className="flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer group"
          >
            <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Bookmarks</span>
          </button>
        </div>

        {/* Section title on desktop */}
        <div className="hidden md:block px-2.5 pb-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Settings
          </h2>
        </div>

        {/* Nav Tabs */}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 font-semibold shadow-xs border border-sky-500/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-white/5 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon size={16} className={isActive ? 'text-sky-500' : 'text-slate-400 dark:text-slate-500'} />
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span className="px-1.5 py-0.2 rounded-full bg-sky-500/20 text-sky-600 dark:text-sky-400 text-[10px] font-bold">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* Mobile Back / Main Menu button */}
        <div className="md:hidden flex items-center gap-1.5 ml-auto pl-2">
          <button
            onClick={() => setActiveFilter({ type: 'all' })}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20"
          >
            <ArrowLeft size={13} />
            <span>Done</span>
          </button>
        </div>
      </aside>

      {/* Main Settings Content Area */}
      <main className="flex-1 h-full overflow-y-auto min-w-0 p-4 sm:p-8 lg:p-10">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* Top Mobile Bar */}
          <div className="md:hidden flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-white/10">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="p-1.5 rounded-xl glass-pill text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <Menu size={18} />
            </button>
            <h2 className="font-bold text-base text-slate-900 dark:text-white capitalize">
              {activeSection.replace('_', ' / ')}
            </h2>
            <div className="w-8" />
          </div>

          {/* ========================================================================= */}
          {/* SECTION: GENERAL */}
          {/* ========================================================================= */}
          {activeSection === 'general' && (
            <div className="space-y-8 animate-in fade-in duration-150">
              {/* Header */}
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  General Settings
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Manage display preferences, default sorting behaviors, sync triggers, and automation rules.
                </p>
              </div>

              {/* Preferences Group */}
              <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-6">
                {/* Row: Default Bookmark Sort */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-slate-200/70 dark:border-white/10">
                  <div className="space-y-0.5">
                    <label className="text-sm font-semibold text-slate-900 dark:text-white">
                      Sort Bookmarks By
                    </label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Default order applied across all folders and tag queries.
                    </p>
                  </div>
                  <select
                    value={settings.sortBy || 'created_desc'}
                    onChange={(e) => updateSetting('sortBy', e.target.value as any)}
                    className="glass-input text-xs sm:text-sm px-3.5 py-2 rounded-xl text-slate-900 dark:text-slate-100 min-w-[200px]"
                  >
                    <option value="created_desc" className="dark:bg-slate-900">Date Added (Newest First)</option>
                    <option value="created_asc" className="dark:bg-slate-900">Date Added (Oldest First)</option>
                    <option value="title_asc" className="dark:bg-slate-900">Title (A to Z)</option>
                    <option value="title_desc" className="dark:bg-slate-900">Title (Z to A)</option>
                  </select>
                </div>

                {/* Row: Default Layout View */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-slate-200/70 dark:border-white/10">
                  <div className="space-y-0.5">
                    <label className="text-sm font-semibold text-slate-900 dark:text-white">
                      Default Layout View
                    </label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Choose between comfortable visual grid cards or compact rows.
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => updateSetting('defaultView', 'grid')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        settings.defaultView === 'grid'
                          ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <LayoutGrid size={14} />
                      <span>Grid</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSetting('defaultView', 'list')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        settings.defaultView === 'list'
                          ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <List size={14} />
                      <span>List</span>
                    </button>
                  </div>
                </div>

                {/* Row: Search Hotkey */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200/70 dark:border-white/10">
                  <div className="space-y-0.5 max-w-md">
                    <label className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Keyboard size={16} className="text-sky-500" />
                      <span>Search Shortcut / Hotkey</span>
                    </label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Configure your shortcut to instantly open search for bookmarks, categories, and tags from anywhere.
                    </p>
                  </div>

                  <div className="flex flex-col sm:items-end gap-2.5">
                    <div className="flex items-center gap-2">
                      {isRecordingHotkey ? (
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-sky-500/15 border-2 border-sky-500 text-sky-600 dark:text-sky-400 text-xs font-semibold animate-pulse shadow-sm shadow-sky-500/20">
                          <span>{recordedPreview || 'Press keys now...'}</span>
                          <span className="text-[10px] text-slate-400 font-normal">(Esc to cancel)</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-white/10 shadow-xs">
                            {getHotkeyKeyBadges(settings.searchHotkey || 'ctrl+k').map((badge, idx) => (
                              <React.Fragment key={idx}>
                                {idx > 0 && <span className="text-[10px] text-slate-400 font-medium">+</span>}
                                <kbd className="px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-2xs border border-slate-200 dark:border-white/10">
                                  {badge}
                                </kbd>
                              </React.Fragment>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setIsRecordingHotkey(true);
                              setRecordedPreview(null);
                            }}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-white/10 hover:border-sky-500/50 hover:bg-sky-500/5 text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-xs"
                          >
                            Change Hotkey
                          </button>

                          {(settings.searchHotkey && settings.searchHotkey !== 'ctrl+k') && (
                            <button
                              type="button"
                              onClick={() => updateSetting('searchHotkey', 'ctrl+k')}
                              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Reset to default (Ctrl+K)"
                            >
                              <RotateCcw size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Presets quick list */}
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span>Presets:</span>
                      {['ctrl+k', 'alt+s', '/'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updateSetting('searchHotkey', preset)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-medium transition-colors cursor-pointer ${
                            (settings.searchHotkey || 'ctrl+k') === preset
                              ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 font-semibold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {formatHotkeyDisplay(preset)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Row: Auto-sync */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-slate-200/70 dark:border-white/10">
                  <div className="space-y-0.5 max-w-md">
                    <label className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>Automatic GitHub Gist Sync</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                        Recommended
                      </span>
                    </label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Sync bookmarks to your private Gist automatically when edits or additions are made while connected.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={settings.autoSync}
                      onChange={(e) => updateSetting('autoSync', e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-500"></div>
                  </label>
                </div>

                {/* Row: Manual Sync Trigger */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <label className="text-sm font-semibold text-slate-900 dark:text-white">
                      Instant Sync
                    </label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Last Synced: {lastSyncedAt ? formatDate(lastSyncedAt) : 'Never'}
                    </p>
                  </div>
                  <button
                    onClick={() => syncWithGist(true)}
                    disabled={syncStatus === 'syncing'}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs shadow-md shadow-sky-500/25 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <RefreshCw size={13} className={syncStatus === 'syncing' ? 'animate-spin' : ''} />
                    <span>{syncStatus === 'syncing' ? 'Syncing...' : 'Sync Now'}</span>
                  </button>
                </div>
              </div>

              {/* Rules Management Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sliders size={18} className="text-sky-500" />
                      <span>Bookmark Automation Rules</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Auto-tag or move bookmarks into collections based on URL domains, titles, and keywords.
                    </p>
                  </div>
                </div>

                <div className="glass-card rounded-2xl p-5 sm:p-6">
                  <RulesManagerView />
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SECTION: APPEARANCE */}
          {/* ========================================================================= */}
          {activeSection === 'appearance' && (
            <div className="space-y-8 animate-in fade-in duration-150">
              {/* Header */}
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Appearance & Themes
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Customize color modes, background effects, and handcrafted theme palettes.
                </p>
              </div>

              {/* Theme Mode Switcher */}
              <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Color Mode
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Switch between Light, Dark, or automatically match your operating system theme.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'light')}
                    className={`flex items-center justify-center gap-2.5 p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      settings.theme === 'light'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400 shadow-sm ring-1 ring-sky-500/40'
                        : 'glass-card text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-white/20'
                    }`}
                  >
                    <Sun size={17} />
                    <span>Light</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'dark')}
                    className={`flex items-center justify-center gap-2.5 p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      settings.theme === 'dark'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400 shadow-sm ring-1 ring-sky-500/40'
                        : 'glass-card text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-white/20'
                    }`}
                  >
                    <Moon size={17} />
                    <span>Dark</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'system')}
                    className={`flex items-center justify-center gap-2.5 p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      settings.theme === 'system'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400 shadow-sm ring-1 ring-sky-500/40'
                        : 'glass-card text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-white/20'
                    }`}
                  >
                    <Laptop size={17} />
                    <span>System</span>
                  </button>
                </div>
              </div>

              {/* Theme Palette Gallery */}
              <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      Designer Accent Palettes
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Scroll rightward to explore and select from {THEMES.length} handcrafted color themes.
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                    {THEMES.length} Palettes
                  </span>
                </div>

                <PaletteCarousel
                  selectedPalette={settings.palette || 'default'}
                  onSelectPalette={(palette) => updateSetting('palette', palette)}
                />
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SECTION: IMPORT / EXPORT */}
          {/* ========================================================================= */}
          {activeSection === 'import_export' && (
            <div className="space-y-8 animate-in fade-in duration-150">
              {/* Header */}
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Import & Export
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Seamlessly migrate bookmarks from Raindrop.io, browsers, or export full JSON backups.
                </p>
              </div>

              {/* Status Alert Banner */}
              {importStatus && (
                <div
                  className={`p-4 rounded-2xl text-xs flex items-start gap-3 ${
                    importStatus.type === 'success'
                      ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-500/15 border border-red-500/30 text-red-700 dark:text-red-300'
                  }`}
                >
                  {importStatus.type === 'success' ? (
                    <CheckCircle2 size={18} className="flex-shrink-0 mt-0.5 text-emerald-500" />
                  ) : (
                    <AlertCircle size={18} className="flex-shrink-0 mt-0.5 text-red-500" />
                  )}
                  <span className="font-medium leading-relaxed">{importStatus.message}</span>
                </div>
              )}

              {/* Hidden File Inputs */}
              <input
                type="file"
                accept=".csv,.html,.htm"
                ref={raindropFileInputRef}
                onChange={handleRaindropFileChange}
                className="hidden"
              />
              <input
                type="file"
                accept=".html,.htm"
                ref={htmlFileInputRef}
                onChange={handleHTMLFileChange}
                className="hidden"
              />
              <input
                type="file"
                accept=".json"
                ref={jsonFileInputRef}
                onChange={handleJSONFileChange}
                className="hidden"
              />

              {/* Import Sources Grid */}
              <div className="space-y-4">
                {/* 1. Raindrop.io Card */}
                <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4 border-l-4 border-l-sky-500">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-sky-500/20">
                        <Layers size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <span>Import from Raindrop.io</span>
                          <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-bold">
                            CSV & HTML
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Directly import your Raindrop.io export file. Parses nested collections, tags, excerpts, and URLs.
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => raindropFileInputRef.current?.click()}
                      disabled={isImporting}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-sky-500/20 disabled:opacity-50 transition-all cursor-pointer shrink-0"
                    >
                      <Upload size={14} />
                      <span>{isImporting ? 'Importing...' : 'Upload Raindrop File'}</span>
                    </button>
                  </div>
                </div>

                {/* 2. Browser Bookmarks HTML */}
                <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                        <Globe size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Browser Bookmarks (Netscape HTML)
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Standard format supported by Chrome, Safari, Firefox, Edge, and Arc.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => htmlFileInputRef.current?.click()}
                        disabled={isImporting}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-white/10 dark:hover:bg-white/20 text-white rounded-xl text-xs font-semibold shadow-sm disabled:opacity-50 transition-all cursor-pointer"
                      >
                        <Upload size={13} />
                        <span>Upload HTML</span>
                      </button>
                      <button
                        onClick={handleExportHTML}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-pill text-slate-700 dark:text-slate-200 hover:text-sky-500 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                      >
                        <Download size={13} />
                        <span>Export HTML</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 3. JSON Backup & Restore */}
                <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                        <FileCode size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          JSON Backup & Restore
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Export or restore the complete raw database matching your GitHub Gist format (`nooka-bookmarks.json`).
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => jsonFileInputRef.current?.click()}
                        disabled={isImporting}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white rounded-xl text-xs font-semibold shadow-sm disabled:opacity-50 transition-all cursor-pointer"
                      >
                        <Upload size={13} />
                        <span>Import JSON</span>
                      </button>
                      <button
                        onClick={handleExportJSON}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-pill text-slate-700 dark:text-slate-200 hover:text-violet-500 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                      >
                        <Download size={13} />
                        <span>Export JSON</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4. Danger Zone: Clear Vault */}
                <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4 border-l-4 border-l-rose-500 bg-rose-500/5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                        <Trash2 size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Clear & Reset Vault
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Selectively or completely purge categories, tags, and bookmarks with confirmation.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowClearVaultInline(!showClearVaultInline)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer shrink-0"
                    >
                      <Trash2 size={13} />
                      <span>{showClearVaultInline ? 'Hide Clear Manager' : 'Open Clear Vault Manager'}</span>
                    </button>
                  </div>

                  {showClearVaultInline && (
                    <div className="pt-4 border-t border-rose-500/20">
                      <ClearVaultView />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SECTION: ACCOUNT & GIST SYNC */}
          {/* ========================================================================= */}
          {activeSection === 'account' && (
            <div className="space-y-8 animate-in fade-in duration-150">
              {/* Header */}
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Account & Synchronization
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Manage your private GitHub Gist sync target, authentication tokens, conflict logs, and storage stats.
                </p>
              </div>

              {/* Sync Error Alert Banner */}
              {syncErrorMessage && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start justify-between gap-3 text-rose-700 dark:text-rose-300">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle size={17} className="text-rose-500 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-xs">Sync Issue Detected</h4>
                      <p className="text-xs leading-relaxed text-rose-600 dark:text-rose-400">
                        {syncErrorMessage}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearSyncError}
                    className="p-1 rounded-lg text-rose-400 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
                    title="Dismiss alert"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Active Sync Conflict Alert Banner */}
              {activeConflict && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-amber-800 dark:text-amber-200">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <GitMerge size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs">Active Sync Conflict</h4>
                      <p className="text-xs text-amber-600/90 dark:text-amber-300/90">
                        {activeConflict.conflicts.length} bookmark(s) have conflicting changes on remote.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      // Handled by global ConflictResolutionModal
                      useBookmarkStore.setState({ activeModal: null });
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white font-semibold text-xs shadow-sm hover:from-amber-400 hover:to-rose-400 transition-all cursor-pointer shrink-0"
                  >
                    Review Conflicts
                  </button>
                </div>
              )}

              {/* GitHub Profile Card / Connect Form */}
              {user ? (
                <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={user.avatar_url}
                        alt={user.login}
                        className="w-13 h-13 rounded-2xl ring-2 ring-sky-500/30 object-cover flex-shrink-0 shadow-sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-base text-slate-900 dark:text-slate-100 truncate">
                            {user.name || user.login}
                          </h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 uppercase font-bold border border-sky-500/25">
                            {user.auth_type || 'GitHub'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate">@{user.login}</p>
                        <a
                          href={user.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 hover:underline mt-1 font-medium"
                        >
                          <span>View GitHub Profile</span>
                          <ExternalLink size={11} />
                        </a>
                      </div>
                    </div>

                    <button
                      onClick={async () => {
                        await logout();
                      }}
                      className="px-4 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-500/10 rounded-xl glass-pill border-red-500/20 font-semibold flex-shrink-0 cursor-pointer transition-colors"
                    >
                      Disconnect Account
                    </button>
                  </div>
                </div>
              ) : (
                <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4 border-l-4 border-l-sky-500">
                  <div className="space-y-1">
                    <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">
                      Connect GitHub Gist Sync
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Sync bookmarks directly to your private GitHub Gist using a Personal Access Token with <code className="font-mono text-sky-500 font-semibold">gist</code> scope.
                    </p>
                  </div>

                  {patError && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs">
                      {patError}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="password"
                      value={patToken}
                      onChange={(e) => setPatToken(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      className="flex-1 glass-input text-xs sm:text-sm px-3.5 py-2.5 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                    />
                    <button
                      onClick={async () => {
                        if (!patToken.trim()) return;
                        setIsLoggingIn(true);
                        setPatError('');
                        const res = await loginWithToken(patToken.trim());
                        setIsLoggingIn(false);
                        if (!res.success) {
                          setPatError(res.error || 'Failed to connect token');
                        }
                      }}
                      disabled={isLoggingIn || !patToken.trim()}
                      className="px-5 py-2.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs sm:text-sm shadow-md shadow-sky-500/25 disabled:opacity-50 cursor-pointer transition-all shrink-0"
                    >
                      {isLoggingIn ? 'Connecting...' : 'Connect Gist'}
                    </button>
                  </div>

                  <p className="text-xs text-slate-400">
                    Need a token? Create one in{' '}
                    <a
                      href="https://github.com/settings/tokens/new?scopes=gist,read:user&description=Nooka+Bookmark+Manager"
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                    >
                      GitHub Developer Settings (with gist scope)
                    </a>
                  </p>
                </div>
              )}

              {/* Gist Sync Target & Force Sync Controls */}
              <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                    <ShieldCheck size={18} />
                    <span>Gist Synchronization Target</span>
                  </div>
                  <span className={`text-[10px] px-2.5 py-0.5 rounded-md font-semibold uppercase ${
                    syncStatus === 'synced' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' :
                    syncStatus === 'syncing' ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400' :
                    syncStatus === 'conflict' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' :
                    syncStatus === 'offline' ? 'bg-slate-500/15 text-slate-500' :
                    'bg-rose-500/15 text-rose-600'
                  }`}>
                    {syncStatus}
                  </span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Your bookmarks, collections, and custom rules are saved inside your private GitHub Gist (`nooka-bookmarks.json`). Nooka operates completely local-first with zero intermediate servers.
                </p>

                {user?.gist_id && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs border-t border-slate-200/70 dark:border-white/10">
                    <span className="text-slate-500">
                      Target Gist ID: <code className="text-slate-900 dark:text-slate-100 font-mono text-[11px] bg-black/5 dark:bg-white/5 px-2 py-0.5 rounded">{user.gist_id}</code>
                    </span>
                    {user.gist_url && (
                      <a
                        href={user.gist_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline font-medium"
                      >
                        <span>View Gist on GitHub</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                )}

                {user && (
                  <div className="pt-2 flex flex-wrap items-center gap-2.5 border-t border-slate-200/70 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => forceSyncNow()}
                      disabled={syncStatus === 'syncing'}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={syncStatus === 'syncing' ? 'animate-spin' : ''} />
                      <span>Force Sync Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRelinkGistInput(user.gist_id || '');
                        setRelinkError('');
                        setShowRelinkModal(!showRelinkModal);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-slate-700 dark:text-slate-200 hover:text-sky-500 text-xs font-semibold cursor-pointer transition-all"
                    >
                      <Link2 size={13} />
                      <span>{showRelinkModal ? 'Hide Relink Drawer' : 'Change / Relink Gist'}</span>
                    </button>
                  </div>
                )}

                {/* Relink Gist Drawer */}
                {showRelinkModal && (
                  <div className="p-4.5 rounded-2xl border-2 border-sky-500/30 bg-sky-500/5 space-y-3 animate-in fade-in duration-150 mt-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Link2 size={14} className="text-sky-500" />
                        <span>Relink or Change Gist Target</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowRelinkModal(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                      >
                        <X size={13} />
                      </button>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Paste an existing private Gist ID to switch your synchronization target. Local bookmarks will be merged with the new target.
                    </p>

                    {relinkError && (
                      <div className="p-2.5 rounded-xl bg-red-500/10 text-red-600 text-xs">
                        {relinkError}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="e.g. 7f9a8b1c2d3e4f5..."
                        value={relinkGistInput}
                        onChange={(e) => setRelinkGistInput(e.target.value)}
                        className="flex-1 glass-input text-xs px-3.5 py-2 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={isRelinking || !relinkGistInput.trim()}
                        onClick={async () => {
                          setIsRelinking(true);
                          setRelinkError('');
                          const res = await relinkGist(relinkGistInput);
                          setIsRelinking(false);
                          if (res.success) {
                            setShowRelinkModal(false);
                          } else {
                            setRelinkError(res.error || 'Failed to relink Gist');
                          }
                        }}
                        className="px-4 py-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs shadow-sm disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {isRelinking ? 'Linking...' : 'Relink Gist'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Sync History & Conflict Audit Log */}
              <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
                    <History size={16} className="text-sky-500" />
                    <span>Sync Activity & Conflict Audit Log (Last 10)</span>
                  </div>
                  <span className="text-xs text-slate-400">{syncLogs.length} events logged</span>
                </div>

                {syncLogs.length === 0 ? (
                  <div className="p-5 rounded-xl bg-slate-100/50 dark:bg-white/5 text-center text-slate-400 text-xs italic">
                    No sync events recorded yet. Connect and sync with GitHub Gist to see activity.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {syncLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-xl bg-white/40 dark:bg-white/5 border border-slate-200/60 dark:border-white/5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase ${
                                log.status === 'clean_push'
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : log.status === 'clean_pull'
                                  ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                                  : log.status === 'auto_merged'
                                  ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                                  : log.status === 'manual_resolved'
                                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {log.status.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(log.timestamp).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
                            {log.summary}
                          </p>
                        </div>
                        {log.resolutionChoice && (
                          <span className="text-[10px] px-2 py-0.5 rounded-md glass-pill text-slate-500 shrink-0">
                            {log.resolutionChoice}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Storage & Vault Statistics */}
              <div className="glass-card p-5 sm:p-6 rounded-2xl space-y-4">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Database size={16} className="text-sky-500" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Vault Storage Statistics
                  </h4>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3.5 rounded-xl bg-white/40 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5">
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {bookmarks.filter((b) => !b.isTrash).length}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">Bookmarks</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/40 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5">
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {collections.length}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">Collections</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/40 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5">
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {tags.length}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">Tags</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/40 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5">
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {sizeKB} KB
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">Gist Size</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SECTION: ABOUT */}
          {/* ========================================================================= */}
          {activeSection === 'about' && (
            <div className="space-y-8 animate-in fade-in duration-150">
              {/* Header */}
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  About Nooka
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Privacy-first bookmark manager synced seamlessly with your personal GitHub Gists.
                </p>
              </div>

              {/* App Overview Card */}
              <div className="glass-card p-6 sm:p-8 rounded-3xl space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-xl shadow-sky-500/30 ring-1 ring-white/40">
                    <BookmarkIcon size={28} className="fill-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>Nooka Bookmark Manager</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/25">
                        v1.0.0
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Inspired by Raindrop.io & built for privacy and performance.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  <p>
                    <strong>Nooka</strong> is designed to solve the bookmark bloat dilemma without compromising on data privacy or lock-in. All bookmarks, nested folders, tags, and automation rules are stored in a private GitHub Gist that <em>you</em> control.
                  </p>
                  <p>
                    With zero centralized databases, zero tracking, and local-first architecture using IndexedDB, Nooka works lightning-fast both offline and online.
                  </p>
                </div>

                {/* Feature highlights */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="p-3.5 rounded-2xl bg-white/40 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5 space-y-1.5">
                    <div className="flex items-center gap-2 text-sky-500 font-bold text-xs">
                      <Shield size={15} />
                      <span>100% Private</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Your GitHub Token never leaves your browser.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/40 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-500 font-bold text-xs">
                      <Zap size={15} />
                      <span>Local First</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Instant search and offline availability via IndexedDB.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/40 dark:bg-slate-800/40 border border-slate-200/70 dark:border-white/5 space-y-1.5">
                    <div className="flex items-center gap-2 text-violet-500 font-bold text-xs">
                      <Sparkles size={15} />
                      <span>Smart Rules</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Automated categorization and tagging engine.
                    </p>
                  </div>
                </div>

                {/* Tech Stack Specs */}
                <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Technology Stack
                  </h4>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {['React 18', 'TypeScript', 'Tailwind CSS', 'Vite', 'Zustand', 'IndexedDB (idb)', 'Lucide Icons'].map((tech) => (
                      <span
                        key={tech}
                        className="px-2.5 py-1 rounded-xl glass-pill text-slate-700 dark:text-slate-300 font-medium"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
