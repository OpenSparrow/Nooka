import { Bookmark, BookmarkRule, Collection, RuleCondition, RuleField, RuleOperator } from '@/types';

export interface RuleEvaluationCandidate {
  url: string;
  title: string;
  description?: string;
  tags?: string[];
  domain?: string;
}

export interface RulesEvaluationResult {
  matchedRules: BookmarkRule[];
  matchedRuleIds: string[];
  finalCollectionId: string | null;
  finalTags: string[];
  addedTags: string[];
  hasChanges: boolean;
  stoppedByRule: BookmarkRule | null;
}

export interface BookmarkRuleDiff {
  bookmarkId: string;
  title: string;
  url: string;
  currentCollectionId: string | null;
  newCollectionId: string | null;
  collectionChanged: boolean;
  currentTags: string[];
  newTags: string[];
  addedTags: string[];
  tagsChanged: boolean;
  matchedRuleNames: string[];
}

const MAX_REGEX_INPUT_LENGTH = 5000;

/**
 * Cleanly extracts hostname domain from a URL, stripping protocol, port, path, and leading 'www.'
 */
export function extractDomain(url: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url.startsWith('http://') || url.startsWith('https://') ? url : `https://${url}`);
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    // Fallback regex extraction
    const match = url.match(/^(?:https?:\/\/)?(?:www\.)?([^\/:]+)/i);
    return match ? match[1].toLowerCase() : url.toLowerCase();
  }
}

/**
 * Validates raw regex pattern and returns inline error details if invalid.
 */
export function validateRegex(pattern: string): { valid: boolean; error?: string } {
  if (!pattern) {
    return { valid: false, error: 'Regex pattern cannot be empty.' };
  }

  // Guard against known catastrophic backtracking patterns like (a+)+ or (x*)*
  if (/(\([^)]*[+*]\)[+*])|(\[[^\]]*[+*]\][+*])/.test(pattern)) {
    return { valid: false, error: 'Suspicious nested quantifier pattern detected. Avoid nested quantifiers (e.g. (a+)+).' };
  }

  try {
    new RegExp(pattern);
    return { valid: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid regular expression.';
    return { valid: false, error: msg };
  }
}

/**
 * Safely executes regex match with input length limits and ReDoS protection.
 */
export function safeRegexTest(pattern: string, input: string, caseSensitive: boolean = false): boolean {
  if (!pattern || input === undefined || input === null) return false;

  // Trim input length to prevent catastrophic backtracking on massive text blocks
  const sanitizedInput = String(input).slice(0, MAX_REGEX_INPUT_LENGTH);

  try {
    const flags = caseSensitive ? '' : 'i';
    const regex = new RegExp(pattern, flags);
    return regex.test(sanitizedInput);
  } catch {
    return false;
  }
}

/**
 * Tests whether a string value matches a condition operator.
 */
function testValueMatch(fieldVal: string, operator: RuleOperator, targetVal: string, caseSensitive: boolean): boolean {
  const source = caseSensitive ? fieldVal : fieldVal.toLowerCase();
  const target = caseSensitive ? targetVal : targetVal.toLowerCase();

  switch (operator) {
    case 'contains':
      return source.includes(target);
    case 'starts_with':
      return source.startsWith(target);
    case 'ends_with':
      return source.endsWith(target);
    case 'exact':
      return source === target;
    case 'regex':
      return safeRegexTest(targetVal, fieldVal, caseSensitive);
    default:
      return false;
  }
}

/**
 * Evaluates a single condition against candidate bookmark data.
 */
export function matchCondition(condition: RuleCondition, candidate: RuleEvaluationCandidate): boolean {
  const { field, operator, value, caseSensitive = false } = condition;
  if (!value && operator !== 'regex') return false;

  switch (field) {
    case 'url':
      return testValueMatch(candidate.url || '', operator, value, caseSensitive);

    case 'title':
      return testValueMatch(candidate.title || '', operator, value, caseSensitive);

    case 'domain': {
      const domain = candidate.domain || extractDomain(candidate.url || '');
      return testValueMatch(domain, operator, value, caseSensitive);
    }

    case 'description':
      return testValueMatch(candidate.description || '', operator, value, caseSensitive);

    case 'tags': {
      const tags = candidate.tags || [];
      if (tags.length === 0) return false;
      // Match if ANY tag satisfies the condition
      return tags.some((tag) => testValueMatch(tag, operator, value, caseSensitive));
    }

    default:
      return false;
  }
}

