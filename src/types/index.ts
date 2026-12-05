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
  lastModified?: string;
  modifiedOn?: string;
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
  | 'cyberpunk'
  | 'emerald'
  | 'sunset'
  | 'synthwave'
  | 'catppuccin'
  | 'tokyonight'
  | 'rosepine'
  | 'coffee'
  | 'midnight';

export interface UserSettings {
  theme: 'light' | 'dark' | 'system';
  palette: ThemePalette;
  defaultView: 'grid' | 'list';
  autoSync: boolean;
  sortBy: 'created_desc' | 'created_asc' | 'title_asc' | 'title_desc';
  searchHotkey?: string;
}

export type RuleField = 'url' | 'title' | 'domain' | 'tags' | 'description';
export type RuleOperator = 'contains' | 'starts_with' | 'ends_with' | 'exact' | 'regex';

export interface RuleCondition {
  id: string;
  field: RuleField;
  operator: RuleOperator;
  value: string;
  caseSensitive?: boolean;
}

export type RuleActionType = 'add_tags' | 'set_collection';

export interface RuleAction {
  id: string;
  type: RuleActionType;
  tags?: string[];
  collectionId?: string | null;
}

export interface BookmarkRule {
  id: string;
  name: string;
  enabled: boolean;
  order: number;
  stopOnMatch: boolean;
  conditionLogic: 'AND' | 'OR';
  conditions: RuleCondition[];
  actions: RuleAction[];
  created_at: string;
  updated_at: string;
}

export interface GistData {
  version: number;
  app: string;
  last_updated: string;
  collections: Collection[];
  bookmarks: Bookmark[];
  tags: Tag[];
  rules?: BookmarkRule[];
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
  | { type: 'tag'; name: string }
  | { type: 'settings' };

// Sync Conflict & Logging Models
export type SyncLogStatus = 'clean_push' | 'clean_pull' | 'auto_merged' | 'manual_resolved' | 'error';

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  status: SyncLogStatus;
  summary: string;
  resolutionChoice?: 'keep_local' | 'keep_remote' | 'custom_merge' | 'none';
  conflictCount?: number;
  error?: string;
}

export interface FieldDiff<T> {
  local: T;
  remote: T;
  resolved: T;
  isDifferent: boolean;
}

export interface BookmarkConflict {
  id: string;
  url: string;
  localBookmark: Bookmark;
  remoteBookmark: Bookmark;
  diffs: {
    title: FieldDiff<string>;
    description: FieldDiff<string>;
    collectionId: FieldDiff<string | null>;
    tags: FieldDiff<string[]>;
    isFavorite: FieldDiff<boolean>;
    isTrash: FieldDiff<boolean>;
  };
  hasFieldConflicts: boolean;
  userChoice: 'local' | 'remote' | 'custom';
}

export interface SyncConflictPayload {
  remoteData: GistData;
  remoteEtag: string | null;
  remoteUpdatedAt: string;
  autoMergedData: GistData;
  conflicts: BookmarkConflict[];
}
