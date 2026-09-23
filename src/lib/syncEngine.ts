import { Bookmark, Collection, Tag, BookmarkRule, GistData, BookmarkConflict, FieldDiff } from '@/types';

function areTagsEqual(a: string[] = [], b: string[] = []): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a.map((t) => t.toLowerCase()));
  return b.every((t) => setA.has(t.toLowerCase()));
}

export function unionTags(a: string[] = [], b: string[] = []): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const tag of [...a, ...b]) {
    const clean = tag.trim().toLowerCase().replace(/^#/, '');
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }

  return result;
}

export function createFieldDiff<T>(local: T, remote: T, resolved: T, comparator?: (a: T, b: T) => boolean): FieldDiff<T> {
  const isDifferent = comparator ? !comparator(local, remote) : local !== remote;
  return {
    local,
    remote,
    resolved,
    isDifferent,
  };
}

export function inspectBookmarkConflict(local: Bookmark, remote: Bookmark): BookmarkConflict {
  const titleDiff = createFieldDiff(local.title || '', remote.title || '', local.title || '');
  const descDiff = createFieldDiff(local.description || '', remote.description || '', local.description || '');
  const colDiff = createFieldDiff(local.collectionId, remote.collectionId, local.collectionId);
  const tagsDiff = createFieldDiff(local.tags || [], remote.tags || [], unionTags(local.tags, remote.tags), areTagsEqual);
  const favDiff = createFieldDiff(Boolean(local.isFavorite), Boolean(remote.isFavorite), Boolean(local.isFavorite || remote.isFavorite));
  const trashDiff = createFieldDiff(Boolean(local.isTrash), Boolean(remote.isTrash), Boolean(local.isTrash || remote.isTrash));

  const hasScalarConflict = titleDiff.isDifferent || descDiff.isDifferent || colDiff.isDifferent;
  const hasFieldConflicts = hasScalarConflict;

  return {
    id: local.id,
    url: local.url || remote.url,
    localBookmark: local,
    remoteBookmark: remote,
    diffs: {
      title: titleDiff,
      description: descDiff,
      collectionId: colDiff,
      tags: tagsDiff,
      isFavorite: favDiff,
      isTrash: trashDiff,
    },
    hasFieldConflicts,
    userChoice: 'local',
  };
}

export interface SyncEvaluationResult {
  autoMergedData: GistData;
  conflicts: BookmarkConflict[];
  autoMergedCount: number;
  cleanLocalAdds: number;
  cleanRemoteAdds: number;
  summary: string;
}

