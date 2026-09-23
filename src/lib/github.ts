import { GistData, UserProfile } from '@/types';

const GIST_NAME = 'Nooka-Bookmarks';
const GIST_FILENAME = 'nooka-bookmarks.json';

export class GitHubApiError extends Error {
  status: number;
  code: 'TOKEN_EXPIRED' | 'GIST_NOT_FOUND' | 'RATE_LIMITED' | 'NETWORK_ERROR' | 'UNKNOWN';
  rateLimitRemaining?: number;
  rateLimitReset?: number;

  constructor(
    message: string,
    status: number,
    code: 'TOKEN_EXPIRED' | 'GIST_NOT_FOUND' | 'RATE_LIMITED' | 'NETWORK_ERROR' | 'UNKNOWN',
    remaining?: number,
    reset?: number
  ) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.code = code;
    this.rateLimitRemaining = remaining;
    this.rateLimitReset = reset;
  }
}

function parseRateLimitHeaders(headers: Headers) {
  const remainingHeader = headers.get('x-ratelimit-remaining');
  const resetHeader = headers.get('x-ratelimit-reset');
  const remaining = remainingHeader !== null ? parseInt(remainingHeader, 10) : 60;
  const reset = resetHeader !== null ? parseInt(resetHeader, 10) : Math.floor(Date.now() / 1000) + 3600;
  return { remaining, reset };
}

function checkResponseErrors(res: Response, context: string) {
  const { remaining, reset } = parseRateLimitHeaders(res.headers);

  if (res.status === 401) {
    throw new GitHubApiError(
      'GitHub Personal Access Token is invalid, expired, or revoked. Please reconnect in Settings.',
      401,
      'TOKEN_EXPIRED',
      remaining,
      reset
    );
  }

  if (res.status === 404) {
    throw new GitHubApiError(
      'The Nooka Gist was not found on GitHub. It may have been deleted remotely.',
      404,
      'GIST_NOT_FOUND',
      remaining,
      reset
    );
  }

  if (res.status === 403 || res.status === 429) {
    if (remaining === 0) {
      const resetDate = new Date(reset * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      throw new GitHubApiError(
        `GitHub API rate limit exceeded. Your quota will reset at ${resetDate}.`,
        res.status,
        'RATE_LIMITED',
        remaining,
        reset
      );
    }
  }

  if (!res.ok) {
    throw new GitHubApiError(
      `${context} failed: ${res.status} ${res.statusText}`,
      res.status,
      'UNKNOWN',
      remaining,
      reset
    );
  }
}

const INITIAL_GIST_DATA: GistData = {
  version: 1,
  app: 'Nooka',
  last_updated: new Date().toISOString(),
  collections: [
    {
      id: 'col_default_tech',
      name: 'Tech & Dev',
      parentId: null,
      icon: 'Code',
      color: '#3b82f6',
      created_at: new Date().toISOString(),
    },
    {
      id: 'col_default_design',
      name: 'Design Inspiration',
      parentId: null,
      icon: 'Palette',
      color: '#ec4899',
      created_at: new Date().toISOString(),
    },
    {
      id: 'col_default_tools',
      name: 'Useful Tools',
      parentId: null,
      icon: 'Wrench',
      color: '#10b981',
      created_at: new Date().toISOString(),
    },
  ],
  bookmarks: [
    {
      id: 'bm_default_1',
      url: 'https://raindrop.io',
      title: 'Raindrop.io — All-in-one bookmark manager',
      description: 'Intuitive. Powerful. Runs everywhere.',
      favicon: 'https://raindrop.io/favicon.ico',
      collectionId: 'col_default_tools',
      tags: ['bookmarks', 'productivity', 'tools'],
      isFavorite: true,
      isTrash: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: 'bm_default_2',
      url: 'https://github.com',
      title: 'GitHub: Let’s build from here',
      description: 'GitHub is where over 100 million developers shape the future of software.',
      favicon: 'https://github.githubassets.com/favicons/favicon.svg',
      collectionId: 'col_default_tech',
      tags: ['git', 'code', 'collaboration'],
      isFavorite: true,
      isTrash: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: 'bm_default_3',
      url: 'https://tailwindcss.com',
      title: 'Tailwind CSS - Rapidly build modern websites',
      description: 'A utility-first CSS framework packed with classes like flex, pt-4, text-center and rotate-90.',
      favicon: 'https://tailwindcss.com/favicons/favicon-32x32.png',
      collectionId: 'col_default_design',
      tags: ['css', 'frontend', 'design'],
      isFavorite: false,
      isTrash: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ],
  tags: [
    { id: 'tag_1', name: 'productivity', color: '#6366f1' },
    { id: 'tag_2', name: 'tools', color: '#10b981' },
    { id: 'tag_3', name: 'bookmarks', color: '#0ea5e9' },
    { id: 'tag_4', name: 'design', color: '#ec4899' },
    { id: 'tag_5', name: 'code', color: '#8b5cf6' },
  ],
  settings: {
    theme: 'system',
    defaultView: 'grid',
    autoSync: true,
    sortBy: 'created_desc',
  },
};

export async function fetchGitHubUser(accessToken: string): Promise<UserProfile> {
  const res = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Nooka-Bookmark-Manager',
    },
  });

  checkResponseErrors(res, 'GitHub user fetch');

  const data = await res.json();
  return {
    id: data.id,
    login: data.login,
    name: data.name,
    avatar_url: data.avatar_url,
    html_url: data.html_url,
  };
}

