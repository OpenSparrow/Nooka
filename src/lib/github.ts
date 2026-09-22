import { GistData, UserProfile } from '@/types';

const GIST_NAME = 'Nooka-Bookmarks';
const GIST_FILENAME = 'nooka-bookmarks.json';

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
      created_at: new Date().toISOString()
    },
    {
      id: 'col_default_design',
      name: 'Design Inspiration',
      parentId: null,
      icon: 'Palette',
      color: '#ec4899',
      created_at: new Date().toISOString()
    },
    {
      id: 'col_default_tools',
      name: 'Useful Tools',
      parentId: null,
      icon: 'Wrench',
      color: '#10b981',
      created_at: new Date().toISOString()
    }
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
      updated_at: new Date().toISOString()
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
      updated_at: new Date().toISOString()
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
      updated_at: new Date().toISOString()
    }
  ],
  tags: [
    { id: 'tag_1', name: 'productivity', color: '#6366f1' },
    { id: 'tag_2', name: 'tools', color: '#10b981' },
    { id: 'tag_3', name: 'bookmarks', color: '#0ea5e9' },
    { id: 'tag_4', name: 'design', color: '#ec4899' },
    { id: 'tag_5', name: 'code', color: '#8b5cf6' }
  ],
  settings: {
    theme: 'system',
    defaultView: 'grid',
    autoSync: true,
    sortBy: 'created_desc'
  }
};

export async function fetchGitHubUser(accessToken: string): Promise<UserProfile> {
  const res = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Nooka-Bookmark-Manager',
    },
  });

  if (!res.ok) {
    throw new Error(`GitHub user fetch failed: ${res.status} ${res.statusText}`);
  }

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

export async function findOrCreateBookmarksGist(accessToken: string): Promise<{ gistId: string; gistUrl: string; data: GistData }> {
  // 1. List user gists to check if Nooka-Bookmarks exists
  const listRes = await fetch('https://api.github.com/gists?per_page=100', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Nooka-Bookmark-Manager',
    },
    cache: 'no-store'
  });

  if (!listRes.ok) {
    throw new Error(`Failed to list gists: ${listRes.status} ${listRes.statusText}`);
  }

  const gists: GitHubGistSummary[] = await listRes.json();
  const existingGist = gists.find(g => 
    g.description?.toLowerCase().includes('nooka-bookmarks') || 
    Boolean(g.files && g.files[GIST_FILENAME])
  );

  if (existingGist) {
    // Load existing gist content
    const data = await fetchGistContent(accessToken, existingGist.id);
    return {
      gistId: existingGist.id,
      gistUrl: existingGist.html_url,
      data,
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
          content: JSON.stringify(INITIAL_GIST_DATA, null, 2)
        }
      }
    })
  });

  if (!createRes.ok) {
    const errorText = await createRes.text();
    throw new Error(`Failed to create private gist: ${createRes.status} ${errorText}`);
  }

  const createdGist = await createRes.json();
  return {
    gistId: createdGist.id,
    gistUrl: createdGist.html_url,
    data: INITIAL_GIST_DATA,
  };
}

export async function fetchGistContent(accessToken: string, gistId: string): Promise<GistData> {
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'Nooka-Bookmark-Manager',
    },
    cache: 'no-store'
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch gist ${gistId}: ${res.status} ${res.statusText}`);
  }

  const gist = await res.json();
  const file = gist.files?.[GIST_FILENAME] || Object.values(gist.files || {})[0] as { content?: string; raw_url?: string };
  
  if (!file) {
    return INITIAL_GIST_DATA;
  }

  if (file.content) {
    try {
      return JSON.parse(file.content);
    } catch {
      return INITIAL_GIST_DATA;
    }
  }

  if (file.raw_url) {
    const rawRes = await fetch(file.raw_url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store'
    });
    if (rawRes.ok) {
      return await rawRes.json();
    }
  }

  return INITIAL_GIST_DATA;
}

export async function updateGistContent(accessToken: string, gistId: string, data: GistData): Promise<{ updated_at: string }> {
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
          content: JSON.stringify(payload, null, 2)
        }
      }
    })
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to update gist ${gistId}: ${res.status} ${errorText}`);
  }

  const result = await res.json();
  return { updated_at: payload.last_updated };
}
