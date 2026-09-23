import React, { useState, useRef } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { ThemePalette } from '@/types';
import {
  X,
  Settings as SettingsIcon,
  Moon,
  Sun,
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
  Sliders,
  GitMerge,
  History,
  AlertTriangle,
  Link2,
} from 'lucide-react';
import { parseNetscapeBookmarks, exportToNetscapeHTML } from '@/lib/htmlBookmarks';
import { importRaindropExport } from '@/lib/raindropImporter';
import { formatDate } from '@/lib/utils';
import { ClearVaultView } from './ClearVaultView';
import { RulesManagerView } from '@/components/rules/RulesManagerView';

const THEMES: { id: ThemePalette; name: string; desc: string; colors: string[] }[] = [
  { id: 'default', name: 'Ocean Glass', desc: 'Modern translucent cyan & blue', colors: ['#0ea5e9', '#2563eb', '#f1f5f9'] },
  { id: 'monokai', name: 'Monokai', desc: 'Vivid magenta & electric lime', colors: ['#f92672', '#a6e22e', '#272822'] },
  { id: 'obsidian', name: 'Obsidian', desc: 'Deep amethyst & violet nebula', colors: ['#7c3aed', '#a855f7', '#18181b'] },
  { id: 'nightowl', name: 'Night Owl', desc: 'Nocturnal turquoise & indigo glow', colors: ['#7fdbca', '#82aaff', '#011627'] },
  { id: 'dracula', name: 'Dracula', desc: 'Vampiric orchid & neon cyan', colors: ['#ff79c6', '#8be9fd', '#282a36'] },
  { id: 'nord', name: 'Nord', desc: 'Clean arctic frost & glacier teal', colors: ['#88c0d0', '#81a1c1', '#2e3440'] },
  { id: 'solarized', name: 'Solarized', desc: 'Classic cyan & warm amber', colors: ['#2aa198', '#b58900', '#002b36'] },
  { id: 'cyberpunk', name: 'Cyberpunk', desc: 'Electric yellow & laser crimson', colors: ['#fcee0a', '#ff003c', '#050505'] },
];

