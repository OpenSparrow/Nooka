import React, { useState, useMemo } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Bookmark, BookmarkConflict } from '@/types';
import { getFaviconFallback, formatUrl } from '@/lib/utils';
import { unionTags } from '@/lib/syncEngine';
import {
  GitMerge,
  ArrowRight,
  Check,
  X,
  Upload,
  Download,
  AlertTriangle,
  Folder,
  Tag as TagIcon,
  Star,
  FileText,
  Layers,
  ChevronRight,
} from 'lucide-react';

export function ConflictResolutionModal() {
  const {
    activeConflict,
    resolveConflictKeepLocal,
    resolveConflictKeepRemote,
    resolveConflictWithMerge,
    dismissConflict,
    collections,
  } = useBookmarkStore();

  if (!activeConflict || activeConflict.conflicts.length === 0) {
    return null;
  }

  const [mode, setMode] = useState<'overview' | 'merge_editor'>('overview');

  // State mapping each conflict ID to the resolved Bookmark object
  const [resolutions, setResolutions] = useState<Record<string, Bookmark>>(() => {
    const initial: Record<string, Bookmark> = {};
    for (const conf of activeConflict.conflicts) {
      // Default to auto-merged properties
      initial[conf.id] = {
        ...conf.localBookmark,
        tags: unionTags(conf.localBookmark.tags, conf.remoteBookmark.tags),
        isFavorite: Boolean(conf.localBookmark.isFavorite || conf.remoteBookmark.isFavorite),
        updated_at: new Date().toISOString(),
        lastModified: new Date().toISOString(),
      };
    }
    return initial;
  });

  const [selectedChoices, setSelectedChoices] = useState<Record<string, 'local' | 'remote' | 'custom'>>(() => {
    const initial: Record<string, 'local' | 'remote' | 'custom'> = {};
    for (const conf of activeConflict.conflicts) {
      initial[conf.id] = 'local';
    }
    return initial;
  });

  const getCollectionName = (colId: string | null) => {
    if (!colId) return 'Unsorted (Root)';
    const col = collections.find((c) => c.id === colId);
    return col ? col.name : 'Unsorted';
  };

  const handleChooseEntireBookmark = (conflict: BookmarkConflict, choice: 'local' | 'remote') => {
    const base = choice === 'local' ? conflict.localBookmark : conflict.remoteBookmark;
    setResolutions((prev) => ({
      ...prev,
      [conflict.id]: {
        ...base,
        tags: unionTags(conflict.localBookmark.tags, conflict.remoteBookmark.tags),
        updated_at: new Date().toISOString(),
        lastModified: new Date().toISOString(),
      },
    }));
    setSelectedChoices((prev) => ({
      ...prev,
      [conflict.id]: choice,
    }));
  };

  const handleFieldPick = <K extends keyof Bookmark>(conflictId: string, field: K, value: Bookmark[K]) => {
    setResolutions((prev) => {
      const current = prev[conflictId] || activeConflict.conflicts.find((c) => c.id === conflictId)?.localBookmark;
      return {
        ...prev,
        [conflictId]: {
          ...current,
          [field]: value,
          updated_at: new Date().toISOString(),
          lastModified: new Date().toISOString(),
        },
      };
    });
    setSelectedChoices((prev) => ({
      ...prev,
      [conflictId]: 'custom',
    }));
  };

  const handleCommitMerge = async () => {
    const resolvedList: Bookmark[] = Object.values(resolutions);
    await resolveConflictWithMerge(resolvedList);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="glass-modal rounded-3xl max-w-3xl w-full flex flex-col max-h-[90vh] overflow-hidden shadow-2xl border border-white/40 dark:border-white/10 relative">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/50 dark:border-white/10 flex items-center justify-between shrink-0 bg-white/30 dark:bg-slate-900/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-rose-600 text-white flex items-center justify-center shadow-md shadow-amber-500/25">
              <GitMerge size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Sync Conflict Detected
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold border border-amber-500/30">
                  {activeConflict.conflicts.length} Conflict{activeConflict.conflicts.length > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Your private Gist was modified from another session while you had local un-synced edits.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissConflict}
            className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            title="Dismiss dialog (sync will remain in conflict state)"
          >
            <X size={17} />
          </button>
        </div>

        {/* Modal Scroll Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6 text-xs pr-4">
          {/* Quick Resolution Action Options Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Option A: Keep Local */}
            <div className="p-4 rounded-2xl glass-card border border-white/50 dark:border-white/5 hover:border-sky-500/40 flex flex-col justify-between space-y-3 transition-all">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-xs">
                  <Upload size={14} className="text-sky-500" />
                  <span>Keep Local</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Push your local edits and overwrite the remote GitHub Gist version.
                </p>
              </div>
              <button
                type="button"
                onClick={resolveConflictKeepLocal}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Push Local State</span>
                <ArrowRight size={12} />
              </button>
            </div>

            {/* Option B: Keep Remote */}
            <div className="p-4 rounded-2xl glass-card border border-white/50 dark:border-white/5 hover:border-emerald-500/40 flex flex-col justify-between space-y-3 transition-all">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-xs">
                  <Download size={14} className="text-emerald-500" />
                  <span>Keep Remote</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Discard local un-synced edits and load the version from GitHub Gist.
                </p>
              </div>
              <button
                type="button"
                onClick={resolveConflictKeepRemote}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-semibold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Pull Remote State</span>
                <ArrowRight size={12} />
              </button>
            </div>

            {/* Option C: Custom Field Merge */}
            <div className="p-4 rounded-2xl glass-card border border-white/50 dark:border-white/5 hover:border-amber-500/40 flex flex-col justify-between space-y-3 transition-all">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-xs">
                  <GitMerge size={14} className="text-amber-500" />
                  <span>Custom Field Merge</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Review side-by-side diffs and pick per-bookmark or field-by-field.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMode('merge_editor')}
                className={`w-full py-2 px-3 rounded-xl font-semibold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  mode === 'merge_editor'
                    ? 'bg-amber-500 text-white shadow-amber-500/25 ring-2 ring-amber-400/40'
                    : 'glass-pill text-slate-700 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400'
                }`}
              >
                <span>{mode === 'merge_editor' ? 'Reviewing Below ↓' : 'Review Differences'}</span>
                <ChevronRight size={12} />
              </button>
            </div>
          </div>

          {/* Section Divider & Conflict Diffs */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Side-by-Side Bookmark Differences
                </h4>
                <span className="text-[10px] text-slate-400">
                  (Tags are automatically unioned without conflict)
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {activeConflict.conflicts.map((conf, index) => {
                const currentRes = resolutions[conf.id] || conf.localBookmark;
                const choice = selectedChoices[conf.id] || 'custom';

                return (
                  <div
                    key={conf.id}
                    className="p-4 rounded-2xl glass-card border border-white/50 dark:border-white/10 space-y-3.5 shadow-sm"
                  >
                    {/* Bookmark Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/40 dark:border-white/5 pb-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[10px] font-mono text-slate-400 w-4">
                          #{index + 1}
                        </span>
                        <div className="w-6 h-6 rounded-lg bg-white/70 dark:bg-slate-800/70 p-1 flex items-center justify-center shrink-0 border border-white/40 dark:border-white/10">
                          <img
                            src={conf.localBookmark.favicon || getFaviconFallback(conf.url)}
                            alt=""
                            className="w-3.5 h-3.5 object-contain"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = getFaviconFallback(conf.url);
                            }}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-slate-100 text-xs truncate max-w-[320px]">
                            {conf.localBookmark.title || conf.remoteBookmark.title}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate max-w-[280px]">
                            {formatUrl(conf.url)}
                          </p>
                        </div>
                      </div>

                      {/* Quick Choice Buttons for Entire Bookmark */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleChooseEntireBookmark(conf, 'local')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer ${
                            choice === 'local'
                              ? 'bg-sky-500 text-white shadow-xs'
                              : 'glass-pill text-slate-600 dark:text-slate-400 hover:text-sky-600'
                          }`}
                        >
                          Use Entire Local
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChooseEntireBookmark(conf, 'remote')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer ${
                            choice === 'remote'
                              ? 'bg-emerald-500 text-white shadow-xs'
                              : 'glass-pill text-slate-600 dark:text-slate-400 hover:text-emerald-600'
                          }`}
                        >
                          Use Entire Remote
                        </button>
                      </div>
                    </div>

                    {/* Field Comparison Grid */}
                    <div className="space-y-2">
                      {/* 1. Title Diff */}
                      {conf.diffs.title.isDifferent && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-white/30 dark:border-white/5">
                          <div
                            onClick={() => handleFieldPick(conf.id, 'title', conf.localBookmark.title)}
                            className={`p-2 rounded-lg cursor-pointer transition-all border ${
                              currentRes.title === conf.localBookmark.title
                                ? 'border-sky-500 bg-sky-500/10'
                                : 'border-transparent hover:bg-white/40 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span className="text-[9px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block mb-1">
                              Local Title:
                            </span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {conf.localBookmark.title || '<empty>'}
                            </span>
                          </div>

                          <div
                            onClick={() => handleFieldPick(conf.id, 'title', conf.remoteBookmark.title)}
                            className={`p-2 rounded-lg cursor-pointer transition-all border ${
                              currentRes.title === conf.remoteBookmark.title
                                ? 'border-emerald-500 bg-emerald-500/10'
                                : 'border-transparent hover:bg-white/40 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mb-1">
                              Remote Title:
                            </span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {conf.remoteBookmark.title || '<empty>'}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* 2. Collection Diff */}
                      {conf.diffs.collectionId.isDifferent && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-white/30 dark:border-white/5">
                          <div
                            onClick={() => handleFieldPick(conf.id, 'collectionId', conf.localBookmark.collectionId)}
                            className={`p-2 rounded-lg cursor-pointer transition-all border ${
                              currentRes.collectionId === conf.localBookmark.collectionId
                                ? 'border-sky-500 bg-sky-500/10'
                                : 'border-transparent hover:bg-white/40 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span className="text-[9px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block mb-1">
                              Local Collection:
                            </span>
                            <span className="font-medium text-slate-900 dark:text-white flex items-center gap-1">
                              <Folder size={12} className="text-sky-500" />
                              {getCollectionName(conf.localBookmark.collectionId)}
                            </span>
                          </div>

                          <div
                            onClick={() => handleFieldPick(conf.id, 'collectionId', conf.remoteBookmark.collectionId)}
                            className={`p-2 rounded-lg cursor-pointer transition-all border ${
                              currentRes.collectionId === conf.remoteBookmark.collectionId
                                ? 'border-emerald-500 bg-emerald-500/10'
                                : 'border-transparent hover:bg-white/40 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mb-1">
                              Remote Collection:
                            </span>
                            <span className="font-medium text-slate-900 dark:text-white flex items-center gap-1">
                              <Folder size={12} className="text-emerald-500" />
                              {getCollectionName(conf.remoteBookmark.collectionId)}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* 3. Description Diff */}
                      {conf.diffs.description.isDifferent && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-white/30 dark:border-white/5">
                          <div
                            onClick={() => handleFieldPick(conf.id, 'description', conf.localBookmark.description)}
                            className={`p-2 rounded-lg cursor-pointer transition-all border ${
                              currentRes.description === conf.localBookmark.description
                                ? 'border-sky-500 bg-sky-500/10'
                                : 'border-transparent hover:bg-white/40 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span className="text-[9px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider block mb-1">
                              Local Notes:
                            </span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {conf.localBookmark.description || '<empty>'}
                            </span>
                          </div>

                          <div
                            onClick={() => handleFieldPick(conf.id, 'description', conf.remoteBookmark.description)}
                            className={`p-2 rounded-lg cursor-pointer transition-all border ${
                              currentRes.description === conf.remoteBookmark.description
                                ? 'border-emerald-500 bg-emerald-500/10'
                                : 'border-transparent hover:bg-white/40 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mb-1">
                              Remote Notes:
                            </span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {conf.remoteBookmark.description || '<empty>'}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Combined Tags Preview */}
                      <div className="p-2 rounded-xl bg-indigo-500/5 border border-indigo-500/10 text-[11px] flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                          <TagIcon size={11} />
                          <span>Merged Tags:</span>
                        </span>
                        {unionTags(conf.localBookmark.tags, conf.remoteBookmark.tags).map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-0.2 rounded-md bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-medium"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Pinned Sticky Footer */}
        <div className="px-6 py-3.5 border-t border-white/50 dark:border-white/10 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md flex items-center justify-between shrink-0 z-20">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              All non-conflicting bookmarks, collections, and tags have been merged.
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={dismissConflict}
              className="px-4 py-2 rounded-xl text-xs font-semibold glass-pill text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleCommitMerge}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-white shadow-md shadow-amber-500/25 transition-all cursor-pointer"
            >
              <Check size={13} strokeWidth={3} />
              <span>Commit Merge & Sync</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
