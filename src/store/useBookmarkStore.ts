import { create } from 'zustand';
import {
  Bookmark,
  Collection,
  Tag,
  UserSettings,
  UserProfile,
  SyncStatus,
  ViewFilter,
  GistData,
  BookmarkRule,
  SyncLogEntry,
  SyncConflictPayload,
} from '@/types';
import {
  loadCachedData,
  saveToCache,
  getAuthToken,
  setAuthToken,
  getUserProfile,
  setUserProfile,
  getGistId,
  setGistId,
  clearAllStorage,
  getRemoteEtag,
  setRemoteEtag,
  getSyncHistory,
  appendSyncLog,
  getStorageItem,
} from '@/lib/storage';
import {
  fetchGitHubUser,
  findOrCreateBookmarksGist,
  fetchGistContent,
  updateGistContent,
  GitHubApiError,
} from '@/lib/github';
import { generateId } from '@/lib/utils';
import { applyRules, extractDomain } from '@/lib/rulesEngine';
import { getDeviceId } from '@/lib/deviceId';
import { evaluateSync } from '@/lib/syncEngine';

interface BookmarkStore {
  // Auth
  user: UserProfile | null;
  token: string | null;
  gistId: string | null;
  isAuthenticated: boolean;
  isInitialized: boolean;

  // Data
  bookmarks: Bookmark[];
  collections: Collection[];
  tags: Tag[];
  rules: BookmarkRule[];
  lastRulesUndoSnapshot: { bookmarks: Bookmark[]; tags: Tag[] } | null;
  settings: UserSettings;

  // Sync state
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  remoteEtag: string | null;
  deviceId: string | null;
  hasUnsyncedChanges: boolean;
  syncLogs: SyncLogEntry[];
  activeConflict: SyncConflictPayload | null;
  syncErrorMessage: string | null;

  // Conflict resolution & Sync actions
  resolveConflictKeepLocal: () => Promise<void>;
  resolveConflictKeepRemote: () => Promise<void>;
  resolveConflictWithMerge: (resolvedBookmarks: Bookmark[]) => Promise<void>;
  dismissConflict: () => void;
  forceSyncNow: () => Promise<void>;
  relinkGist: (newGistId: string) => Promise<{ success: boolean; error?: string }>;
  clearSyncError: () => void;

  // UI state
  activeFilter: ViewFilter;
  searchQuery: string;
  viewMode: 'grid' | 'list';
  isMobileSidebarOpen: boolean;
  isSearchOpen: boolean;

  // Modals
  activeModal: 'add_bookmark' | 'edit_bookmark' | 'add_collection' | 'edit_collection' | 'settings' | null;
  editingBookmark: Bookmark | null;
  editingCollection: Collection | null;

