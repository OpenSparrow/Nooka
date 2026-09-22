'use client';

import React, { useState, useRef } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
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
  AlertCircle
} from 'lucide-react';
import { parseNetscapeBookmarks, exportToNetscapeHTML } from '@/lib/htmlBookmarks';
import { formatDate } from '@/lib/utils';

export function SettingsModal() {
  const {
    activeModal,
    closeModal,
    user,
    bookmarks,
    collections,
    tags,
    settings,
    syncStatus,
    lastSyncedAt,
    syncWithGist,
    exportData,
    importData,
    loginWithToken,
    logout,
  } = useBookmarkStore();

  const [activeTab, setActiveTab] = useState<'general' | 'import_export' | 'account'>('general');
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [patToken, setPatToken] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [patError, setPatError] = useState('');

  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const htmlFileInputRef = useRef<HTMLInputElement>(null);

  if (activeModal !== 'settings') return null;

  // Change setting helper
  const updateSetting = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    useBookmarkStore.setState((state) => ({
      settings: { ...state.settings, [key]: value },
    }));
  };

  // Export JSON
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

  // Export HTML (Browser Netscape format)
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

  // Import JSON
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

  // Import HTML
  const handleHTMLFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportStatus(null);
    try {
      const htmlText = await file.text();
      const { bookmarks: parsedBookmarks, collections: parsedCollections } = parseNetscapeBookmarks(htmlText);

      if (!parsedBookmarks.length && !parsedCollections.length) {
        throw new Error('No valid bookmarks or folders found in this HTML file.');
      }

      await importData({ bookmarks: parsedBookmarks, collections: parsedCollections }, false);
      setImportStatus({
        type: 'success',
        message: `Imported ${parsedBookmarks.length} browser bookmarks and ${parsedCollections.length} folders successfully!`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse bookmark HTML file.';
      setImportStatus({ type: 'error', message: msg });
    } finally {
      setIsImporting(false);
      if (htmlFileInputRef.current) htmlFileInputRef.current.value = '';
    }
  };

  const totalBytes = new Blob([JSON.stringify(exportData())]).size;
  const sizeKB = (totalBytes / 1024).toFixed(1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <SettingsIcon size={18} />
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-base">
              Settings & Preferences
            </h3>
          </div>
          <button
            onClick={closeModal}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-100 dark:border-slate-800 px-6 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            onClick={() => setActiveTab('general')}
            className={`py-2.5 px-3 text-xs sm:text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'general'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            General & Theme
          </button>
          <button
            onClick={() => setActiveTab('import_export')}
            className={`py-2.5 px-3 text-xs sm:text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'import_export'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            Import & Export
          </button>
          <button
            onClick={() => setActiveTab('account')}
            className={`py-2.5 px-3 text-xs sm:text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'account'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            GitHub Account & Storage
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'general' && (
            <>
              {/* Theme Section */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Theme
                </label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'light')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs sm:text-sm font-medium transition-all ${
                      settings.theme === 'light'
                        ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Sun size={16} />
                    <span>Light</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'dark')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs sm:text-sm font-medium transition-all ${
                      settings.theme === 'dark'
                        ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Moon size={16} />
                    <span>Dark</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSetting('theme', 'system')}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs sm:text-sm font-medium transition-all ${
                      settings.theme === 'system'
                        ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Laptop size={16} />
                    <span>System</span>
                  </button>
                </div>
              </div>

              {/* Default Sort */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Sort Bookmarks By
                </label>
                <select
                  value={settings.sortBy || 'created_desc'}
                  onChange={(e) => updateSetting('sortBy', e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
                >
                  <option value="created_desc">Date Added (Newest First)</option>
                  <option value="created_asc">Date Added (Oldest First)</option>
                  <option value="title_asc">Title (A to Z)</option>
                  <option value="title_desc">Title (Z to A)</option>
                </select>
              </div>

              {/* Sync Controls */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      Automatic GitHub Gist Sync
                    </h4>
                    <p className="text-xs text-slate-400">
                      Automatically syncs your bookmarks when edits are made while online.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoSync}
                    onChange={(e) => updateSetting('autoSync', e.target.checked)}
                    className="w-4 h-4 text-sky-600 rounded focus:ring-sky-500"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                  <div className="flex items-center gap-2">
                    <RefreshCw
                      size={14}
                      className={syncStatus === 'syncing' ? 'animate-spin text-sky-500' : 'text-emerald-500'}
                    />
                    <span className="text-slate-600 dark:text-slate-300">
                      Last Synced: {lastSyncedAt ? formatDate(lastSyncedAt) : 'Never'}
                    </span>
                  </div>
                  <button
                    onClick={() => syncWithGist(true)}
                    disabled={syncStatus === 'syncing'}
                    className="px-2.5 py-1 bg-sky-600 hover:bg-sky-500 text-white font-medium rounded-md shadow-xs disabled:opacity-50"
                  >
                    Sync Now
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'import_export' && (
            <div className="space-y-5">
              {importStatus && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                    importStatus.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
                  }`}
                >
                  {importStatus.type === 'success' ? (
                    <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5 text-emerald-500" />
                  ) : (
                    <AlertCircle size={16} className="flex-shrink-0 mt-0.5 text-red-500" />
                  )}
                  <span>{importStatus.message}</span>
                </div>
              )}

              {/* Browser Bookmarks Import (HTML) */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center gap-2">
                  <Globe size={18} className="text-sky-500" />
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Import Browser Bookmarks
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-medium shadow-xs disabled:opacity-50"
                  >
                    <Upload size={13} />
                    <span>Upload Bookmarks HTML</span>
                  </button>
                  <button
                    onClick={handleExportHTML}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-medium"
                  >
                    <Download size={13} />
                    <span>Export as HTML</span>
                  </button>
                </div>
              </div>

              {/* JSON Backup & Restore */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center gap-2">
                  <FileCode size={18} className="text-violet-500" />
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    JSON Backup & Sync Format
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-lg text-xs font-medium shadow-xs disabled:opacity-50"
                  >
                    <Upload size={13} />
                    <span>Import JSON</span>
                  </button>
                  <button
                    onClick={handleExportJSON}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-medium"
                  >
                    <Download size={13} />
                    <span>Export JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="space-y-5">
              {/* GitHub Profile Card */}
              {user ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={user.avatar_url}
                      alt={user.login}
                      className="w-12 h-12 rounded-full ring-2 ring-sky-500/30 object-cover flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                          {user.name || user.login}
                        </h4>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-300 uppercase font-bold">
                          {user.auth_type || 'GitHub'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 truncate">@{user.login}</p>
                      <a
                        href={user.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400 hover:underline mt-1"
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
                    className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg border border-red-200 dark:border-red-900/50 flex-shrink-0"
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 space-y-3">
                  <div>
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                      Connect GitHub Gist Sync
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Sync your bookmarks directly to your private GitHub Gist using a Personal Access Token with <code className="font-mono text-sky-500">gist</code> scope.
                    </p>
                  </div>

                  {patError && (
                    <div className="p-2 rounded bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs">
                      {patError}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={patToken}
                      onChange={(e) => setPatToken(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      className="flex-1 bg-white dark:bg-slate-900 text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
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
                      className="px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white font-medium rounded-lg text-xs shadow-xs disabled:opacity-50"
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
                      className="text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      GitHub Developer Settings
                    </a>
                  </p>
                </div>
              )}

              {/* Data Ownership & Gist Details */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck size={18} />
                  <h4 className="text-sm font-semibold">User Data Ownership</h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Every bookmark and collection is stored in a private GitHub Gist in your own account.
                  Nooka never stores your data on external databases. If you stop using Nooka, your data remains safely in your GitHub account.
                </p>

                {user?.gist_id && (
                  <div className="pt-2 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Gist ID: <code className="text-slate-700 dark:text-slate-300 font-mono text-[11px]">{user.gist_id}</code></span>
                    {user.gist_url && (
                      <a
                        href={user.gist_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        <span>Open Gist on GitHub</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Storage Stats */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <Database size={16} />
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Storage Statistics
                  </h4>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                      {bookmarks.filter((b) => !b.isTrash).length}
                    </p>
                    <p className="text-[10px] text-slate-400">Bookmarks</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                      {collections.length}
                    </p>
                    <p className="text-[10px] text-slate-400">Collections</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                      {tags.length}
                    </p>
                    <p className="text-[10px] text-slate-400">Tags</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <p className="text-base font-bold text-slate-800 dark:text-slate-200">
                      {sizeKB} KB
                    </p>
                    <p className="text-[10px] text-slate-400">Gist Size</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
