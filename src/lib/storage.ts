import { GistData, UserProfile, UserSettings } from '@/types';

const STORAGE_KEYS = {
  TOKEN: 'nooka_token',
  USER: 'nooka_user',
  GIST_ID: 'nooka_gist_id',
  GIST_URL: 'nooka_gist_url',
  DATA: 'nooka_data',
  LAST_UPDATED: 'nooka_last_updated',
  SETTINGS: 'nooka_settings',
  REMOTE_ETAG: 'nooka_remote_etag',
  SYNC_HISTORY: 'nooka_sync_history',
  HAS_UNSYNCED: 'nooka_has_unsynced',
};

// Cross-browser chrome/browser storage check
const hasChromeStorage = typeof chrome !== 'undefined' && Boolean(chrome.storage && chrome.storage.local);

export async function getStorageItem<T>(key: string): Promise<T | null> {
  if (hasChromeStorage) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result) => {
        resolve((result[key] as T) ?? null);
      });
    });
  }

  // Fallback to localStorage
  if (typeof window !== 'undefined' && window.localStorage) {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }

  return null;
}

export async function setStorageItem<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => resolve());
    });
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    if (typeof value === 'string') {
      localStorage.setItem(key, value);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  }
}

export async function removeStorageItem(key: string): Promise<void> {
  if (hasChromeStorage) {
    return new Promise((resolve) => {
      chrome.storage.local.remove([key], () => resolve());
    });
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.removeItem(key);
  }
}

// Authentication & Gist IDs
export async function getAuthToken(): Promise<string | null> {
  return await getStorageItem<string>(STORAGE_KEYS.TOKEN);
}

export async function setAuthToken(token: string): Promise<void> {
  await setStorageItem(STORAGE_KEYS.TOKEN, token);
}

export async function getUserProfile(): Promise<UserProfile | null> {
  return await getStorageItem<UserProfile>(STORAGE_KEYS.USER);
}

export async function setUserProfile(user: UserProfile | null): Promise<void> {
  if (user) {
    await setStorageItem(STORAGE_KEYS.USER, user);
  } else {
    await removeStorageItem(STORAGE_KEYS.USER);
  }
}

export async function getGistId(): Promise<string | null> {
  return await getStorageItem<string>(STORAGE_KEYS.GIST_ID);
}

export async function setGistId(id: string): Promise<void> {
  await setStorageItem(STORAGE_KEYS.GIST_ID, id);
}

// Bookmark Database Data
export async function loadCachedData(): Promise<GistData | null> {
  return await getStorageItem<GistData>(STORAGE_KEYS.DATA);
}

export async function saveToCache(data: GistData): Promise<void> {
  await setStorageItem(STORAGE_KEYS.DATA, data);
}

// Remote ETag tracking
export async function getRemoteEtag(): Promise<string | null> {
  return await getStorageItem<string>(STORAGE_KEYS.REMOTE_ETAG);
}

export async function setRemoteEtag(etag: string | null): Promise<void> {
  if (etag) {
    await setStorageItem(STORAGE_KEYS.REMOTE_ETAG, etag);
  } else {
    await removeStorageItem(STORAGE_KEYS.REMOTE_ETAG);
  }
}

// Sync History (up to 10 logs)
export async function getSyncHistory(): Promise<import('@/types').SyncLogEntry[]> {
  const history = await getStorageItem<import('@/types').SyncLogEntry[]>(STORAGE_KEYS.SYNC_HISTORY);
  return Array.isArray(history) ? history : [];
}

export async function appendSyncLog(log: import('@/types').SyncLogEntry): Promise<import('@/types').SyncLogEntry[]> {
  const current = await getSyncHistory();
  const updated = [log, ...current.filter((item) => item.id !== log.id)].slice(0, 10);
  await setStorageItem(STORAGE_KEYS.SYNC_HISTORY, updated);
  return updated;
}

export async function clearAllStorage(): Promise<void> {
  if (hasChromeStorage) {
    return new Promise((resolve) => {
      chrome.storage.local.clear(() => resolve());
    });
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    localStorage.clear();
  }
}
