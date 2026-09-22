export interface Bookmark {
  id: string;
  url: string;
  title: string;
  description: string;
  favicon?: string;
  collectionId: string | null; // null for Unsorted
  tags: string[];
  isFavorite: boolean;
  isTrash: boolean;
  created_at: string;
  updated_at: string;
}

export interface Collection {
  id: string;
  name: string;
  parentId: string | null; // for nested collections
  icon?: string;
  color?: string;
  created_at: string;
  updated_at?: string;
}

export interface Tag {
  id: string;
  name: string;
  color?: string;
}

export type ThemePalette = 
  | 'default'
  | 'monokai'
  | 'obsidian'
  | 'nightowl'
  | 'dracula'
  | 'nord'
  | 'solarized'
  | 'cyberpunk';

export interface UserSettings {
  theme: 'light' | 'dark' | 'system';
  palette: ThemePalette;
  defaultView: 'grid' | 'list';
  autoSync: boolean;
  sortBy: 'created_desc' | 'created_asc' | 'title_asc' | 'title_desc';
}

export interface GistData {
  version: number;
  app: string;
  last_updated: string;
  collections: Collection[];
  bookmarks: Bookmark[];
  tags: Tag[];
  settings: Partial<UserSettings>;
}

export interface UserProfile {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  gist_id?: string;
  gist_url?: string;
  auth_type?: 'oauth' | 'pat';
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'conflict' | 'error' | 'offline';

export type ViewFilter = 
  | { type: 'all' }
  | { type: 'favorites' }
  | { type: 'unsorted' }
  | { type: 'trash' }
  | { type: 'collection'; id: string }
  | { type: 'tag'; name: string };
