import React, { useState, useMemo } from 'react';
import { BookmarkRuleDiff } from '@/lib/rulesEngine';
import { Collection } from '@/types';
import {
  X,
  Play,
  RotateCcw,
  Check,
  CheckCircle2,
  Folder,
  Tag as TagIcon,
  Search,
  ArrowRight,
  Sliders,
  AlertCircle,
} from 'lucide-react';
import { formatUrl } from '@/lib/utils';

interface RulesDiffModalProps {
  diffs: BookmarkRuleDiff[];
  collections: Collection[];
  totalEvaluated: number;
  onCommit: (selectedBookmarkIds: string[]) => Promise<void>;
  onClose: () => void;
}

export function RulesDiffModal({
  diffs,
  collections,
  totalEvaluated,
  onCommit,
  onClose,
}: RulesDiffModalProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(diffs.map((d) => d.bookmarkId))
  );
  const [search, setSearch] = useState('');
  const [isCommitting, setIsCommitting] = useState(false);

  const collectionMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);

  const filteredDiffs = useMemo(() => {
    if (!search.trim()) return diffs;
    const q = search.toLowerCase().trim();
    return diffs.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.url.toLowerCase().includes(q) ||
        d.matchedRuleNames.some((r) => r.toLowerCase().includes(q)) ||
        d.addedTags.some((t) => t.toLowerCase().includes(q))
    );
  }, [diffs, search]);

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleAllVisible = () => {
    const visibleIds = filteredDiffs.map((d) => d.bookmarkId);
    const allSelected = visibleIds.every((id) => selectedIds.has(id));
    const next = new Set(selectedIds);
    if (allSelected) {
      visibleIds.forEach((id) => next.delete(id));
    } else {
      visibleIds.forEach((id) => next.add(id));
    }
    setSelectedIds(next);
  };

  const handleCommit = async () => {
    if (selectedIds.size === 0) return;
    setIsCommitting(true);
    try {
      await onCommit(Array.from(selectedIds));
      onClose();
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="glass-modal rounded-3xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh] shadow-2xl border border-white/40 dark:border-white/10">
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-white/50 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-sky-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25">
              <Play size={16} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Rules Preview & Diff
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Scanned {totalEvaluated} bookmarks — found {diffs.length} bookmarks matching active rules
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            <X size={17} />
          </button>
        </div>

        {/* Diff Content */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1 text-xs">
          {diffs.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
                <CheckCircle2 size={24} />
              </div>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                All Bookmarks are Up to Date
              </h4>
              <p className="text-xs text-slate-500 max-w-sm">
                No existing bookmarks require new tags or collection updates according to your current rules.
              </p>
            </div>
          ) : (
            <>
              {/* Search & Bulk Toggle */}
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter changed bookmarks..."
                    className="w-full glass-input text-xs pl-8 pr-3 py-1.5 rounded-xl text-slate-900 dark:text-slate-100"
                  />
                </div>

                <button
                  type="button"
                  onClick={toggleAllVisible}
                  className="px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-sky-500 transition-colors cursor-pointer flex-shrink-0"
                >
                  {filteredDiffs.every((d) => selectedIds.has(d.bookmarkId))
                    ? 'Deselect Visible'
                    : 'Select All Visible'}
                </button>
              </div>

              {/* Diff List */}
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {filteredDiffs.map((diff) => {
                  const isChecked = selectedIds.has(diff.bookmarkId);
                  const currentCol = diff.currentCollectionId
                    ? collectionMap.get(diff.currentCollectionId)
                    : null;
                  const newCol = diff.newCollectionId
                    ? collectionMap.get(diff.newCollectionId)
                    : null;

                  return (
                    <div
                      key={diff.bookmarkId}
                      onClick={() => toggleSelect(diff.bookmarkId)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isChecked
                          ? 'border-sky-500/50 bg-sky-500/10 shadow-xs'
                          : 'glass-card opacity-60 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-4.5 h-4.5 rounded-md flex items-center justify-center border transition-all mt-0.5 flex-shrink-0 ${
                            isChecked
                              ? 'bg-sky-500 border-sky-500 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white/40 dark:bg-slate-800/40 text-transparent'
                          }`}
                        >
                          <Check size={11} strokeWidth={3} />
                        </div>

                        <div className="min-w-0 flex-1 space-y-2">
                          <div>
                            <span className="font-bold text-slate-900 dark:text-slate-100 truncate block">
                              {diff.title}
                            </span>
                            <span className="text-[10px] text-slate-400 block truncate">
                              {formatUrl(diff.url)}
                            </span>
                          </div>

                          {/* Collection Diff */}
                          {diff.collectionChanged && (
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <span className="text-slate-400 font-medium">Collection:</span>
                              <span className="px-2 py-0.5 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 font-medium">
                                {currentCol?.name || 'Unsorted'}
                              </span>
                              <ArrowRight size={11} className="text-sky-500 flex-shrink-0" />
                              <span className="px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-600 dark:text-sky-400 font-bold border border-sky-500/30 flex items-center gap-1">
                                <Folder size={11} />
                                {newCol?.name || 'Unsorted'}
                              </span>
                            </div>
                          )}

                          {/* Tags Diff */}
                          {diff.tagsChanged && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="text-slate-400 font-medium">Adding Tags:</span>
                              {diff.addedTags.map((t) => (
                                <span
                                  key={t}
                                  className="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-500/30 flex items-center gap-1"
                                >
                                  <TagIcon size={10} />
                                  +{t}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Matched Rules Badge */}
                          <div className="text-[10px] text-slate-400 font-medium">
                            Triggered by:{' '}
                            <span className="text-slate-600 dark:text-slate-300 font-semibold">
                              {diff.matchedRuleNames.join(', ')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/50 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {diffs.length > 0 && (
              <span>
                Selected{' '}
                <strong className="text-slate-900 dark:text-white">
                  {selectedIds.size}
                </strong>{' '}
                of {diffs.length} bookmarks to update
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold glass-pill text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            {diffs.length > 0 && (
              <button
                type="button"
                disabled={selectedIds.size === 0 || isCommitting}
                onClick={handleCommit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-md shadow-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {isCommitting ? (
                  <span>Applying...</span>
                ) : (
                  <>
                    <Check size={13} strokeWidth={3} />
                    <span>Apply Changes ({selectedIds.size})</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
