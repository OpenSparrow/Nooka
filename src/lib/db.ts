import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Bookmark, Collection, Tag, UserSettings, GistData } from '@/types';

interface NookaDB extends DBSchema {
  bookmarks: {
    key: string;
    value: Bookmark;
    indexes: {
      'by-collection': string;
      'by-favorite': number;
      'by-trash': number;
    };
  };
  collections: {
    key: string;
    value: Collection;
  };
  tags: {
    key: string;
    value: Tag;
  };
  metadata: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'nooka_cache_v1';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<NookaDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<NookaDB>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available on server'));
  }

  if (!dbPromise) {
    dbPromise = openDB<NookaDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Bookmarks store
        if (!db.objectStoreNames.contains('bookmarks')) {
          const bmStore = db.createObjectStore('bookmarks', { keyPath: 'id' });
          bmStore.createIndex('by-collection', 'collectionId');
          bmStore.createIndex('by-favorite', 'isFavorite');
          bmStore.createIndex('by-trash', 'isTrash');
        }

        // Collections store
        if (!db.objectStoreNames.contains('collections')) {
          db.createObjectStore('collections', { keyPath: 'id' });
        }

        // Tags store
        if (!db.objectStoreNames.contains('tags')) {
          db.createObjectStore('tags', { keyPath: 'id' });
        }

        // Metadata store
        if (!db.objectStoreNames.contains('metadata')) {
          db.createObjectStore('metadata');
        }
      },
    });
  }

  return dbPromise;
}

export async function loadCachedData(): Promise<GistData | null> {
  try {
    const db = await getDB();
    const [bookmarks, collections, tags, lastUpdated, settings] = await Promise.all([
      db.getAll('bookmarks'),
      db.getAll('collections'),
      db.getAll('tags'),
      db.get('metadata', 'last_updated') as Promise<string | undefined>,
      db.get('metadata', 'settings') as Promise<Partial<UserSettings> | undefined>,
    ]);

    if (!bookmarks.length && !collections.length && !tags.length) {
      return null;
    }

    return {
      version: 1,
      app: 'Nooka',
      last_updated: lastUpdated || new Date().toISOString(),
      bookmarks,
      collections,
      tags,
      settings: settings || {},
    };
  } catch (err) {
    console.error('Failed to load from IndexedDB cache:', err);
    return null;
  }
}

export async function saveToCache(data: GistData): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction(['bookmarks', 'collections', 'tags', 'metadata'], 'readwrite');

    // Clear and re-populate
    await Promise.all([
      tx.objectStore('bookmarks').clear(),
      tx.objectStore('collections').clear(),
      tx.objectStore('tags').clear(),
    ]);

    for (const bm of data.bookmarks) {
      await tx.objectStore('bookmarks').put(bm);
    }
    for (const col of data.collections) {
      await tx.objectStore('collections').put(col);
    }
    for (const tag of data.tags) {
      await tx.objectStore('tags').put(tag);
    }

    await tx.objectStore('metadata').put(data.last_updated, 'last_updated');
    if (data.settings) {
      await tx.objectStore('metadata').put(data.settings, 'settings');
    }

    await tx.done;
  } catch (err) {
    console.error('Failed to save to IndexedDB cache:', err);
  }
}

export async function clearLocalCache(): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction(['bookmarks', 'collections', 'tags', 'metadata'], 'readwrite');
    await Promise.all([
      tx.objectStore('bookmarks').clear(),
      tx.objectStore('collections').clear(),
      tx.objectStore('tags').clear(),
      tx.objectStore('metadata').clear(),
    ]);
    await tx.done;
  } catch (err) {
    console.error('Failed to clear cache:', err);
  }
}
