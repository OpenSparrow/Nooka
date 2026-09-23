import React, { useState, useEffect, useMemo } from 'react';
import { BookmarkRule, Collection, RuleAction, RuleCondition, RuleField, RuleOperator } from '@/types';
import { generateId } from '@/lib/utils';
import { validateRegex, evaluateRule, extractDomain, applyRules } from '@/lib/rulesEngine';
import { RULE_TEMPLATES, RuleTemplate } from '@/lib/ruleTemplates';
import {
  X,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Folder,
  Tag as TagIcon,
  Sparkles,
  Zap,
  Sliders,
  Check,
  BookOpen,
  Code,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';

interface RuleEditorModalProps {
  rule?: BookmarkRule | null;
  collections: Collection[];
  onSave: (ruleData: Omit<BookmarkRule, 'id' | 'order' | 'created_at' | 'updated_at'>) => void;
  onClose: () => void;
}

const FIELD_OPTIONS: { value: RuleField; label: string }[] = [
  { value: 'url', label: 'URL' },
  { value: 'domain', label: 'Domain / Hostname' },
  { value: 'title', label: 'Page Title' },
  { value: 'tags', label: 'Existing Tags' },
  { value: 'description', label: 'Notes / Description' },
];

const OPERATOR_OPTIONS: { value: RuleOperator; label: string }[] = [
  { value: 'contains', label: 'contains' },
  { value: 'starts_with', label: 'starts with' },
  { value: 'ends_with', label: 'ends with' },
  { value: 'exact', label: 'exact match' },
  { value: 'regex', label: 'matches regex' },
];

export function RuleEditorModal({ rule, collections, onSave, onClose }: RuleEditorModalProps) {
  const [name, setName] = useState(rule?.name || '');
  const [enabled, setEnabled] = useState(rule ? rule.enabled : true);
  const [stopOnMatch, setStopOnMatch] = useState(rule ? rule.stopOnMatch : false);
  const [conditionLogic, setConditionLogic] = useState<'AND' | 'OR'>(rule?.conditionLogic || 'AND');

  const [conditions, setConditions] = useState<RuleCondition[]>(
    rule?.conditions && rule.conditions.length > 0
      ? rule.conditions
      : [
          {
            id: generateId(),
            field: 'domain',
            operator: 'contains',
            value: '',
            caseSensitive: false,
          },
        ]
  );

  // Actions
  const existingSetCol = rule?.actions.find((a) => a.type === 'set_collection');
  const existingAddTags = rule?.actions.find((a) => a.type === 'add_tags');

  const [setCollectionEnabled, setSetCollectionEnabled] = useState(Boolean(existingSetCol));
  const [targetCollectionId, setTargetCollectionId] = useState<string | null>(
    existingSetCol?.collectionId || null
  );

  const [addTagsEnabled, setAddTagsEnabled] = useState(Boolean(existingAddTags));
  const [tagsInput, setTagsInput] = useState<string>(
    existingAddTags?.tags ? existingAddTags.tags.join(', ') : ''
  );

  // Template modal state
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [templateFilter, setTemplateFilter] = useState<string>('All');

  // Live test sandbox within editor
  const [testUrl, setTestUrl] = useState('https://github.com/facebook/react');
  const [testTitle, setTestTitle] = useState('React - A JavaScript library for building user interfaces');

  // Condition handlers
  const addCondition = () => {
    setConditions([
      ...conditions,
      {
        id: generateId(),
        field: 'domain',
        operator: 'contains',
        value: '',
        caseSensitive: false,
      },
    ]);
  };

  const updateCondition = (id: string, updates: Partial<RuleCondition>) => {
    setConditions(conditions.map((c) => (c.id === id ? { ...c, ...updates } : c)));
  };

  const removeCondition = (id: string) => {
    if (conditions.length <= 1) return;
    setConditions(conditions.filter((c) => c.id !== id));
  };

  // Apply a template to the current rule form
  const applyTemplate = (tmpl: RuleTemplate) => {
    setName(tmpl.ruleName);
    setStopOnMatch(tmpl.stopOnMatch);
    setConditions([
      {
        id: generateId(),
        field: tmpl.field,
        operator: tmpl.operator,
        value: tmpl.pattern,
        caseSensitive: false,
      },
    ]);
    if (tmpl.suggestedTags && tmpl.suggestedTags.length > 0) {
      setAddTagsEnabled(true);
      setTagsInput(tmpl.suggestedTags.join(', '));
    }
    setTestUrl(tmpl.sampleUrl);
    setTestTitle(tmpl.sampleTitle);
    setShowTemplatesModal(false);
  };

  // Insert regex from template into a specific condition
  const insertRegexPattern = (conditionId: string, tmpl: RuleTemplate) => {
    updateCondition(conditionId, {
      field: 'url',
      operator: 'regex',
      value: tmpl.pattern,
    });
    setTestUrl(tmpl.sampleUrl);
    setTestTitle(tmpl.sampleTitle);
  };

  // Build the temporary rule for live evaluation
  const compiledActions = useMemo(() => {
    const acts: RuleAction[] = [];
    if (setCollectionEnabled) {
      acts.push({
        id: 'act-col',
        type: 'set_collection',
        collectionId: targetCollectionId,
      });
    }
    if (addTagsEnabled) {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
        .filter(Boolean);
      if (parsedTags.length > 0) {
        acts.push({
          id: 'act-tags',
          type: 'add_tags',
          tags: parsedTags,
        });
      }
    }
    return acts;
  }, [setCollectionEnabled, targetCollectionId, addTagsEnabled, tagsInput]);

  const previewRule: BookmarkRule = useMemo(
    () => ({
      id: rule?.id || 'temp',
      name: name || 'Untitled Rule',
      enabled: true,
      order: 0,
      stopOnMatch,
      conditionLogic,
      conditions,
      actions: compiledActions,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }),
    [rule, name, stopOnMatch, conditionLogic, conditions, compiledActions]
  );

  // Live test result
  const testCandidate = useMemo(
    () => ({
      url: testUrl,
      title: testTitle,
      domain: extractDomain(testUrl),
    }),
    [testUrl, testTitle]
  );

  const testMatch = useMemo(() => {
    return evaluateRule(previewRule, testCandidate);
  }, [previewRule, testCandidate]);

  // Validation
  const hasInvalidRegex = useMemo(() => {
    return conditions.some(
      (c) => c.operator === 'regex' && !validateRegex(c.value).valid
    );
  }, [conditions]);

  const canSave =
    name.trim().length > 0 &&
    conditions.length > 0 &&
    !hasInvalidRegex &&
    (setCollectionEnabled || addTagsEnabled);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canSave) return;

    onSave({
      name: name.trim(),
      enabled,
      stopOnMatch,
      conditionLogic,
      conditions,
      actions: compiledActions,
    });
  };

  const categories = useMemo(() => {
    const cats = Array.from(new Set(RULE_TEMPLATES.map((t) => t.category)));
    return ['All', ...cats];
  }, []);

  const filteredTemplates = useMemo(() => {
    if (templateFilter === 'All') return RULE_TEMPLATES;
    return RULE_TEMPLATES.filter((t) => t.category === templateFilter);
  }, [templateFilter]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="glass-modal rounded-3xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh] shadow-2xl border border-white/40 dark:border-white/10 relative">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/50 dark:border-white/10 flex items-center justify-between shrink-0 bg-white/20 dark:bg-slate-900/20">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-sky-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/25">
              <Sliders size={16} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                {rule ? 'Edit Rule' : 'Create Bookmark Rule'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Automatically organize bookmarks as soon as they are captured
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Templates Trigger Button */}
            <button
              type="button"
              onClick={() => setShowTemplatesModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300 hover:bg-sky-500/10 transition-all cursor-pointer shadow-xs"
              title="Browse pre-configured regex templates"
            >
              <Sparkles size={13} className="text-amber-500" />
              <span>Regex Templates</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Modal Scroll Body with Prominent Scrollbar */}
        <form
          id="rule-editor-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6 text-xs"
        >
          {/* Rule Name & Active switch */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                  Rule Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. GitHub Pull Requests, YouTube Videos, Research Papers"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full glass-input text-xs px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center gap-2 pt-5">
                <input
                  type="checkbox"
                  id="rule-enabled"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="w-4 h-4 text-sky-600 rounded focus:ring-sky-500 cursor-pointer"
                />
                <label
                  htmlFor="rule-enabled"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Enabled
                </label>
              </div>
            </div>

            {/* Stop on match toggle */}
            <div className="p-3 rounded-2xl glass-card border border-white/50 dark:border-white/5 flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Zap size={13} className="text-amber-500" />
                  <span>Stop Processing Further Rules on Match</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  When enabled, if this rule matches, subsequent lower-priority rules will not be executed.
                </p>
              </div>
              <input
                type="checkbox"
                checked={stopOnMatch}
                onChange={(e) => setStopOnMatch(e.target.checked)}
                className="w-4 h-4 text-amber-500 rounded focus:ring-amber-500 cursor-pointer mt-1"
              />
            </div>
          </div>

          {/* Condition Builder */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Conditions
                </label>
                {/* AND / OR logic toggle */}
                <div className="inline-flex rounded-lg p-0.5 bg-slate-200/50 dark:bg-slate-800/60 border border-white/40 dark:border-white/5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setConditionLogic('AND')}
                    className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      conditionLogic === 'AND'
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    Match ALL (AND)
                  </button>
                  <button
                    type="button"
                    onClick={() => setConditionLogic('OR')}
                    className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      conditionLogic === 'OR'
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    Match ANY (OR)
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={addCondition}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                <Plus size={13} />
                <span>Add Condition</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {conditions.map((cond, index) => {
                const regexCheck =
                  cond.operator === 'regex' ? validateRegex(cond.value) : { valid: true };

                return (
                  <div
                    key={cond.id}
                    className="p-3.5 rounded-2xl glass-card border border-white/50 dark:border-white/5 space-y-2.5 transition-all"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-400 w-4">
                        #{index + 1}
                      </span>

                      {/* Field */}
                      <select
                        value={cond.field}
                        onChange={(e) =>
                          updateCondition(cond.id, { field: e.target.value as RuleField })
                        }
                        className="glass-input text-xs px-2.5 py-1.5 rounded-xl font-medium text-slate-800 dark:text-slate-200"
                      >
                        {FIELD_OPTIONS.map((f) => (
                          <option key={f.value} value={f.value} className="dark:bg-slate-900">
                            {f.label}
                          </option>
                        ))}
                      </select>

                      {/* Operator */}
                      <select
                        value={cond.operator}
                        onChange={(e) =>
                          updateCondition(cond.id, { operator: e.target.value as RuleOperator })
                        }
                        className="glass-input text-xs px-2.5 py-1.5 rounded-xl font-medium text-slate-800 dark:text-slate-200"
                      >
                        {OPERATOR_OPTIONS.map((op) => (
                          <option key={op.value} value={op.value} className="dark:bg-slate-900">
                            {op.label}
                          </option>
                        ))}
                      </select>

                      {/* Value Input */}
                      <input
                        type="text"
                        placeholder={
                          cond.operator === 'regex'
                            ? '^https?://github\\.com/[^/]+/[^/]+/pull/\\d+'
                            : cond.field === 'domain'
                            ? 'github.com'
                            : 'value to match...'
                        }
                        value={cond.value}
                        onChange={(e) => updateCondition(cond.id, { value: e.target.value })}
                        className="flex-1 min-w-[170px] glass-input text-xs px-3 py-1.5 rounded-xl text-slate-900 dark:text-slate-100 font-mono"
                      />

                      {/* Remove button */}
                      {conditions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCondition(cond.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Remove condition"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>

                    {/* Regex Template helper & validation */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pl-6 text-[11px]">
                      {cond.operator === 'regex' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {cond.value.trim() && !regexCheck.valid ? (
                            <div className="flex items-center gap-1 text-rose-500 font-medium">
                              <AlertCircle size={12} />
                              <span>{regexCheck.error}</span>
                            </div>
                          ) : cond.value.trim() && regexCheck.valid ? (
                            <div className="flex items-center gap-1 text-emerald-500 font-medium">
                              <CheckCircle2 size={12} />
                              <span>Valid regular expression</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">
                              Enter a raw regex pattern or pick a template:
                            </span>
                          )}

                          {/* Quick regex insertion pills */}
                          <div className="flex flex-wrap items-center gap-1">
                            {RULE_TEMPLATES.slice(0, 4).map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => insertRegexPattern(cond.id, t)}
                                className="text-[10px] px-2 py-0.5 rounded-md glass-pill text-sky-600 dark:text-sky-400 hover:bg-sky-500/15 transition-colors cursor-pointer"
                                title={`Use regex: ${t.pattern}`}
                              >
                                + {t.title.split(' ')[0]}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setShowTemplatesModal(true)}
                              className="text-[10px] px-1.5 py-0.5 rounded-md text-slate-400 hover:text-sky-500 underline cursor-pointer"
                            >
                              More...
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span />
                      )}

                      <label className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 cursor-pointer ml-auto">
                        <input
                          type="checkbox"
                          checked={cond.caseSensitive || false}
                          onChange={(e) =>
                            updateCondition(cond.id, { caseSensitive: e.target.checked })
                          }
                          className="w-3.5 h-3.5 text-sky-600 rounded focus:ring-sky-500"
                        />
                        <span>Case-sensitive</span>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Builder */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Actions
            </label>

            <div className="space-y-3">
              {/* Action 1: Set Collection */}
              <div className="p-3.5 rounded-2xl glass-card border border-white/50 dark:border-white/5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="act-set-col"
                      checked={setCollectionEnabled}
                      onChange={(e) => setSetCollectionEnabled(e.target.checked)}
                      className="w-4 h-4 text-sky-600 rounded focus:ring-sky-500 cursor-pointer"
                    />
                    <label
                      htmlFor="act-set-col"
                      className="font-bold text-slate-800 dark:text-slate-200 cursor-pointer flex items-center gap-1.5"
                    >
                      <Folder size={14} className="text-sky-500" />
                      <span>Move to Collection</span>
                    </label>
                  </div>
                </div>

                {setCollectionEnabled && (
                  <div className="pl-6 pt-1">
                    <select
                      value={targetCollectionId || ''}
                      onChange={(e) => setTargetCollectionId(e.target.value || null)}
                      className="w-full glass-input text-xs px-3 py-2 rounded-xl text-slate-800 dark:text-slate-200"
                    >
                      <option value="" className="dark:bg-slate-900">
                        Unsorted (Root)
                      </option>
                      {collections.map((col) => (
                        <option key={col.id} value={col.id} className="dark:bg-slate-900">
                          {col.parentId ? '↳ ' : ''}
                          {col.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Action 2: Add Tags */}
              <div className="p-3.5 rounded-2xl glass-card border border-white/50 dark:border-white/5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="act-add-tags"
                      checked={addTagsEnabled}
                      onChange={(e) => setAddTagsEnabled(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 cursor-pointer"
                    />
                    <label
                      htmlFor="act-add-tags"
                      className="font-bold text-slate-800 dark:text-slate-200 cursor-pointer flex items-center gap-1.5"
                    >
                      <TagIcon size={14} className="text-indigo-500" />
                      <span>Add Tag(s)</span>
                    </label>
                  </div>
                </div>

                {addTagsEnabled && (
                  <div className="pl-6 pt-1 space-y-1.5">
                    <input
                      type="text"
                      placeholder="e.g. dev, react, reading (comma-separated)"
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      className="w-full glass-input text-xs px-3 py-2 rounded-xl text-slate-800 dark:text-slate-200"
                    />
                    <p className="text-[10px] text-slate-400">
                      Separate multiple tags with commas. New tags will be registered automatically.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Live "Test This Rule" Sandbox */}
          <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-white/40 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Sparkles size={14} className="text-amber-500" />
                <span>Test This Rule Live</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-xs ${
                  testMatch
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25'
                    : 'bg-slate-400/15 text-slate-500 border border-slate-400/20'
                }`}
              >
                {testMatch ? <Check size={11} strokeWidth={3} /> : <X size={11} strokeWidth={3} />}
                {testMatch ? 'Rule Matches' : 'No Match'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-medium text-slate-400 block mb-1">
                  Test URL:
                </label>
                <input
                  type="text"
                  value={testUrl}
                  onChange={(e) => setTestUrl(e.target.value)}
                  className="w-full glass-input text-xs px-2.5 py-1.5 rounded-xl font-mono text-slate-800 dark:text-slate-200"
                />
              </div>

              <div>
                <label className="text-[10px] font-medium text-slate-400 block mb-1">
                  Test Title:
                </label>
                <input
                  type="text"
                  value={testTitle}
                  onChange={(e) => setTestTitle(e.target.value)}
                  className="w-full glass-input text-xs px-2.5 py-1.5 rounded-xl text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            {testMatch && (
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center gap-2">
                <span className="font-semibold">Resulting Actions:</span>
                {setCollectionEnabled && (
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 font-medium flex items-center gap-1">
                    <Folder size={11} />
                    {collections.find((c) => c.id === targetCollectionId)?.name || 'Unsorted'}
                  </span>
                )}
                {addTagsEnabled && tagsInput.trim() && (
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 font-medium flex items-center gap-1">
                    <TagIcon size={11} />
                    {tagsInput}
                  </span>
                )}
              </div>
            )}
          </div>
        </form>

        {/* Pinned Sticky Footer - ALWAYS Visible at Bottom */}
        <div className="px-6 py-3.5 border-t border-white/50 dark:border-white/10 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md flex items-center justify-between shrink-0 z-20">
          <div className="text-[11px]">
            {!canSave ? (
              <span className="text-amber-500 dark:text-amber-400 flex items-center gap-1">
                <AlertCircle size={12} />
                {!name.trim()
                  ? 'Enter a rule name'
                  : hasInvalidRegex
                  ? 'Resolve invalid regex pattern'
                  : 'Enable at least one action (collection or tag)'}
              </span>
            ) : (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle2 size={12} />
                <span>Ready to save</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold glass-pill text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={!canSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-md shadow-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <Check size={13} strokeWidth={3} />
              <span>{rule ? 'Save Changes' : 'Create Rule'}</span>
            </button>
          </div>
        </div>

        {/* Templates Modal Drawer Overlay */}
        {showTemplatesModal && (
          <div className="absolute inset-0 z-30 bg-black/60 backdrop-blur-md flex flex-col p-4 animate-in fade-in duration-150">
            <div className="glass-modal rounded-2xl w-full h-full flex flex-col overflow-hidden border border-white/40 dark:border-white/10 shadow-2xl">
              {/* Templates Header */}
              <div className="px-5 py-3.5 border-b border-white/50 dark:border-white/10 flex items-center justify-between shrink-0 bg-white/20 dark:bg-slate-900/20">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500 to-sky-500 text-white flex items-center justify-center">
                    <BookOpen size={14} />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      Regex Rule Templates
                    </h4>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Choose a pre-configured template with validated regex patterns and tags
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowTemplatesModal(false)}
                  className="p-1 rounded-lg glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Category Filter Pills */}
              <div className="px-5 py-2 border-b border-white/30 dark:border-white/5 flex flex-wrap gap-1.5 shrink-0 bg-white/10 dark:bg-slate-900/10">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTemplateFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all cursor-pointer ${
                      templateFilter === cat
                        ? 'bg-sky-500 text-white shadow-xs'
                        : 'glass-pill text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Template Cards List */}
              <div className="p-4 overflow-y-auto custom-scrollbar flex-1 space-y-2.5">
                {filteredTemplates.map((tmpl) => (
                  <div
                    key={tmpl.id}
                    className="p-3.5 rounded-2xl glass-card border border-white/50 dark:border-white/5 hover:border-sky-500/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white">
                          {tmpl.title}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-slate-200/60 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 font-medium">
                          {tmpl.category}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {tmpl.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-[10px]">
                        <span className="font-mono px-2 py-0.5 rounded bg-slate-900/5 dark:bg-white/5 text-sky-600 dark:text-sky-400 truncate max-w-[280px]">
                          {tmpl.pattern}
                        </span>
                        <div className="flex items-center gap-1">
                          {tmpl.suggestedTags.map((tag) => (
                            <span
                              key={tag}
                              className="px-1.5 py-0.2 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-medium"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => applyTemplate(tmpl)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-semibold text-xs shadow-sm transition-all cursor-pointer shrink-0"
                    >
                      <span>Use Template</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
