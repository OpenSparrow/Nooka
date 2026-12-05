import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function formatDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(date);
  } catch {
    return '';
  }
}

export function getFaviconFallback(url: string): string {
  try {
    const parsed = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${parsed.hostname}&sz=64`;
  } catch {
    return '';
  }
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'id_' + Math.random().toString(36).substring(2, 11) + Date.now().toString(36);
}

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'igshid',
]);

/**
 * Normalizes a URL for duplicate detection by stripping common tracking parameters,
 * lowercasing the hostname, and removing trailing slashes on non-root paths.
 */
export function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const withProtocol =
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    parsed.hostname = parsed.hostname.toLowerCase();
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }
    return parsed.toString();
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}

export interface ParsedSearchQuery {
  sites: string[];
  tags: string[];
  onlyFavorites: boolean;
  onlyUnsorted: boolean;
  textTerms: string[];
}

export function parseSearchQuery(rawQuery: string): ParsedSearchQuery {
  const tokens = rawQuery.trim().split(/\s+/).filter(Boolean);
  const result: ParsedSearchQuery = {
    sites: [],
    tags: [],
    onlyFavorites: false,
    onlyUnsorted: false,
    textTerms: [],
  };

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower.startsWith('site:') && lower.length > 5) {
      result.sites.push(lower.slice(5).replace(/^www\./, ''));
    } else if (lower.startsWith('#') && lower.length > 1) {
      result.tags.push(lower.slice(1));
    } else if (lower === 'is:fav' || lower === 'is:favorite' || lower === 'is:favorites') {
      result.onlyFavorites = true;
    } else if (lower === 'in:unsorted' || lower === 'is:unsorted') {
      result.onlyUnsorted = true;
    } else {
      result.textTerms.push(lower);
    }
  }

  return result;
}

export function matchesBookmarkSearch(
  bm: { title?: string; url?: string; description?: string; tags?: string[]; isFavorite?: boolean; collectionId?: string | null },
  rawQuery: string
): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const parsed = parseSearchQuery(trimmed);

  if (parsed.onlyFavorites && !bm.isFavorite) return false;
  if (parsed.onlyUnsorted && bm.collectionId !== null) return false;

  if (parsed.sites.length > 0) {
    let hostname = '';
    try {
      hostname = new URL(bm.url || '').hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      hostname = (bm.url || '').toLowerCase();
    }
    if (!parsed.sites.every((s) => hostname.includes(s))) return false;
  }

  if (parsed.tags.length > 0) {
    const bmTags = (bm.tags || []).map((t) => t.toLowerCase());
    if (!parsed.tags.every((qt) => bmTags.some((bt) => bt.includes(qt)))) return false;
  }

  if (parsed.textTerms.length > 0) {
    const title = (bm.title || '').toLowerCase();
    const url = (bm.url || '').toLowerCase();
    const desc = (bm.description || '').toLowerCase();
    const bmTags = (bm.tags || []).map((t) => t.toLowerCase());

    for (const term of parsed.textTerms) {
      const hit =
        title.includes(term) ||
        url.includes(term) ||
        desc.includes(term) ||
        bmTags.some((t) => t.includes(term));
      if (!hit) return false;
    }
  }

  return true;
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
