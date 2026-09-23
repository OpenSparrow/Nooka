import React, { useState, useMemo, useEffect } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { BookmarkRule } from '@/types';
import { RuleEditorModal } from './RuleEditorModal';
import { RulesDiffModal } from './RulesDiffModal';
import { applyRules, extractDomain, generateRulesDiff } from '@/lib/rulesEngine';
import {
  Sliders,
  Plus,
  Play,
  RotateCcw,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Edit2,
  Trash2,
  Folder,
  Tag as TagIcon,
  Zap,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';

export function RulesManagerView() {
  const {
    rules,
    collections,
    bookmarks,
    lastRulesUndoSnapshot,
    addRule,
    updateRule,
    deleteRule,
    toggleRule,
    reorderRules,
    applyRulesBulk,
    undoLastRulesBulk,
  } = useBookmarkStore();

  // Modals state
  const [editorRule, setEditorRule] = useState<BookmarkRule | null | 'new'>(null);
  const [isDiffModalOpen, setIsDiffModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Drag and drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Live tester sandbox (debounced)
  const [rawTestUrl, setRawTestUrl] = useState('https://github.com/facebook/react');
  const [rawTestTitle, setRawTestTitle] = useState('facebook/react: The library for web and native user interfaces');
  const [debouncedUrl, setDebouncedUrl] = useState(rawTestUrl);
  const [debouncedTitle, setDebouncedTitle] = useState(rawTestTitle);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedUrl(rawTestUrl);
      setDebouncedTitle(rawTestTitle);
    }, 250);
    return () => clearTimeout(timer);
  }, [rawTestUrl, rawTestTitle]);

  // Evaluate candidate against all enabled rules
  const liveTestResult = useMemo(() => {
    const candidate = {
      url: debouncedUrl,
      title: debouncedTitle,
      domain: extractDomain(debouncedUrl),
    };
    return applyRules(candidate, rules);
  }, [debouncedUrl, debouncedTitle, rules]);

  // Map collections for quick lookup
  const collectionById = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);

  // Handlers for reordering
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const sorted = [...rules].sort((a, b) => a.order - b.order);
    const item = sorted[index];
    sorted[index] = sorted[index - 1];
    sorted[index - 1] = item;
    reorderRules(sorted.map((r) => r.id));
  };

  const handleMoveDown = (index: number) => {
    const sorted = [...rules].sort((a, b) => a.order - b.order);
    if (index >= sorted.length - 1) return;
    const item = sorted[index];
    sorted[index] = sorted[index + 1];
    sorted[index + 1] = item;
    reorderRules(sorted.map((r) => r.id));
  };

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
  };

  const handleDrop = (dropIndex: number) => {
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      return;
    }
    const sorted = [...rules].sort((a, b) => a.order - b.order);
    const [moved] = sorted.splice(draggedIndex, 1);
    sorted.splice(dropIndex, 0, moved);
    setDraggedIndex(null);
    reorderRules(sorted.map((r) => r.id));
  };

  // Re-run rules diff computation
  const diffData = useMemo(() => {
    return generateRulesDiff(bookmarks, rules, collections);
  }, [bookmarks, rules, collections]);

  const handleCommitBulk = async (selectedIds: string[]) => {
    const { updatedCount } = await applyRulesBulk(selectedIds);
    setFeedback({
      type: 'success',
      message: `Rules applied! Updated ${updatedCount} bookmarks. You can undo this action anytime.`,
    });
  };

  const handleUndo = async () => {
    const success = await undoLastRulesBulk();
    if (success) {
      setFeedback({
        type: 'success',
        message: 'Successfully undid the last bulk rules execution.',
      });
    }
  };

  // Sorted rules by order
  const sortedRules = useMemo(() => {
    return [...rules].sort((a, b) => a.order - b.order);
  }, [rules]);

  return (
    <div className="space-y-5">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-2 border-b border-white/40 dark:border-white/10">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sliders size={16} className="text-sky-500" />
            <span>Automatic Bookmark Rules</span>
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Automatically organize, sort into collections, and tag bookmarks when captured.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {lastRulesUndoSnapshot && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold glass-pill text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-all cursor-pointer"
              title="Undo last bulk run"
            >
              <RotateCcw size={13} />
              <span>Undo Re-run</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsDiffModalOpen(true)}
            disabled={rules.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold glass-pill text-slate-700 dark:text-slate-200 hover:text-sky-500 transition-all cursor-pointer disabled:opacity-40"
          >
            <Play size={13} />
            <span>Re-run on Existing</span>
          </button>

          <button
            type="button"
            onClick={() => setEditorRule('new')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-sm shadow-sky-500/25 transition-all cursor-pointer"
          >
            <Plus size={14} />
            <span>New Rule</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-2xl text-xs flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5 text-emerald-500" />
          ) : (
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5 text-rose-500" />
          )}
          <span className="font-medium flex-1">{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>
      )}

      {/* Live "Test All Rules" Simulator */}
      <div className="p-4 rounded-2xl glass-card border border-white/50 dark:border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <Sparkles size={13} />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block leading-tight">
                Live Rule Simulator
              </span>
              <span className="text-[10px] text-slate-400">
                Paste any URL/Title to test which rules trigger and what tags/collection result
              </span>
            </div>
          </div>
          <span className="text-[10px] font-bold text-slate-400">
            {liveTestResult.matchedRules.length} of {rules.filter((r) => r.enabled).length} Rules Matched
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <input
            type="text"
            placeholder="Paste URL to test..."
            value={rawTestUrl}
            onChange={(e) => setRawTestUrl(e.target.value)}
            className="glass-input text-xs px-3 py-1.5 rounded-xl font-mono text-slate-800 dark:text-slate-200"
          />
          <input
            type="text"
            placeholder="Paste Page Title to test..."
            value={rawTestTitle}
            onChange={(e) => setRawTestTitle(e.target.value)}
            className="glass-input text-xs px-3 py-1.5 rounded-xl text-slate-800 dark:text-slate-200"
          />
        </div>

        {/* Live Evaluation Output */}
        <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 space-y-2 text-[11px]">
          {liveTestResult.matchedRules.length === 0 ? (
            <p className="text-slate-400 italic">No rules matched this URL and title.</p>
          ) : (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-slate-500">Matching Rules:</span>
                {liveTestResult.matchedRules.map((r, idx) => (
                  <span
                    key={r.id}
                    className="px-2 py-0.5 rounded-lg bg-sky-500/20 text-sky-700 dark:text-sky-300 font-semibold border border-sky-500/30 flex items-center gap-1"
                  >
                    <span>#{idx + 1} {r.name}</span>
                    {r.stopOnMatch && (
                      <span title="First match wins">
                        <Zap size={10} className="text-amber-500" />
                      </span>
                    )}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-black/5 dark:border-white/5">
                <span className="font-bold text-slate-500">Result:</span>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
                  <Folder size={11} />
                  {collectionById.get(liveTestResult.finalCollectionId || '')?.name || 'Unsorted'}
                </span>
                {liveTestResult.finalTags.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold flex items-center gap-1"
                  >
                    <TagIcon size={10} />
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Rules List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Rules Priority List ({sortedRules.length})
          </label>
          <span className="text-[10px] text-slate-400">
            Rules run top to bottom. Drag or use arrows to change priority.
          </span>
        </div>

        {sortedRules.length === 0 ? (
          <div className="py-12 glass-card rounded-2xl flex flex-col items-center justify-center text-center p-6 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
              <Sliders size={24} />
            </div>
            <div>
              <h5 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                No rules created yet
              </h5>
              <p className="text-xs text-slate-400 max-w-sm mt-1">
                Create rules to automatically sort articles from specific websites into folders, tag repos, or organize work links.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditorRule('new')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-white shadow-sm transition-all cursor-pointer"
            >
              <Plus size={14} />
              <span>Create First Rule</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {sortedRules.map((r, index) => {
              const setColAction = r.actions.find((a) => a.type === 'set_collection');
              const addTagsAction = r.actions.find((a) => a.type === 'add_tags');
              const destCol = setColAction?.collectionId
                ? collectionById.get(setColAction.collectionId)
                : null;

              return (
                <div
                  key={r.id}
                  draggable
                  onDragStart={() => handleDragStart(index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDrop={() => handleDrop(index)}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    r.enabled
                      ? 'glass-card border-white/50 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/20'
                      : 'glass-card border-white/20 dark:border-white/5 opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Drag Handle & Priority badge */}
                      <div className="flex items-center gap-1 text-slate-400 cursor-grab active:cursor-grabbing">
                        <GripVertical size={14} />
                        <span className="text-[11px] font-mono font-bold text-slate-400 w-5">
                          #{index + 1}
                        </span>
                      </div>

                      {/* Enable Toggle */}
                      <input
                        type="checkbox"
                        checked={r.enabled}
                        onChange={() => toggleRule(r.id)}
                        className="w-4 h-4 text-sky-600 rounded focus:ring-sky-500 cursor-pointer"
                        title={r.enabled ? 'Disable rule' : 'Enable rule'}
                      />

                      {/* Name & Badges */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                            {r.name}
                          </span>
                          {r.stopOnMatch && (
                            <span className="px-1.5 py-0.2 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-bold border border-amber-500/25 flex items-center gap-1">
                              <Zap size={9} />
                              <span>First Match Wins</span>
                            </span>
                          )}
                        </div>

                        {/* Condition summary */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 mt-1">
                          <span>
                            If {r.conditionLogic === 'AND' ? 'ALL' : 'ANY'} of:
                          </span>
                          {r.conditions.map((c, ci) => (
                            <span
                              key={c.id}
                              className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/5 font-mono text-slate-600 dark:text-slate-300"
                            >
                              {c.field} {c.operator} &ldquo;{c.value}&rdquo;
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Actions and Controls */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {/* Action summary badge */}
                      <div className="hidden sm:flex items-center gap-1.5 text-[11px]">
                        {setColAction && (
                          <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 font-semibold flex items-center gap-1">
                            <Folder size={11} />
                            {destCol?.name || 'Unsorted'}
                          </span>
                        )}
                        {addTagsAction && addTagsAction.tags && addTagsAction.tags.length > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1">
                            <TagIcon size={10} />
                            {addTagsAction.tags.slice(0, 2).map((t) => `#${t}`).join(' ')}
                            {addTagsAction.tags.length > 2 && ` +${addTagsAction.tags.length - 2}`}
                          </span>
                        )}
                      </div>

                      {/* Reorder Buttons */}
                      <div className="flex flex-col">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveUp(index)}
                          className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20 cursor-pointer"
                          title="Move priority up"
                        >
                          <ChevronUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={index === sortedRules.length - 1}
                          onClick={() => handleMoveDown(index)}
                          className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-20 cursor-pointer"
                          title="Move priority down"
                        >
                          <ChevronDown size={13} />
                        </button>
                      </div>

                      {/* Edit Button */}
                      <button
                        type="button"
                        onClick={() => setEditorRule(r)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-sky-500 hover:bg-sky-500/10 transition-colors cursor-pointer"
                        title="Edit rule"
                      >
                        <Edit2 size={13} />
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        onClick={() => deleteRule(r.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title="Delete rule"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Editor Modal */}
      {editorRule !== null && (
        <RuleEditorModal
          rule={editorRule === 'new' ? null : editorRule}
          collections={collections}
          onSave={async (ruleData) => {
            if (editorRule === 'new') {
              await addRule(ruleData);
            } else {
              await updateRule(editorRule.id, ruleData);
            }
            setEditorRule(null);
          }}
          onClose={() => setEditorRule(null)}
        />
      )}

      {/* Diff / Bulk Re-apply Modal */}
      {isDiffModalOpen && (
        <RulesDiffModal
          diffs={diffData.diffs}
          collections={collections}
          totalEvaluated={diffData.totalEvaluated}
          onCommit={handleCommitBulk}
          onClose={() => setIsDiffModalOpen(false)}
        />
      )}
    </div>
  );
}