export function SettingsModal() {
  const {
    activeModal,
    closeModal,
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
  } = useBookmarkStore();

  const [activeTab, setActiveTab] = useState<'general' | 'rules' | 'import_export' | 'account' | 'clear_vault'>('general');
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [patToken, setPatToken] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [patError, setPatError] = useState('');

  const [showRelinkModal, setShowRelinkModal] = useState(false);
  const [relinkGistInput, setRelinkGistInput] = useState('');
  const [relinkError, setRelinkError] = useState('');
  const [isRelinking, setIsRelinking] = useState(false);

  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const htmlFileInputRef = useRef<HTMLInputElement>(null);
  const raindropFileInputRef = useRef<HTMLInputElement>(null);

  if (activeModal !== 'settings') return null;

  const updateSetting = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    updateSettings({ [key]: value });
  };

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
      <div className="glass-modal rounded-3xl max-w-xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-white/50 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-sky-500/25">
              <SettingsIcon size={17} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              Settings & Preferences
            </h3>
          </div>
          <button
            onClick={closeModal}
            className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            <X size={17} />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-white/40 dark:border-white/5 px-6 bg-white/20 dark:bg-slate-900/30">
          <button
            onClick={() => setActiveTab('general')}
            className={`py-3 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'general'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            General & Theme
          </button>
          <button
            onClick={() => setActiveTab('rules')}
            className={`py-3 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'rules'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Sliders size={13} className={activeTab === 'rules' ? 'text-sky-500' : 'text-slate-400'} />
            <span>Rules</span>
            {rules.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-bold">
                {rules.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('import_export')}
            className={`py-3 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'import_export'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Import & Export
          </button>
          <button
            onClick={() => setActiveTab('account')}
            className={`py-3 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'account'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            GitHub Account & Gist
          </button>
          <button
            onClick={() => setActiveTab('clear_vault')}
            className={`py-3 px-3.5 text-xs sm:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'clear_vault'
                ? 'border-rose-500 text-rose-600 dark:text-rose-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Trash2 size={13} className={activeTab === 'clear_vault' ? 'text-rose-500' : 'text-slate-400'} />
            <span>Clear Vault</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'general' && (
            <>
              {/* Theme Section */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2.5">
                  Theme
                </label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'light')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs sm:text-sm font-semibold transition-all ${
                      settings.theme === 'light'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400 shadow-sm'
                        : 'glass-card text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Sun size={16} />
                    <span>Light</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'dark')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs sm:text-sm font-semibold transition-all ${
                      settings.theme === 'dark'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400 shadow-sm'
                        : 'glass-card text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Moon size={16} />
                    <span>Dark</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'system')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-2xl border text-xs sm:text-sm font-semibold transition-all ${
                      settings.theme === 'system'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400 shadow-sm'
                        : 'glass-card text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Laptop size={16} />
                    <span>System</span>
                  </button>
                </div>
              </div>

              {/* Theme Palette Gallery */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Theme Palette
                  </label>
                  <span className="text-[11px] font-medium text-slate-400">
                    {THEMES.length} Designer Palettes
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {THEMES.map((th) => {
                    const isSelected = (settings.palette || 'default') === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => updateSetting('palette', th.id)}
                        className={`p-3 rounded-2xl border text-left flex flex-col justify-between gap-2.5 transition-all relative overflow-hidden cursor-pointer ${
                          isSelected
                            ? 'border-sky-500 bg-sky-500/15 shadow-md shadow-sky-500/10 ring-1 ring-sky-500/50'
                            : 'glass-card hover:border-slate-300 dark:hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {th.name}
                          </span>
                          {isSelected && <Check size={13} className="text-sky-500 flex-shrink-0" />}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {th.desc}
                        </p>
                        <div className="flex items-center gap-1.5 pt-0.5">
                          {th.colors.map((c, i) => (
                            <span
                              key={i}
                              className="w-3.5 h-3.5 rounded-full shadow-xs border border-white/40 dark:border-white/10"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default Sort */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Sort Bookmarks By
                </label>
                <select
                  value={settings.sortBy || 'created_desc'}
                  onChange={(e) => updateSetting('sortBy', e.target.value as any)}
                  className="w-full glass-input text-sm px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-slate-100"
                >
                  <option value="created_desc" className="dark:bg-slate-900">Date Added (Newest First)</option>
                  <option value="created_asc" className="dark:bg-slate-900">Date Added (Oldest First)</option>
                  <option value="title_asc" className="dark:bg-slate-900">Title (A to Z)</option>
                  <option value="title_desc" className="dark:bg-slate-900">Title (Z to A)</option>
                </select>
              </div>

              {/* Sync Controls */}
              <div className="pt-3 border-t border-white/50 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Automatic GitHub Gist Sync
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Sync bookmarks to your Gist automatically when edits are made while online.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoSync}
                    onChange={(e) => updateSetting('autoSync', e.target.checked)}
                    className="w-4 h-4 text-sky-600 rounded focus:ring-sky-500"
                  />
                </div>

                <div className="glass-card flex items-center justify-between p-3.5 rounded-2xl text-xs">
                  <div className="flex items-center gap-2">
                    <RefreshCw
                      size={14}
                      className={syncStatus === 'syncing' ? 'animate-spin text-sky-500' : 'text-emerald-500'}
                    />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">
                      Last Synced: {lastSyncedAt ? formatDate(lastSyncedAt) : 'Never'}
                    </span>
                  </div>
                  <button
                    onClick={() => syncWithGist(true)}
                    disabled={syncStatus === 'syncing'}
                    className="px-3 py-1.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold rounded-lg shadow-sm disabled:opacity-50"
                  >
                    Sync Now
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'import_export' && (
            <div className="space-y-4">
              {importStatus && (
                <div
                  className={`p-3.5 rounded-2xl text-xs flex items-start gap-2.5 ${
                    importStatus.type === 'success'
                      ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-500/15 border border-red-500/30 text-red-700 dark:text-red-300'
                  }`}
                >
                  {importStatus.type === 'success' ? (
                    <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5 text-emerald-500" />
                  ) : (
                    <AlertCircle size={16} className="flex-shrink-0 mt-0.5 text-red-500" />
                  )}
                  <span className="font-medium">{importStatus.message}</span>
                </div>
              )}

              {/* Raindrop.io Import (CSV or HTML) */}
              <div className="glass-card p-4.5 rounded-2xl space-y-2.5 border-l-4 border-l-sky-500">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-xs">
                      <Layers size={16} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        Import from Raindrop.io
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-bold">
                          CSV & HTML
                        </span>
                      </h4>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Directly import your Raindrop.io export file. Automatically parses and creates your nested collections/folders, tags, excerpts, notes, and bookmark links into your private GitHub Gist.
                </p>

                <input
                  type="file"
                  accept=".csv,.html,.htm"
                  ref={raindropFileInputRef}
                  onChange={handleRaindropFileChange}
                  className="hidden"
                />

                <div className="pt-1.5 flex items-center gap-2">
                  <button
                    onClick={() => raindropFileInputRef.current?.click()}
                    disabled={isImporting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-sky-500/20 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <Upload size={13} />
                    <span>Upload Raindrop File (.csv or .html)</span>
                  </button>
                </div>
              </div>

              {/* Browser Bookmarks Import (HTML) */}
              <div className="glass-card p-4.5 rounded-2xl space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center">
                    <Globe size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Import Browser Bookmarks
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Import bookmarks and folders exported from Chrome, Firefox, Safari, Edge, or Raindrop.io (HTML file format).
                </p>

                <input
                  type="file"
                  accept=".html,.htm"
                  ref={htmlFileInputRef}
                  onChange={handleHTMLFileChange}
                  className="hidden"
                />

                <div className="pt-2 flex items-center gap-2">
                  <button
                    onClick={() => htmlFileInputRef.current?.click()}
                    disabled={isImporting}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white rounded-xl text-xs font-semibold shadow-sm disabled:opacity-50"
                  >
                    <Upload size={13} />
                    <span>Upload Bookmarks HTML</span>
                  </button>
                  <button
                    onClick={handleExportHTML}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-pill text-slate-700 dark:text-slate-200 hover:text-sky-500 rounded-xl text-xs font-semibold"
                  >
                    <Download size={13} />
                    <span>Export as HTML</span>
                  </button>
                </div>
              </div>

              {/* JSON Backup & Restore */}
              <div className="glass-card p-4.5 rounded-2xl space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-violet-500/15 text-violet-600 flex items-center justify-center">
                    <FileCode size={16} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    JSON Backup & Sync Format
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Export or import your complete database matching the private GitHub Gist format (`nooka-bookmarks.json`).
                </p>

                <input
                  type="file"
                  accept=".json"
                  ref={jsonFileInputRef}
                  onChange={handleJSONFileChange}
                  className="hidden"
                />

                <div className="pt-2 flex items-center gap-2">
                  <button
                    onClick={() => jsonFileInputRef.current?.click()}
                    disabled={isImporting}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-400 hover:to-purple-500 text-white rounded-xl text-xs font-semibold shadow-sm disabled:opacity-50"
                  >
                    <Upload size={13} />
                    <span>Import JSON</span>
                  </button>
                  <button
                    onClick={handleExportJSON}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-pill text-slate-700 dark:text-slate-200 hover:text-violet-500 rounded-xl text-xs font-semibold"
                  >
                    <Download size={13} />
                    <span>Export JSON</span>
                  </button>
                </div>
              </div>

              {/* Clear & Reset Vault Quick Action Card */}
              <div className="glass-card p-4.5 rounded-2xl space-y-2.5 border-l-4 border-l-rose-500 bg-rose-500/5">
                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                  <Trash2 size={16} />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Clear & Reset Vault
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Need a clean slate? Open the Clear Vault manager to selectively or completely wipe categories, tags, and bookmarks with confirmation.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('clear_vault')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Open Clear Vault Manager</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="space-y-4">
              {/* Sync Error Alert Banner */}
              {syncErrorMessage && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start justify-between gap-3 text-rose-700 dark:text-rose-300">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle size={16} className="text-rose-500 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-xs">Sync Issue Detected</h4>
                      <p className="text-[11px] leading-relaxed text-rose-600 dark:text-rose-400">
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
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <GitMerge size={16} />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs">Active Sync Conflict</h4>
                      <p className="text-[11px] text-amber-600/90 dark:text-amber-300/90">
                        {activeConflict.conflicts.length} bookmark(s) have conflicting changes on remote.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      // activeConflict is rendered globally
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white font-semibold text-xs shadow-sm hover:from-amber-400 hover:to-rose-400 transition-all cursor-pointer shrink-0"
                  >
                    Resolve Conflicts
                  </button>
                </div>
              )}

              {/* GitHub Profile Card */}
              {user ? (
                <div className="glass-card p-4.5 rounded-2xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={user.avatar_url}
                      alt={user.login}
                      className="w-12 h-12 rounded-2xl ring-2 ring-sky-500/30 object-cover flex-shrink-0 shadow-sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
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
                    className="px-3.5 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-500/10 rounded-xl glass-pill border-red-500/20 font-semibold flex-shrink-0 cursor-pointer"
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <div className="glass-card p-5 rounded-2xl space-y-3.5">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      Connect GitHub Gist Sync
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Sync bookmarks directly to your private GitHub Gist using a Personal Access Token with <code className="font-mono text-sky-500">gist</code> scope.
                    </p>
                  </div>

                  {patError && (
                    <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs">
                      {patError}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={patToken}
                      onChange={(e) => setPatToken(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      className="flex-1 glass-input text-xs px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-slate-100"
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
                      className="px-4 py-2.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs shadow-md shadow-sky-500/25 disabled:opacity-50 cursor-pointer"
                    >
                      {isLoggingIn ? 'Connecting...' : 'Connect'}
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Generate a token in{' '}
                    <a
                      href="https://github.com/settings/tokens/new?scopes=gist,read:user&description=Nooka+Bookmark+Manager"
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
                    >
                      GitHub Developer Settings
                    </a>
                  </p>
                </div>
              )}

              {/* Data Ownership & Gist Controls */}
              <div className="glass-card p-4.5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                    <ShieldCheck size={18} />
                    <h4>GitHub Gist Sync Controls</h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold uppercase ${
                      syncStatus === 'synced' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' :
                      syncStatus === 'syncing' ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400' :
                      syncStatus === 'conflict' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' :
                      syncStatus === 'offline' ? 'bg-slate-500/15 text-slate-500' :
                      'bg-rose-500/15 text-rose-600'
                    }`}>
                      {syncStatus}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Every bookmark and collection is stored in a private GitHub Gist in your own account.
                  Nooka never stores your data on external databases.
                </p>

                {user?.gist_id && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-medium border-t border-white/40 dark:border-white/5">
                    <span className="text-slate-500">
                      Gist ID: <code className="text-slate-800 dark:text-slate-200 font-mono text-[11px]">{user.gist_id}</code>
                    </span>
                    <div className="flex items-center gap-2">
                      {user.gist_url && (
                        <a
                          href={user.gist_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          <span>View on GitHub</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Force Sync & Relink Actions */}
                {user && (
                  <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-white/40 dark:border-white/5">
                    <button
                      type="button"
                      onClick={() => forceSyncNow()}
                      disabled={syncStatus === 'syncing'}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={12} className={syncStatus === 'syncing' ? 'animate-spin' : ''} />
                      <span>Force Sync Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRelinkGistInput(user.gist_id || '');
                        setRelinkError('');
                        setShowRelinkModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-slate-700 dark:text-slate-200 hover:text-sky-500 text-xs font-semibold cursor-pointer"
                    >
                      <Link2 size={12} />
                      <span>Reset / Relink Gist</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Relink Gist Modal Drawer */}
              {showRelinkModal && (
                <div className="glass-card p-4.5 rounded-2xl border-2 border-sky-500/30 space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Link2 size={13} className="text-sky-500" />
                      <span>Relink or Change Gist</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowRelinkModal(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Paste an existing private Gist ID to switch your synchronization target. Local bookmarks will be preserved and merged with the new target.
                  </p>

                  {relinkError && (
                    <div className="p-2 rounded-xl bg-red-500/10 text-red-600 text-[11px]">
                      {relinkError}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. 7f9a8b1c2d3e4f5..."
                      value={relinkGistInput}
                      onChange={(e) => setRelinkGistInput(e.target.value)}
                      className="flex-1 glass-input text-xs px-3 py-2 rounded-xl font-mono text-slate-900 dark:text-slate-100"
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
                      className="px-3.5 py-2 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold rounded-xl text-xs shadow-sm disabled:opacity-50 cursor-pointer"
                    >
                      {isRelinking ? 'Linking...' : 'Relink'}
                    </button>
                  </div>
                </div>
              )}

              {/* Sync History & Audit Log (Last 10 Syncs) */}
              <div className="glass-card p-4.5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
                    <History size={15} className="text-sky-500" />
                    <h4>Sync History & Conflict Audit Log (Last 10)</h4>
                  </div>
                  <span className="text-[10px] text-slate-400">{syncLogs.length} events logged</span>
                </div>

                {syncLogs.length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-900/5 dark:bg-white/5 text-center text-slate-400 text-xs italic">
                    No sync events recorded yet. Sync with GitHub Gist to see activity.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {syncLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-white/30 dark:border-white/5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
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
                          <p className="text-[11px] text-slate-700 dark:text-slate-300 truncate">
                            {log.summary}
                          </p>
                        </div>
                        {log.resolutionChoice && (
                          <span className="text-[9px] px-2 py-0.5 rounded-md glass-pill text-slate-500 shrink-0">
                            {log.resolutionChoice}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Storage Stats */}
              <div className="glass-card p-4.5 rounded-2xl space-y-3">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Database size={16} className="text-sky-500" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Storage Statistics
                  </h4>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-xl bg-white/40 dark:bg-slate-800/40 border border-white/50 dark:border-white/5">
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {bookmarks.filter((b) => !b.isTrash).length}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Bookmarks</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/40 dark:bg-slate-800/40 border border-white/50 dark:border-white/5">
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {collections.length}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Collections</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/40 dark:bg-slate-800/40 border border-white/50 dark:border-white/5">
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {tags.length}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Tags</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/40 dark:bg-slate-800/40 border border-white/50 dark:border-white/5">
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {sizeKB} KB
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Gist Size</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'rules' && (
            <RulesManagerView />
          )}

          {activeTab === 'clear_vault' && (
            <ClearVaultView />
          )}
        </div>
      </div>
    </div>
  );
}