interface GitHubGistSummary {
  id: string;
  description: string;
  html_url: string;
  files: Record<string, { filename: string; raw_url: string }>;
  updated_at: string;
}

export interface FetchGistResult {
  data: GistData;
  etag: string | null;
  updated_at: string;
  rateLimit: {
    remaining: number;
    reset: number;
  };
}

export interface UpdateGistResult {
  updated_at: string;
  etag: string | null;
}

export async function findOrCreateBookmarksGist(
  accessToken: string
): Promise<{ gistId: string; gistUrl: string; data: GistData; etag: string | null }> {
  // 1. List user gists to check if Nooka-Bookmarks exists
  const listRes = await fetch('https://api.github.com/gists?per_page=100', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Nooka-Bookmark-Manager',
    },
    cache: 'no-store',
  });

  checkResponseErrors(listRes, 'Listing user gists');

  const gists: GitHubGistSummary[] = await listRes.json();
  const existingGist = gists.find(
    (g) =>
      g.description?.toLowerCase().includes('nooka-bookmarks') ||
      Boolean(g.files && g.files[GIST_FILENAME])
  );

  if (existingGist) {
    // Load existing gist content with ETag
    const fetched = await fetchGistContent(accessToken, existingGist.id);
    return {
      gistId: existingGist.id,
      gistUrl: existingGist.html_url,
      data: fetched.data,
      etag: fetched.etag,
    };
  }

  // 2. Create new private gist
  const createRes = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'Nooka-Bookmark-Manager',
    },
    body: JSON.stringify({
      description: GIST_NAME,
      public: false, // strictly private
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(INITIAL_GIST_DATA, null, 2),
        },
      },
    }),
  });

  checkResponseErrors(createRes, 'Creating private gist');

  const createdGist = await createRes.json();
  const etag = createRes.headers.get('etag');

  return {
    gistId: createdGist.id,
    gistUrl: createdGist.html_url,
    data: INITIAL_GIST_DATA,
    etag: etag ? etag.replace(/^W\//, '') : null,
  };
}

export async function fetchGistContent(accessToken: string, gistId: string): Promise<FetchGistResult> {
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Nooka-Bookmark-Manager',
    },
    cache: 'no-store',
  });

  checkResponseErrors(res, `Fetching gist ${gistId}`);

  const rawEtag = res.headers.get('etag');
  const etag = rawEtag ? rawEtag.replace(/^W\//, '') : null;
  const rateLimit = parseRateLimitHeaders(res.headers);

  const gist = await res.json();
  const remoteUpdatedAt = gist.updated_at || new Date().toISOString();
  const file =
    gist.files?.[GIST_FILENAME] ||
    (Object.values(gist.files || {})[0] as { content?: string; raw_url?: string });

  if (!file) {
    return {
      data: INITIAL_GIST_DATA,
      etag,
      updated_at: remoteUpdatedAt,
      rateLimit,
    };
  }

  if (file.content) {
    try {
      const parsed = JSON.parse(file.content);
      return {
        data: parsed,
        etag,
        updated_at: remoteUpdatedAt,
        rateLimit,
      };
    } catch {
      return {
        data: INITIAL_GIST_DATA,
        etag,
        updated_at: remoteUpdatedAt,
        rateLimit,
      };
    }
  }

  if (file.raw_url) {
    const rawRes = await fetch(file.raw_url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (rawRes.ok) {
      const parsed = await rawRes.json();
      return {
        data: parsed,
        etag,
        updated_at: remoteUpdatedAt,
        rateLimit,
      };
    }
  }

  return {
    data: INITIAL_GIST_DATA,
    etag,
    updated_at: remoteUpdatedAt,
    rateLimit,
  };
}

export async function updateGistContent(
  accessToken: string,
  gistId: string,
  data: GistData
): Promise<UpdateGistResult> {
  // Update timestamp
  const payload: GistData = {
    ...data,
    last_updated: new Date().toISOString(),
  };

  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'Nooka-Bookmark-Manager',
    },
    body: JSON.stringify({
      description: GIST_NAME,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(payload, null, 2),
        },
      },
    }),
  });

  checkResponseErrors(res, `Updating gist ${gistId}`);

  const rawEtag = res.headers.get('etag');
  const etag = rawEtag ? rawEtag.replace(/^W\//, '') : null;

  return {
    updated_at: payload.last_updated,
    etag,
  };
}
