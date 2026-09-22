import { Bookmark, Collection } from '@/types';
import { generateId, getFaviconFallback } from '@/lib/utils';
import { parseNetscapeBookmarks } from './htmlBookmarks';

export interface RaindropImportResult {
  bookmarks: Bookmark[];
  collections: Collection[];
  stats: {
    totalBookmarks: number;
    totalCollections: number;
    totalTags: number;
  };
}

/**
 * Robust CSV parser that handles quotes, escaped commas, newlines within cells
 */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        // Escaped quote: "" -> "
        currentCell += '"';
        i++;
      } else {
        // Toggle quote mode
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Parses Raindrop.io CSV export
 * Expected columns in Raindrop export:
 * id, title, note, excerpt, url, folder/category, tags, created
 */
export function parseRaindropCSV(csvContent: string): RaindropImportResult {
  const rows = parseCSV(csvContent);
  if (rows.length < 2) {
    throw new Error('CSV file contains no data rows.');
  }

  // Normalize headers
  const headers = rows[0].map((h) => h.toLowerCase().trim().replace(/['"]/g, ''));
  
  const titleIdx = headers.findIndex((h) => h === 'title');
  const urlIdx = headers.findIndex((h) => h === 'url' || h === 'link');
  const folderIdx = headers.findIndex((h) => h === 'folder' || h === 'category' || h === 'collection');
  const tagsIdx = headers.findIndex((h) => h === 'tags' || h === 'tag');
  const excerptIdx = headers.findIndex((h) => h === 'excerpt' || h === 'description' || h === 'summary');
  const noteIdx = headers.findIndex((h) => h === 'note' || h === 'notes');
  const createdIdx = headers.findIndex((h) => h === 'created' || h === 'created_at' || h === 'date');
  const favoriteIdx = headers.findIndex((h) => h === 'favorite' || h === 'important');

  if (urlIdx === -1) {
    throw new Error('Missing "url" column in CSV. Please verify this is a valid Raindrop.io export file.');
  }

  const collections: Collection[] = [];
  const collectionPathMap = new Map<string, string>(); // 'Tech/Frontend' -> id
  const bookmarks: Bookmark[] = [];
  const tagSet = new Set<string>();

  // Helper to find or create nested collection from folder path
  function getOrCreateCollection(folderPath: string): string | null {
    if (!folderPath || folderPath.trim() === '' || folderPath.toLowerCase() === 'unsorted') {
      return null;
    }

    const parts = folderPath.split('/').map((p) => p.trim()).filter(Boolean);
    let parentId: string | null = null;
    let accumulatedPath = '';

    for (const part of parts) {
      accumulatedPath = accumulatedPath ? `${accumulatedPath}/${part}` : part;
      const key = accumulatedPath.toLowerCase();

      let colId = collectionPathMap.get(key);
      if (!colId) {
        colId = generateId();
        collectionPathMap.set(key, colId);
        collections.push({
          id: colId,
          name: part,
          parentId,
          icon: 'Folder',
          color: '#0284c7',
          created_at: new Date().toISOString(),
        });
      }
      parentId = colId;
    }

    return parentId;
  }

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const url = row[urlIdx]?.trim();
    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
      continue;
    }

    const title = (titleIdx !== -1 ? row[titleIdx] : '') || url;
    const folder = folderIdx !== -1 ? row[folderIdx] : '';
    const rawTags = tagsIdx !== -1 ? row[tagsIdx] : '';
    const excerpt = excerptIdx !== -1 ? row[excerptIdx] : '';
    const note = noteIdx !== -1 ? row[noteIdx] : '';
    const createdStr = createdIdx !== -1 ? row[createdIdx] : '';
    const isFav = favoriteIdx !== -1 ? ['true', '1', 'yes'].includes(row[favoriteIdx]?.toLowerCase()) : false;

    // Combine excerpt and note
    let description = excerpt || '';
    if (note) {
      description = description ? `${description}\n\nNote: ${note}` : note;
    }

    // Parse tags (Raindrop formats tags as comma-separated or space-separated with #)
    const tags: string[] = [];
    if (rawTags) {
      const splitTags = rawTags.includes(',') ? rawTags.split(',') : rawTags.split(/\s+/);
      for (const t of splitTags) {
        const clean = t.trim().replace(/^#/, '').toLowerCase();
        if (clean) {
          tags.push(clean);
          tagSet.add(clean);
        }
      }
    }

    // Created date
    let created_at = new Date().toISOString();
    if (createdStr) {
      const d = new Date(createdStr);
      if (!isNaN(d.getTime())) {
        created_at = d.toISOString();
      }
    }

    const collectionId = getOrCreateCollection(folder);

    bookmarks.push({
      id: generateId(),
      url,
      title: title.trim() || url,
      description: description.trim(),
      favicon: getFaviconFallback(url),
      collectionId,
      tags,
      isFavorite: isFav,
      isTrash: false,
      created_at,
      updated_at: created_at,
    });
  }

  return {
    bookmarks,
    collections,
    stats: {
      totalBookmarks: bookmarks.length,
      totalCollections: collections.length,
      totalTags: tagSet.size,
    },
  };
}

/**
 * Universal Raindrop file importer that automatically determines if file is CSV or HTML
 */
export function importRaindropExport(fileContent: string, fileName: string): RaindropImportResult {
  const isHtml = fileName.toLowerCase().endsWith('.html') || fileName.toLowerCase().endsWith('.htm') || fileContent.includes('<!DOCTYPE') || fileContent.includes('<DL>');

  if (isHtml) {
    const { bookmarks, collections } = parseNetscapeBookmarks(fileContent);
    const tagSet = new Set<string>();
    bookmarks.forEach((b) => b.tags.forEach((t) => tagSet.add(t.toLowerCase())));

    return {
      bookmarks,
      collections,
      stats: {
        totalBookmarks: bookmarks.length,
        totalCollections: collections.length,
        totalTags: tagSet.size,
      },
    };
  }

  // Default to CSV
  return parseRaindropCSV(fileContent);
}