  // Lifecycle & Auth actions
  init: () => Promise<void>;
  loginWithToken: (token: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;

  // Navigation & Search
  setSearchQuery: (query: string) => void;
  setActiveFilter: (filter: ViewFilter) => void;
  setViewMode: (mode: 'grid' | 'list') => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  openModal: (modal: BookmarkStore['activeModal'], payload?: Bookmark | Collection) => void;
  closeModal: () => void;

  // Bookmarks CRUD
  addBookmark: (data: Omit<Bookmark, 'id' | 'created_at' | 'updated_at' | 'isFavorite' | 'isTrash'> & { isFavorite?: boolean }) => Promise<Bookmark>;
  updateBookmark: (id: string, updates: Partial<Bookmark>) => Promise<void>;
  deleteBookmark: (id: string, permanent?: boolean) => Promise<void>;
  restoreBookmark: (id: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;

  // Collections CRUD
  addCollection: (name: string, parentId?: string | null, icon?: string, color?: string) => Promise<Collection>;
  updateCollection: (id: string, updates: Partial<Collection>) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;

  // Tags CRUD
  addTag: (name: string, color?: string) => Promise<Tag>;
  deleteTag: (name: string) => Promise<void>;

  // Rules CRUD & Execution
  addRule: (rule: Omit<BookmarkRule, 'id' | 'order' | 'created_at' | 'updated_at'>) => Promise<BookmarkRule>;
  updateRule: (id: string, updates: Partial<BookmarkRule>) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  toggleRule: (id: string) => Promise<void>;
  reorderRules: (orderedIds: string[]) => Promise<void>;
  applyRulesBulk: (selectedBookmarkIds?: string[]) => Promise<{ updatedCount: number }>;
  undoLastRulesBulk: () => Promise<boolean>;

  // Bulk selection
  selectedBookmarkIds: string[];
  toggleSelectBookmark: (id: string) => void;
  selectAllBookmarks: (ids: string[]) => void;
  clearSelection: () => void;
  bulkMoveToCollection: (collectionId: string | null) => Promise<void>;
  moveBookmarksToCollection: (ids: string[], collectionId: string | null) => Promise<void>;
  bulkAddTags: (tags: string[]) => Promise<void>;
  bulkToggleFavorite: (favorite?: boolean) => Promise<void>;
  bulkDelete: (permanent?: boolean) => Promise<void>;
  bulkRestore: () => Promise<void>;

  // Settings
  updateSettings: (updates: Partial<UserSettings>) => Promise<void>;

  // Sync & Backup
  syncWithGist: (forcePush?: boolean) => Promise<void>;
  importData: (imported: Partial<GistData>, overwrite?: boolean) => Promise<void>;
  exportData: () => GistData;
  clearVault: (options: {
    bookmarkIds?: string[];
    collectionIds?: string[];
    tagNames?: string[];
  }) => Promise<{ deletedBookmarks: number; deletedCollections: number; deletedTags: number }>;
}

let syncDebounceTimer: NodeJS.Timeout | null = null;

export const useBookmarkStore = create<BookmarkStore>((set, get) => ({
  user: null,
  token: null,
  gistId: null,
  isAuthenticated: false,
  isInitialized: false,

  bookmarks: [],
  collections: [],
  tags: [],
  rules: [],
  lastRulesUndoSnapshot: null,
  selectedBookmarkIds: [],
  settings: {
    theme: 'system',
    palette: 'default',
    defaultView: 'grid',
    autoSync: true,
    sortBy: 'created_desc',
    searchHotkey: 'ctrl+k',
  },

  syncStatus: 'idle',
  lastSyncedAt: null,
  remoteEtag: null,
  deviceId: null,
  hasUnsyncedChanges: false,
  syncLogs: [],
  activeConflict: null,
  syncErrorMessage: null,

  activeFilter: { type: 'all' },
  searchQuery: '',
  viewMode: 'grid',
  isMobileSidebarOpen: false,
  isSearchOpen: false,

  activeModal: null,
  editingBookmark: null,
  editingCollection: null,

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setActiveFilter: (activeFilter) => set({ activeFilter, isMobileSidebarOpen: false }),
  setViewMode: (viewMode) => set({ viewMode }),
  setMobileSidebarOpen: (isMobileSidebarOpen) => set({ isMobileSidebarOpen }),
  setSearchOpen: (isSearchOpen) => set({ isSearchOpen }),

  openModal: (modal, payload) => {
    if (modal === 'settings') {
      set({ activeFilter: { type: 'settings' }, isMobileSidebarOpen: false, activeModal: null });
      return;
    }
    if (modal === 'edit_bookmark') {
      set({ activeModal: modal, editingBookmark: payload as Bookmark });
    } else if (modal === 'edit_collection') {
      set({ activeModal: modal, editingCollection: payload as Collection });
    } else {
      set({ activeModal: modal, editingBookmark: null, editingCollection: null });
    }
  },

  closeModal: () => set({ activeModal: null, editingBookmark: null, editingCollection: null }),

  init: async () => {
    // 1. Online / offline listeners
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        set({ syncStatus: 'idle' });
        if (get().hasUnsyncedChanges && get().isAuthenticated) {
          get().syncWithGist();
        }
      });
      window.addEventListener('offline', () => {
        set({ syncStatus: 'offline' });
      });
    }

    // 2. Load device ID, remote ETag, sync logs, and local cache
    const deviceId = await getDeviceId();
    const remoteEtag = await getRemoteEtag();
    const syncLogs = await getSyncHistory();
    const cached = await loadCachedData();
    const hasUnsynced = (await getStorageItem<boolean>('nooka_has_unsynced')) || false;

    if (cached) {
      set({
        deviceId,
        remoteEtag,
        syncLogs,
        hasUnsyncedChanges: hasUnsynced,
        bookmarks: cached.bookmarks || [],
        collections: cached.collections || [],
        tags: cached.tags || [],
        rules: cached.rules || [],
        lastSyncedAt: cached.last_updated,
        settings: { ...get().settings, ...cached.settings },
        viewMode: cached.settings?.defaultView || 'grid',
      });
    } else {
      set({ deviceId, remoteEtag, syncLogs, hasUnsyncedChanges: hasUnsynced });
    }

    // 3. Load auth credentials
    const token = await getAuthToken();
    const user = await getUserProfile();
    const gistId = await getGistId();

    if (token && user) {
      set({
        token,
        user,
        gistId: gistId || user.gist_id || null,
        isAuthenticated: true,
      });

      // Background remote sync
      get().syncWithGist().catch(console.error);
    }

    set({ isInitialized: true });
  },

  loginWithToken: async (rawToken: string) => {
    const token = rawToken.trim();
    if (!token) return { success: false, error: 'Token is required' };

    set({ syncStatus: 'syncing' });
    try {
      // 1. Validate token with GitHub
      const user = await fetchGitHubUser(token);

      // 2. Find or create private Gist "Nooka-Bookmarks"
      const { gistId, gistUrl, data } = await findOrCreateBookmarksGist(token);

      user.gist_id = gistId;
      user.gist_url = gistUrl;
      user.auth_type = 'pat';

      // 3. Store persistently in extension storage
      await setAuthToken(token);
      await setUserProfile(user);
      await setGistId(gistId);
      await saveToCache(data);

      set({
        token,
        user,
        gistId,
        isAuthenticated: true,
        bookmarks: data.bookmarks || [],
        collections: data.collections || [],
        tags: data.tags || [],
        rules: data.rules || [],
        lastSyncedAt: data.last_updated,
        syncStatus: 'synced',
        hasUnsyncedChanges: false,
      });

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      set({ syncStatus: 'error' });
      return { success: false, error: msg };
    }
  },

  logout: async () => {
    await clearAllStorage();
    set({
      user: null,
      token: null,
      gistId: null,
      isAuthenticated: false,
      bookmarks: [],
      collections: [],
      tags: [],
      lastSyncedAt: null,
      hasUnsyncedChanges: false,
      syncStatus: 'idle',
    });
  },

  addBookmark: async (data) => {
    // 1. Evaluate candidate through rules engine
    const candidate = {
      url: data.url,
      title: data.title || data.url,
      description: data.description || '',
      tags: data.tags || [],
      domain: extractDomain(data.url),
    };

    const rulesResult = applyRules(candidate, get().rules, data.collectionId || null, data.tags || []);
    const finalCollectionId = rulesResult.finalCollectionId;
    const finalTags = rulesResult.finalTags;

    const nowIso = new Date().toISOString();
    const devId = get().deviceId || 'device_local';

    const newBookmark: Bookmark = {
      id: generateId(),
      url: data.url,
      title: data.title || data.url,
      description: data.description || '',
      favicon: data.favicon,
      collectionId: finalCollectionId,
      tags: finalTags,
      isFavorite: data.isFavorite || false,
      isTrash: false,
      created_at: nowIso,
      updated_at: nowIso,
      lastModified: nowIso,
      modifiedOn: devId,
    };

    // Auto-create tags if any new ones entered or produced by rules
    const existingTagNames = new Set(get().tags.map((t) => t.name.toLowerCase()));
    const newTags = [...get().tags];
    for (const tag of newBookmark.tags) {
      if (tag.trim() && !existingTagNames.has(tag.toLowerCase())) {
        newTags.push({ id: generateId(), name: tag.trim() });
        existingTagNames.add(tag.toLowerCase());
      }
    }

    const updatedBookmarks = [newBookmark, ...get().bookmarks];
    set({
      bookmarks: updatedBookmarks,
      tags: newTags,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
    return newBookmark;
  },

  updateBookmark: async (id, updates) => {
    const nowIso = new Date().toISOString();
    const devId = get().deviceId || 'device_local';

    const updatedBookmarks = get().bookmarks.map((bm) => {
      if (bm.id === id) {
        return {
          ...bm,
          ...updates,
          updated_at: nowIso,
          lastModified: nowIso,
          modifiedOn: devId,
        };
      }
      return bm;
    });

    set({
      bookmarks: updatedBookmarks,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
  },

  deleteBookmark: async (id, permanent = false) => {
    const nowIso = new Date().toISOString();
    const devId = get().deviceId || 'device_local';
    let updatedBookmarks: Bookmark[];

    if (permanent) {
      updatedBookmarks = get().bookmarks.filter((bm) => bm.id !== id);
    } else {
      updatedBookmarks = get().bookmarks.map((bm) => {
        if (bm.id === id) {
          return {
            ...bm,
            isTrash: true,
            updated_at: nowIso,
            lastModified: nowIso,
            modifiedOn: devId,
          };
        }
        return bm;
      });
    }

    set({
      bookmarks: updatedBookmarks,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
  },

  restoreBookmark: async (id) => {
    const nowIso = new Date().toISOString();
    const devId = get().deviceId || 'device_local';

    const updatedBookmarks = get().bookmarks.map((bm) => {
      if (bm.id === id) {
        return {
          ...bm,
          isTrash: false,
          updated_at: nowIso,
          lastModified: nowIso,
          modifiedOn: devId,
        };
      }
      return bm;
    });

    set({
      bookmarks: updatedBookmarks,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
  },

  emptyTrash: async () => {
    const updatedBookmarks = get().bookmarks.filter((bm) => !bm.isTrash);
    set({
      bookmarks: updatedBookmarks,
      hasUnsyncedChanges: true,
    });
    await queuePersistAndSync();
  },

  toggleFavorite: async (id) => {
    const target = get().bookmarks.find((bm) => bm.id === id);
    if (target) {
      await get().updateBookmark(id, { isFavorite: !target.isFavorite });
    }
  },

  addCollection: async (name, parentId = null, icon = 'Folder', color = '#3b82f6') => {
    const newCollection: Collection = {
      id: generateId(),
      name: name.trim(),
      parentId: parentId || null,
      icon,
      color,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    set({
      collections: [...get().collections, newCollection],
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
    return newCollection;
  },

  updateCollection: async (id, updates) => {
    const updatedCollections = get().collections.map((col) => {
      if (col.id === id) {
        return { ...col, ...updates, updated_at: new Date().toISOString() };
      }
      return col;
    });

    set({
      collections: updatedCollections,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
  },

  deleteCollection: async (id) => {
    const toDeleteIds = new Set<string>([id]);
    let added = true;
    while (added) {
      added = false;
      for (const col of get().collections) {
        if (col.parentId && toDeleteIds.has(col.parentId) && !toDeleteIds.has(col.id)) {
          toDeleteIds.add(col.id);
          added = true;
        }
      }
    }

    const updatedBookmarks = get().bookmarks.map((bm) => {
      if (bm.collectionId && toDeleteIds.has(bm.collectionId)) {
        return { ...bm, collectionId: null, updated_at: new Date().toISOString() };
      }
      return bm;
    });

    const updatedCollections = get().collections.filter((col) => !toDeleteIds.has(col.id));

    const currentFilter = get().activeFilter;
    if (currentFilter.type === 'collection' && toDeleteIds.has(currentFilter.id)) {
      set({ activeFilter: { type: 'all' } });
    }

    set({
      collections: updatedCollections,
      bookmarks: updatedBookmarks,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
  },

  addTag: async (name, color = '#6366f1') => {
    const cleanName = name.trim().toLowerCase();
    const existing = get().tags.find((t) => t.name.toLowerCase() === cleanName);
    if (existing) return existing;

    const newTag: Tag = {
      id: generateId(),
      name: cleanName,
      color,
    };

    set({
      tags: [...get().tags, newTag],
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
    return newTag;
  },

  deleteTag: async (name) => {
    const cleanName = name.trim().toLowerCase();
    const updatedTags = get().tags.filter((t) => t.name.toLowerCase() !== cleanName);
    const updatedBookmarks = get().bookmarks.map((bm) => {
      if (bm.tags.some((t) => t.toLowerCase() === cleanName)) {
        return {
          ...bm,
          tags: bm.tags.filter((t) => t.toLowerCase() !== cleanName),
          updated_at: new Date().toISOString(),
        };
      }
      return bm;
    });

    const currentFilter = get().activeFilter;
    if (currentFilter.type === 'tag' && currentFilter.name.toLowerCase() === cleanName) {
      set({ activeFilter: { type: 'all' } });
    }

    set({
      tags: updatedTags,
      bookmarks: updatedBookmarks,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
  },

  // Rules CRUD & Execution
  addRule: async (ruleData) => {
    const existingRules = get().rules;
    const newRule: BookmarkRule = {
      ...ruleData,
      id: generateId(),
      order: existingRules.length,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const updatedRules = [...existingRules, newRule];
    set({ rules: updatedRules, hasUnsyncedChanges: true });
    await queuePersistAndSync();
    return newRule;
  },

  updateRule: async (id, updates) => {
    const updatedRules = get().rules.map((r) =>
      r.id === id ? { ...r, ...updates, updated_at: new Date().toISOString() } : r
    );
    set({ rules: updatedRules, hasUnsyncedChanges: true });
    await queuePersistAndSync();
  },

  deleteRule: async (id) => {
    const filtered = get().rules.filter((r) => r.id !== id);
    const reordered = filtered.map((r, idx) => ({ ...r, order: idx }));
    set({ rules: reordered, hasUnsyncedChanges: true });
    await queuePersistAndSync();
  },

  toggleRule: async (id) => {
    const updated = get().rules.map((r) =>
      r.id === id ? { ...r, enabled: !r.enabled, updated_at: new Date().toISOString() } : r
    );
    set({ rules: updated, hasUnsyncedChanges: true });
    await queuePersistAndSync();
  },

  reorderRules: async (orderedIds) => {
    const idToRule = new Map(get().rules.map((r) => [r.id, r]));
    const reordered: BookmarkRule[] = [];
    orderedIds.forEach((id, idx) => {
      const rule = idToRule.get(id);
      if (rule) {
        reordered.push({ ...rule, order: idx, updated_at: new Date().toISOString() });
        idToRule.delete(id);
      }
    });
    Array.from(idToRule.values()).forEach((rule) => {
      reordered.push({ ...rule, order: reordered.length, updated_at: new Date().toISOString() });
    });

    set({ rules: reordered, hasUnsyncedChanges: true });
    await queuePersistAndSync();
  },

  applyRulesBulk: async (selectedBookmarkIds) => {
    const { bookmarks, rules, tags } = get();
    // Save snapshot for undo
    const undoSnapshot = {
      bookmarks: JSON.parse(JSON.stringify(bookmarks)),
      tags: JSON.parse(JSON.stringify(tags)),
    };

    const targetIds = selectedBookmarkIds ? new Set(selectedBookmarkIds) : null;
    let updatedCount = 0;
    const globalTagNames = new Set(tags.map((t) => t.name.toLowerCase()));
    const newGlobalTags = [...tags];

    const updatedBookmarks = bookmarks.map((bm) => {
      if (bm.isTrash) return bm;
      if (targetIds && !targetIds.has(bm.id)) return bm;

      const candidate = {
        url: bm.url,
        title: bm.title,
        description: bm.description,
        tags: bm.tags,
        domain: extractDomain(bm.url),
      };

      const result = applyRules(candidate, rules, bm.collectionId, bm.tags);
      if (!result.hasChanges) return bm;

      updatedCount++;

      // Collect any newly added tags to global tags list
      for (const t of result.addedTags) {
        if (!globalTagNames.has(t.toLowerCase())) {
          newGlobalTags.push({ id: generateId(), name: t });
          globalTagNames.add(t.toLowerCase());
        }
      }

      return {
        ...bm,
        collectionId: result.finalCollectionId,
        tags: result.finalTags,
        updated_at: new Date().toISOString(),
      };
    });

    set({
      bookmarks: updatedBookmarks,
      tags: newGlobalTags,
      lastRulesUndoSnapshot: undoSnapshot,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
    return { updatedCount };
  },

  undoLastRulesBulk: async () => {
    const snapshot = get().lastRulesUndoSnapshot;
    if (!snapshot) return false;

    set({
      bookmarks: snapshot.bookmarks,
      tags: snapshot.tags,
      lastRulesUndoSnapshot: null,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();
    return true;
  },

  // Bulk actions
  toggleSelectBookmark: (id) =>
    set((state) => ({
      selectedBookmarkIds: state.selectedBookmarkIds.includes(id)
        ? state.selectedBookmarkIds.filter((x) => x !== id)
        : [...state.selectedBookmarkIds, id],
    })),

  selectAllBookmarks: (ids) => set({ selectedBookmarkIds: ids }),

  clearSelection: () => set({ selectedBookmarkIds: [] }),

  bulkMoveToCollection: async (collectionId) => {
    const { selectedBookmarkIds } = get();
    if (selectedBookmarkIds.length === 0) return;
    await get().moveBookmarksToCollection(selectedBookmarkIds, collectionId);
    set({ selectedBookmarkIds: [] });
  },

  moveBookmarksToCollection: async (ids, collectionId) => {
    if (ids.length === 0) return;
    const targetSet = new Set(ids);
    const nowIso = new Date().toISOString();
    const updated = get().bookmarks.map((bm) =>
      targetSet.has(bm.id)
        ? { ...bm, collectionId, isTrash: false, updated_at: nowIso }
        : bm
    );
    set({ bookmarks: updated, hasUnsyncedChanges: true });
    await queuePersistAndSync();
  },

  bulkAddTags: async (newTags) => {
    const { selectedBookmarkIds, bookmarks, tags } = get();
    if (selectedBookmarkIds.length === 0 || newTags.length === 0) return;
    const selectedSet = new Set(selectedBookmarkIds);
    const cleanTags = newTags.map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean);
    if (cleanTags.length === 0) return;

    const updatedBookmarks = bookmarks.map((bm) => {
      if (!selectedSet.has(bm.id)) return bm;
      const existingTags = new Set(bm.tags.map((t) => t.toLowerCase()));
      const merged = [...bm.tags];
      for (const t of cleanTags) {
        if (!existingTags.has(t)) {
          merged.push(t);
          existingTags.add(t);
        }
      }
      return { ...bm, tags: merged, updated_at: new Date().toISOString() };
    });

    const globalTagNames = new Set(tags.map((t) => t.name.toLowerCase()));
    const updatedTags = [...tags];
    for (const t of cleanTags) {
      if (!globalTagNames.has(t)) {
        updatedTags.push({ id: generateId(), name: t });
        globalTagNames.add(t);
      }
    }

    set({ bookmarks: updatedBookmarks, tags: updatedTags, hasUnsyncedChanges: true });
    await queuePersistAndSync();
  },

  bulkToggleFavorite: async (forceVal) => {
    const { selectedBookmarkIds, bookmarks } = get();
    if (selectedBookmarkIds.length === 0) return;
    const selectedSet = new Set(selectedBookmarkIds);

    const allFav = selectedBookmarkIds.every((id) => {
      const bm = bookmarks.find((b) => b.id === id);
      return bm?.isFavorite;
    });
    const targetVal = forceVal !== undefined ? forceVal : !allFav;

    const updated = bookmarks.map((bm) =>
      selectedSet.has(bm.id)
        ? { ...bm, isFavorite: targetVal, updated_at: new Date().toISOString() }
        : bm
    );
    set({ bookmarks: updated, hasUnsyncedChanges: true });
    await queuePersistAndSync();
  },

  bulkDelete: async (permanent = false) => {
    const { selectedBookmarkIds, bookmarks } = get();
    if (selectedBookmarkIds.length === 0) return;
    const selectedSet = new Set(selectedBookmarkIds);

    let updated: Bookmark[];
    if (permanent) {
      updated = bookmarks.filter((bm) => !selectedSet.has(bm.id));
    } else {
      updated = bookmarks.map((bm) =>
        selectedSet.has(bm.id)
          ? { ...bm, isTrash: true, updated_at: new Date().toISOString() }
          : bm
      );
    }
    set({ bookmarks: updated, hasUnsyncedChanges: true, selectedBookmarkIds: [] });
    await queuePersistAndSync();
  },

  bulkRestore: async () => {
    const { selectedBookmarkIds, bookmarks } = get();
    if (selectedBookmarkIds.length === 0) return;
    const selectedSet = new Set(selectedBookmarkIds);
    const nowIso = new Date().toISOString();
    const updated = bookmarks.map((bm) =>
      selectedSet.has(bm.id)
        ? { ...bm, isTrash: false, updated_at: nowIso }
        : bm
    );
    set({ bookmarks: updated, hasUnsyncedChanges: true, selectedBookmarkIds: [] });
    await queuePersistAndSync();
  },

  updateSettings: async (updates) => {
    set((state) => ({
      settings: { ...state.settings, ...updates },
      hasUnsyncedChanges: true,
    }));
    await queuePersistAndSync();
  },

  exportData: () => {
    return {
      version: 1,
      app: 'Nooka',
      last_updated: new Date().toISOString(),
      collections: get().collections,
      bookmarks: get().bookmarks,
      tags: get().tags,
      rules: get().rules,
      settings: get().settings,
    };
  },

  importData: async (imported, overwrite = false) => {
    if (overwrite) {
      set({
        bookmarks: imported.bookmarks || [],
        collections: imported.collections || [],
        tags: imported.tags || [],
        rules: imported.rules || [],
        hasUnsyncedChanges: true,
      });
    } else {
      // 1. Process collections FIRST and establish ID mapping: oldId -> targetId
      const oldIdToTargetId = new Map<string, string>();
      const existingCollections = get().collections;
      const existingColByName = new Map<string, Collection>(
        existingCollections.map((c) => [c.name.toLowerCase().trim(), c])
      );
      const existingColById = new Set<string>(existingCollections.map((c) => c.id));
      const mergedCollections = [...existingCollections];

      for (const col of imported.collections || []) {
        const normalizedName = col.name.toLowerCase().trim();
        const existingCol = existingColByName.get(normalizedName);
        if (existingCol) {
          oldIdToTargetId.set(col.id, existingCol.id);
        } else {
          // If col.id already exists in store, generate a new id to avoid collisions
          const targetId = existingColById.has(col.id) ? generateId() : col.id;
          oldIdToTargetId.set(col.id, targetId);
          existingColById.add(targetId);

          const newCol: Collection = {
            ...col,
            id: targetId,
            parentId: col.parentId, // will remap below
            created_at: col.created_at || new Date().toISOString(),
          };
          mergedCollections.push(newCol);
          existingColByName.set(normalizedName, newCol);
        }
      }

      // Remap parentId for newly merged collections
      for (const col of mergedCollections) {
        if (col.parentId && oldIdToTargetId.has(col.parentId)) {
          col.parentId = oldIdToTargetId.get(col.parentId)!;
        }
      }

      // 2. Process bookmarks and remap their collectionId
      const existingBmUrls = new Set(get().bookmarks.map((bm) => bm.url.toLowerCase()));
      const mergedBookmarks = [...get().bookmarks];

      for (const bm of imported.bookmarks || []) {
        if (!existingBmUrls.has(bm.url.toLowerCase())) {
          let remappedCollectionId: string | null = null;
          if (bm.collectionId) {
            if (oldIdToTargetId.has(bm.collectionId)) {
              remappedCollectionId = oldIdToTargetId.get(bm.collectionId)!;
            } else if (existingColById.has(bm.collectionId)) {
              remappedCollectionId = bm.collectionId;
            }
          }

          mergedBookmarks.push({
            ...bm,
            id: generateId(),
            collectionId: remappedCollectionId,
            created_at: bm.created_at || new Date().toISOString(),
            updated_at: bm.updated_at || new Date().toISOString(),
          });
          existingBmUrls.add(bm.url.toLowerCase());
        }
      }

      // 3. Process tags (from imported.tags AND from all imported bookmarks)
      const existingTagNames = new Set(get().tags.map((t) => t.name.toLowerCase().trim()));
      const mergedTags = [...get().tags];

      const allImportedTagNames = new Set<string>();
      for (const tag of imported.tags || []) {
        if (tag.name) allImportedTagNames.add(tag.name.toLowerCase().trim());
      }
      for (const bm of imported.bookmarks || []) {
        for (const t of bm.tags || []) {
          const clean = t.toLowerCase().trim().replace(/^#/, '');
          if (clean) allImportedTagNames.add(clean);
        }
      }

      for (const tagName of allImportedTagNames) {
        if (!existingTagNames.has(tagName)) {
          mergedTags.push({
            id: generateId(),
            name: tagName,
            color: '#6366f1',
          });
          existingTagNames.add(tagName);
        }
      }

      // 4. Process rules (merge by name)
      const existingRuleNames = new Set(get().rules.map((r) => r.name.toLowerCase().trim()));
      const mergedRules = [...get().rules];
      for (const rule of imported.rules || []) {
        const norm = rule.name.toLowerCase().trim();
        if (!existingRuleNames.has(norm)) {
          // Remap collectionId in actions if needed
          const remappedActions = (rule.actions || []).map((act) => {
            if (act.type === 'set_collection' && act.collectionId && oldIdToTargetId.has(act.collectionId)) {
              return { ...act, collectionId: oldIdToTargetId.get(act.collectionId)! };
            }
            return act;
          });

          mergedRules.push({
            ...rule,
            id: generateId(),
            order: mergedRules.length,
            actions: remappedActions,
          });
          existingRuleNames.add(norm);
        }
      }

      set({
        bookmarks: mergedBookmarks,
        collections: mergedCollections,
        tags: mergedTags,
        rules: mergedRules,
        hasUnsyncedChanges: true,
      });
    }

    await queuePersistAndSync();
  },

  clearVault: async (options) => {
    const { bookmarkIds = [], collectionIds = [], tagNames = [] } = options;
    const { bookmarks, collections, tags, activeFilter, selectedBookmarkIds } = get();

    // 1. Recursive collection IDs to delete
    const toDeleteColIds = new Set<string>(collectionIds);
    let added = true;
    while (added) {
      added = false;
      for (const col of collections) {
        if (col.parentId && toDeleteColIds.has(col.parentId) && !toDeleteColIds.has(col.id)) {
          toDeleteColIds.add(col.id);
          added = true;
        }
      }
    }

    // 2. Bookmarks to delete
    const toDeleteBmIds = new Set<string>(bookmarkIds);

    // 3. Tags to delete
    const toDeleteTagNames = new Set<string>(tagNames.map((t) => t.toLowerCase().trim()));

    // Filter bookmarks:
    // Remove deleted bookmarks. For remaining bookmarks, unassign deleted collections and strip deleted tags.
    const updatedBookmarks = bookmarks
      .filter((bm) => !toDeleteBmIds.has(bm.id))
      .map((bm) => {
        let changed = false;
        let newColId = bm.collectionId;
        if (bm.collectionId && toDeleteColIds.has(bm.collectionId)) {
          newColId = null;
          changed = true;
        }

        let newTags = bm.tags;
        if (bm.tags.some((t) => toDeleteTagNames.has(t.toLowerCase().trim()))) {
          newTags = bm.tags.filter((t) => !toDeleteTagNames.has(t.toLowerCase().trim()));
          changed = true;
        }

        return changed
          ? { ...bm, collectionId: newColId, tags: newTags, updated_at: new Date().toISOString() }
          : bm;
      });

    // Filter collections
    const updatedCollections = collections.filter((c) => !toDeleteColIds.has(c.id));

    // Filter tags
    const updatedTags = tags.filter((t) => !toDeleteTagNames.has(t.name.toLowerCase().trim()));

    // Clean up rules references if any collection or tag deleted
    const updatedRules = get().rules.map((rule) => ({
      ...rule,
      actions: rule.actions.map((act) => {
        if (act.type === 'set_collection' && act.collectionId && toDeleteColIds.has(act.collectionId)) {
          return { ...act, collectionId: null };
        }
        if (act.type === 'add_tags' && act.tags) {
          return { ...act, tags: act.tags.filter((t) => !toDeleteTagNames.has(t.toLowerCase().trim())) };
        }
        return act;
      }),
    }));

    // Reset activeFilter if pointing to a deleted item
    let updatedActiveFilter = activeFilter;
    if (activeFilter.type === 'collection' && toDeleteColIds.has(activeFilter.id)) {
      updatedActiveFilter = { type: 'all' };
    } else if (activeFilter.type === 'tag' && toDeleteTagNames.has(activeFilter.name.toLowerCase().trim())) {
      updatedActiveFilter = { type: 'all' };
    }

    // Clean up selectedBookmarkIds
    const updatedSelectedBmIds = selectedBookmarkIds.filter((id) => !toDeleteBmIds.has(id));

    set({
      bookmarks: updatedBookmarks,
      collections: updatedCollections,
      tags: updatedTags,
      rules: updatedRules,
      activeFilter: updatedActiveFilter,
      selectedBookmarkIds: updatedSelectedBmIds,
      hasUnsyncedChanges: true,
    });

    await queuePersistAndSync();

    return {
      deletedBookmarks: toDeleteBmIds.size,
      deletedCollections: toDeleteColIds.size,
      deletedTags: toDeleteTagNames.size,
    };
  },

  syncWithGist: async (forcePush = false) => {
    const { token, gistId, deviceId } = get();
    if (!token) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      set({ syncStatus: 'offline' });
      return;
    }

    set({ syncStatus: 'syncing', syncErrorMessage: null });

    try {
      let targetGistId = gistId;
      if (!targetGistId) {
        const found = await findOrCreateBookmarksGist(token);
        targetGistId = found.gistId;
        set({ gistId: targetGistId, remoteEtag: found.etag });
        await setGistId(targetGistId);
        if (found.etag) await setRemoteEtag(found.etag);
      }

      const fetched = await fetchGistContent(token, targetGistId);
      const remoteData = fetched.data;
      const remoteEtag = fetched.etag;
      const remoteUpdatedAt = fetched.updated_at;

      const localLastUpdated = get().lastSyncedAt ? new Date(get().lastSyncedAt!).getTime() : 0;
      const remoteLastUpdatedTime = new Date(remoteUpdatedAt || remoteData.last_updated).getTime();
      const lastEtag = get().remoteEtag;

      const remoteHasChanged = Boolean(
        remoteEtag && lastEtag ? remoteEtag !== lastEtag : remoteLastUpdatedTime > localLastUpdated
      );
      const localHasChanged = get().hasUnsyncedChanges;

      if (forcePush) {
        // Explicit force push: overwrite remote
        const payload = get().exportData();
        const putResult = await updateGistContent(token, targetGistId, payload);
        const updatedTime = putResult.updated_at;
        const newEtag = putResult.etag;

        await saveToCache({ ...payload, last_updated: updatedTime });
        await setRemoteEtag(newEtag);

        const logEntry: SyncLogEntry = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          status: 'clean_push',
          summary: `Force pushed local vault (${payload.bookmarks.length} bookmarks, ${payload.collections.length} collections)`,
          resolutionChoice: 'keep_local',
        };
        const updatedLogs = await appendSyncLog(logEntry);

        set({
          syncStatus: 'synced',
          lastSyncedAt: updatedTime,
          remoteEtag: newEtag,
          hasUnsyncedChanges: false,
          syncLogs: updatedLogs,
          activeConflict: null,
          syncErrorMessage: null,
        });
        return;
      }

      // Case 1: Remote has NOT changed
      if (!remoteHasChanged) {
        if (localHasChanged) {
          // Push local changes to remote
          const payload = get().exportData();
          const putResult = await updateGistContent(token, targetGistId, payload);
          const updatedTime = putResult.updated_at;
          const newEtag = putResult.etag;

          await saveToCache({ ...payload, last_updated: updatedTime });
          await setRemoteEtag(newEtag);

          const logEntry: SyncLogEntry = {
            id: generateId(),
            timestamp: new Date().toISOString(),
            status: 'clean_push',
            summary: `Clean push: synced ${payload.bookmarks.length} bookmark(s) to Gist`,
          };
          const updatedLogs = await appendSyncLog(logEntry);

          set({
            syncStatus: 'synced',
            lastSyncedAt: updatedTime,
            remoteEtag: newEtag,
            hasUnsyncedChanges: false,
            syncLogs: updatedLogs,
            activeConflict: null,
            syncErrorMessage: null,
          });
        } else {
          // Both sides in sync
          set({ syncStatus: 'synced', syncErrorMessage: null });
        }
        return;
      }

      // Case 2: Remote HAS changed, but local has NOT changed
      if (!localHasChanged) {
        // Pull remote changes into local store
        await saveToCache(remoteData);
        await setRemoteEtag(remoteEtag);

        const logEntry: SyncLogEntry = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          status: 'clean_pull',
          summary: `Clean pull: updated local vault with ${remoteData.bookmarks?.length || 0} remote bookmark(s)`,
        };
        const updatedLogs = await appendSyncLog(logEntry);

        set({
          bookmarks: remoteData.bookmarks || [],
          collections: remoteData.collections || [],
          tags: remoteData.tags || [],
          rules: remoteData.rules || [],
          lastSyncedAt: remoteUpdatedAt || remoteData.last_updated,
          remoteEtag,
          settings: { ...get().settings, ...remoteData.settings },
          syncStatus: 'synced',
          hasUnsyncedChanges: false,
          syncLogs: updatedLogs,
          activeConflict: null,
          syncErrorMessage: null,
        });
        return;
      }

      // Case 3: BOTH remote and local have changed -> RUN MERGE EVALUATION
      const evaluation = evaluateSync({
        localData: get().exportData(),
        remoteData,
        lastSyncedAt: get().lastSyncedAt,
        localDeviceId: deviceId || 'device_local',
      });

      if (evaluation.conflicts.length === 0) {
        // Auto-merge non-overlapping changes!
        const mergedData = evaluation.autoMergedData;
        const putResult = await updateGistContent(token, targetGistId, mergedData);
        const updatedTime = putResult.updated_at;
        const newEtag = putResult.etag;

        await saveToCache({ ...mergedData, last_updated: updatedTime });
        await setRemoteEtag(newEtag);

        const logEntry: SyncLogEntry = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          status: 'auto_merged',
          summary: evaluation.summary,
        };
        const updatedLogs = await appendSyncLog(logEntry);

        set({
          bookmarks: mergedData.bookmarks,
          collections: mergedData.collections,
          tags: mergedData.tags,
          rules: mergedData.rules || [],
          lastSyncedAt: updatedTime,
          remoteEtag: newEtag,
          settings: mergedData.settings
            ? { ...get().settings, ...mergedData.settings }
            : get().settings,
          syncStatus: 'synced',
          hasUnsyncedChanges: false,
          syncLogs: updatedLogs,
          activeConflict: null,
          syncErrorMessage: null,
        });
      } else {
        // TRUE CONFLICT DETECTED: prompt user!
        set({
          syncStatus: 'conflict',
          activeConflict: {
            remoteData,
            remoteEtag,
            remoteUpdatedAt,
            autoMergedData: evaluation.autoMergedData,
            conflicts: evaluation.conflicts,
          },
          syncErrorMessage: `${evaluation.conflicts.length} bookmark conflict(s) detected between local and remote.`,
        });
      }
    } catch (err) {
      console.error('Extension Gist sync error:', err);
      let errorMsg = 'Failed to sync with GitHub Gist.';
      if (err instanceof GitHubApiError) {
        errorMsg = err.message;
      } else if (err instanceof Error) {
        errorMsg = err.message;
      }

      const logEntry: SyncLogEntry = {
        id: generateId(),
        timestamp: new Date().toISOString(),
        status: 'error',
        summary: 'Sync failed',
        error: errorMsg,
      };
      const updatedLogs = await appendSyncLog(logEntry).catch(() => get().syncLogs);

      set({
        syncStatus: 'error',
        syncErrorMessage: errorMsg,
        syncLogs: updatedLogs,
      });
    }
  },

  resolveConflictKeepLocal: async () => {
    const { activeConflict } = get();
    if (!activeConflict) return;
    await get().syncWithGist(true);
    set({ activeConflict: null });
  },

  resolveConflictKeepRemote: async () => {
    const { activeConflict } = get();
    if (!activeConflict) return;
    const remoteData = activeConflict.remoteData;
    const remoteEtag = activeConflict.remoteEtag;

    await saveToCache(remoteData);
    await setRemoteEtag(remoteEtag);

    const logEntry: SyncLogEntry = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      status: 'manual_resolved',
      summary: 'Manually kept remote version, discarded local changes',
      resolutionChoice: 'keep_remote',
    };
    const updatedLogs = await appendSyncLog(logEntry);

    set({
      bookmarks: remoteData.bookmarks || [],
      collections: remoteData.collections || [],
      tags: remoteData.tags || [],
      rules: remoteData.rules || [],
      lastSyncedAt: activeConflict.remoteUpdatedAt || remoteData.last_updated,
      remoteEtag,
      syncStatus: 'synced',
      hasUnsyncedChanges: false,
      activeConflict: null,
      syncLogs: updatedLogs,
      syncErrorMessage: null,
    });
  },

  resolveConflictWithMerge: async (resolvedBookmarks: Bookmark[]) => {
    const { activeConflict, token, gistId } = get();
    if (!activeConflict || !token || !gistId) return;

    const resolvedMap = new Map(resolvedBookmarks.map((b) => [b.id, b]));
    const finalBookmarks = activeConflict.autoMergedData.bookmarks.map((bm) => {
      return resolvedMap.get(bm.id) || bm;
    });

    const finalPayload: GistData = {
      ...activeConflict.autoMergedData,
      bookmarks: finalBookmarks,
      last_updated: new Date().toISOString(),
    };

    set({ syncStatus: 'syncing' });

    try {
      const putResult = await updateGistContent(token, gistId, finalPayload);
      await saveToCache({ ...finalPayload, last_updated: putResult.updated_at });
      await setRemoteEtag(putResult.etag);

      const logEntry: SyncLogEntry = {
        id: generateId(),
        timestamp: new Date().toISOString(),
        status: 'manual_resolved',
        summary: `Manually resolved ${resolvedBookmarks.length} conflicted bookmark(s)`,
        resolutionChoice: 'custom_merge',
        conflictCount: resolvedBookmarks.length,
      };
      const updatedLogs = await appendSyncLog(logEntry);

      set({
        bookmarks: finalPayload.bookmarks,
        collections: finalPayload.collections,
        tags: finalPayload.tags,
        rules: finalPayload.rules || [],
        lastSyncedAt: putResult.updated_at,
        remoteEtag: putResult.etag,
        syncStatus: 'synced',
        hasUnsyncedChanges: false,
        activeConflict: null,
        syncLogs: updatedLogs,
        syncErrorMessage: null,
      });
    } catch (err) {
      console.error('Failed to commit resolved merge:', err);
      set({
        syncStatus: 'error',
        syncErrorMessage: err instanceof Error ? err.message : 'Failed to save merge',
      });
    }
  },

  dismissConflict: () => {
    set({ activeConflict: null });
  },

  forceSyncNow: async () => {
    await get().syncWithGist(true);
  },

  relinkGist: async (newGistId: string) => {
    const cleanId = newGistId.trim();
    if (!cleanId) return { success: false, error: 'Gist ID is required' };
    const { token } = get();
    if (!token) return { success: false, error: 'Please connect GitHub token first' };

    set({ syncStatus: 'syncing', syncErrorMessage: null });
    try {
      const fetched = await fetchGistContent(token, cleanId);
      await setGistId(cleanId);
      await setRemoteEtag(fetched.etag);

      set({
        gistId: cleanId,
        remoteEtag: fetched.etag,
        syncStatus: 'idle',
        syncErrorMessage: null,
      });

      await get().syncWithGist();
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid Gist ID or unable to access Gist';
      set({ syncStatus: 'error', syncErrorMessage: msg });
      return { success: false, error: msg };
    }
  },

  clearSyncError: () => {
    set({
      syncErrorMessage: null,
      syncStatus: get().syncStatus === 'error' ? 'idle' : get().syncStatus,
    });
  },
}));

// Debounced persist & sync
async function queuePersistAndSync() {
  const store = useBookmarkStore.getState();
  const currentData = store.exportData();

  await saveToCache(currentData);

  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
  }

  if (store.settings.autoSync && store.isAuthenticated && navigator.onLine) {
    syncDebounceTimer = setTimeout(() => {
      useBookmarkStore.getState().syncWithGist();
    }, 1500);
  }
}