/**
 * Evaluates whether an entire rule matches candidate bookmark data.
 */
export function evaluateRule(rule: BookmarkRule, candidate: RuleEvaluationCandidate): boolean {
  if (!rule.enabled || !rule.conditions || rule.conditions.length === 0) {
    return false;
  }

  if (rule.conditionLogic === 'OR') {
    return rule.conditions.some((cond) => matchCondition(cond, candidate));
  }

  // Default is 'AND'
  return rule.conditions.every((cond) => matchCondition(cond, candidate));
}

/**
 * Runs a list of rules sequentially over a candidate bookmark, respecting priorities and stopOnMatch.
 */
export function applyRules(
  candidate: RuleEvaluationCandidate,
  rules: BookmarkRule[],
  initialCollectionId: string | null = null,
  initialTags: string[] = []
): RulesEvaluationResult {
  // Sort enabled rules by priority order (lowest number = highest priority)
  const sortedRules = [...rules]
    .filter((r) => r.enabled)
    .sort((a, b) => a.order - b.order);

  const matchedRules: BookmarkRule[] = [];
  const matchedRuleIds: string[] = [];
  let currentCollectionId = initialCollectionId;
  const tagSet = new Set<string>((initialTags || []).map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean));
  const newlyAddedTagsSet = new Set<string>();
  let stoppedByRule: BookmarkRule | null = null;

  for (const rule of sortedRules) {
    // Provide current candidate state (including tags added so far by earlier rules)
    const currentCandidate: RuleEvaluationCandidate = {
      ...candidate,
      tags: Array.from(tagSet),
    };

    if (evaluateRule(rule, currentCandidate)) {
      matchedRules.push(rule);
      matchedRuleIds.push(rule.id);

      // Execute actions
      for (const action of rule.actions || []) {
        if (action.type === 'set_collection' && action.collectionId !== undefined) {
          currentCollectionId = action.collectionId;
        } else if (action.type === 'add_tags' && action.tags) {
          for (const t of action.tags) {
            const clean = t.trim().toLowerCase().replace(/^#/, '');
            if (clean) {
              if (!tagSet.has(clean)) {
                newlyAddedTagsSet.add(clean);
              }
              tagSet.add(clean);
            }
          }
        }
      }

      if (rule.stopOnMatch) {
        stoppedByRule = rule;
        break;
      }
    }
  }

  const finalTags = Array.from(tagSet);
  const addedTags = Array.from(newlyAddedTagsSet);
  const collectionChanged = currentCollectionId !== initialCollectionId;
  const tagsChanged = addedTags.length > 0;

  return {
    matchedRules,
    matchedRuleIds,
    finalCollectionId: currentCollectionId,
    finalTags,
    addedTags,
    hasChanges: collectionChanged || tagsChanged,
    stoppedByRule,
  };
}

/**
 * Computes a diff of what changes will happen if rules are re-applied to existing bookmarks.
 */
export function generateRulesDiff(
  bookmarks: Bookmark[],
  rules: BookmarkRule[],
  collections: Collection[]
): {
  diffs: BookmarkRuleDiff[];
  totalEvaluated: number;
  totalChanged: number;
} {
  const activeBookmarks = bookmarks.filter((b) => !b.isTrash);
  const diffs: BookmarkRuleDiff[] = [];

  for (const bm of activeBookmarks) {
    const candidate: RuleEvaluationCandidate = {
      url: bm.url,
      title: bm.title,
      description: bm.description,
      tags: bm.tags,
      domain: extractDomain(bm.url),
    };

    const result = applyRules(candidate, rules, bm.collectionId, bm.tags);

    if (result.hasChanges) {
      diffs.push({
        bookmarkId: bm.id,
        title: bm.title || bm.url,
        url: bm.url,
        currentCollectionId: bm.collectionId,
        newCollectionId: result.finalCollectionId,
        collectionChanged: result.finalCollectionId !== bm.collectionId,
        currentTags: bm.tags,
        newTags: result.finalTags,
        addedTags: result.addedTags,
        tagsChanged: result.addedTags.length > 0,
        matchedRuleNames: result.matchedRules.map((r) => r.name),
      });
    }
  }

  return {
    diffs,
    totalEvaluated: activeBookmarks.length,
    totalChanged: diffs.length,
  };
}