export function evaluateSync(params: {
  localData: GistData;
  remoteData: GistData;
  lastSyncedAt: string | null;
  localDeviceId: string;
}): SyncEvaluationResult {
  const { localData, remoteData, lastSyncedAt } = params;
  const syncTimeThreshold = lastSyncedAt ? new Date(lastSyncedAt).getTime() : 0;

  const localBmMap = new Map<string, Bookmark>();
  const localByUrl = new Map<string, Bookmark>();
  for (const b of localData.bookmarks || []) {
    localBmMap.set(b.id, b);
    if (b.url) localByUrl.set(b.url.toLowerCase(), b);
  }

  const remoteBmMap = new Map<string, Bookmark>();
  const remoteByUrl = new Map<string, Bookmark>();
  for (const b of remoteData.bookmarks || []) {
    remoteBmMap.set(b.id, b);
    if (b.url) remoteByUrl.set(b.url.toLowerCase(), b);
  }

  const mergedBookmarks: Bookmark[] = [];
  const conflicts: BookmarkConflict[] = [];
  const processedRemoteIds = new Set<string>();

  let autoMergedCount = 0;
  let cleanLocalAdds = 0;
  let cleanRemoteAdds = 0;

  // 1. Process all local bookmarks
  for (const localBm of localData.bookmarks || []) {
    // Find matching remote bookmark by ID or by exact URL
    const remoteMatch =
      remoteBmMap.get(localBm.id) ||
      (localBm.url ? remoteByUrl.get(localBm.url.toLowerCase()) : undefined);

    if (!remoteMatch) {
      // Exists only locally
      mergedBookmarks.push(localBm);
      cleanLocalAdds++;
      continue;
    }

    processedRemoteIds.add(remoteMatch.id);

    // Both sides have this bookmark
    const localUpdated = new Date(localBm.updated_at || localBm.created_at).getTime();
    const remoteUpdated = new Date(remoteMatch.updated_at || remoteMatch.created_at).getTime();

    // Check if both sides modified this bookmark since last sync
    const localModified = localUpdated > syncTimeThreshold;
    const remoteModified = remoteUpdated > syncTimeThreshold;

    if (!localModified && !remoteModified) {
      // Neither modified: keep remote
      mergedBookmarks.push(remoteMatch);
    } else if (localModified && !remoteModified) {
      // Modified only locally: accept local
      mergedBookmarks.push(localBm);
    } else if (!localModified && remoteModified) {
      // Modified only remotely: accept remote
      mergedBookmarks.push(remoteMatch);
    } else {
      // Modified on BOTH sides
      const conflictInspection = inspectBookmarkConflict(localBm, remoteMatch);

      if (!conflictInspection.hasFieldConflicts) {
        // Disjoint non-overlapping changes! (e.g. tag added on local + note added on remote)
        const autoMergedBookmark: Bookmark = {
          ...remoteMatch,
          id: localBm.id,
          title: localBm.title || remoteMatch.title,
          description: localBm.description || remoteMatch.description,
          collectionId: localBm.collectionId || remoteMatch.collectionId,
          tags: unionTags(localBm.tags, remoteMatch.tags),
          isFavorite: Boolean(localBm.isFavorite || remoteMatch.isFavorite),
          isTrash: Boolean(localBm.isTrash && remoteMatch.isTrash),
          updated_at: new Date().toISOString(),
          lastModified: new Date().toISOString(),
        };

        mergedBookmarks.push(autoMergedBookmark);
        autoMergedCount++;
      } else {
        // Overlapping conflict on scalar fields (e.g. different titles or collections)
        conflicts.push(conflictInspection);
        // Default temporary fallback until user resolves
        mergedBookmarks.push(localBm);
      }
    }
  }

  // 2. Process remote bookmarks that weren't in local
  for (const remoteBm of remoteData.bookmarks || []) {
    if (!processedRemoteIds.has(remoteBm.id)) {
      mergedBookmarks.push(remoteBm);
      cleanRemoteAdds++;
    }
  }

  // 3. Merge Collections (Union by ID and name)
  const collectionMap = new Map<string, Collection>();
  for (const c of remoteData.collections || []) {
    collectionMap.set(c.id, c);
  }
  for (const c of localData.collections || []) {
    if (!collectionMap.has(c.id)) {
      collectionMap.set(c.id, c);
    } else {
      const existing = collectionMap.get(c.id)!;
      collectionMap.set(c.id, {
        ...existing,
        name: c.name || existing.name,
        color: c.color || existing.color,
        icon: c.icon || existing.icon,
        parentId: c.parentId !== undefined ? c.parentId : existing.parentId,
      });
    }
  }

  // 4. Merge Tags (Union by lower-cased name)
  const tagMap = new Map<string, Tag>();
  for (const t of remoteData.tags || []) {
    tagMap.set(t.name.toLowerCase(), t);
  }
  for (const t of localData.tags || []) {
    const key = t.name.toLowerCase();
    if (!tagMap.has(key)) {
      tagMap.set(key, t);
    }
  }

  // 5. Merge Rules (Union by ID/name)
  const ruleMap = new Map<string, BookmarkRule>();
  for (const r of remoteData.rules || []) {
    ruleMap.set(r.id, r);
  }
  for (const r of localData.rules || []) {
    if (!ruleMap.has(r.id)) {
      ruleMap.set(r.id, r);
    }
  }

  const autoMergedData: GistData = {
    version: Math.max(localData.version || 1, remoteData.version || 1),
    app: 'Nooka',
    last_updated: new Date().toISOString(),
    bookmarks: mergedBookmarks,
    collections: Array.from(collectionMap.values()),
    tags: Array.from(tagMap.values()),
    rules: Array.from(ruleMap.values()),
    settings: {
      ...remoteData.settings,
      ...localData.settings,
    },
  };

  const summary =
    conflicts.length > 0
      ? `${conflicts.length} bookmark conflict(s) require manual resolution`
      : autoMergedCount > 0
      ? `Auto-merged ${autoMergedCount} bookmark(s) with non-overlapping edits`
      : `Clean sync: +${cleanLocalAdds} local, +${cleanRemoteAdds} remote`;

  return {
    autoMergedData,
    conflicts,
    autoMergedCount,
    cleanLocalAdds,
    cleanRemoteAdds,
    summary,
  };
}
