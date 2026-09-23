import { Bookmark, Collection, Tag } from '@/types';
import { generateId } from '@/lib/utils';

export interface ParsedBookmarks {
  bookmarks: Bookmark[];
  collections: Collection[];
  tags?: Tag[];
}

export function parseNetscapeBookmarks(htmlContent: string): ParsedBookmarks {
  if (typeof DOMParser === 'undefined') {
    // Universal regex fallback for non-browser environments
    const bookmarks: Bookmark[] = [];
    const linkRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([^<]*)<\/a>/gi;
    let match;
    while ((match = linkRegex.exec(htmlContent)) !== null) {
      const url = match[1];
      const title = match[2] || url;
      if (url.startsWith('http://') || url.startsWith('https://')) {
        bookmarks.push({
          id: generateId(),
          url,
          title: title.trim() || url,
          description: '',
          collectionId: null,
          tags: [],
          isFavorite: false,
          isTrash: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }
    }
    return { bookmarks, collections: [], tags: [] };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlContent, 'text/html');

  const bookmarks: Bookmark[] = [];
  const collections: Collection[] = [];
  const tagNames = new Set<string>();

  function traverse(container: Element, currentCollectionId: string | null) {
    const children = Array.from(container.children);
    for (let i = 0; i < children.length; i++) {
      const child = children[i];

      if (child.tagName === 'DT') {
        const h3 = child.querySelector(':scope > h3') || child.querySelector('h3');
        const link = child.querySelector(':scope > a') || child.querySelector('a');

        if (h3) {
          const folderName = h3.textContent?.trim() || 'Untitled Folder';
          const colId = generateId();
          collections.push({
            id: colId,
            name: folderName,
            parentId: currentCollectionId,
            icon: 'Folder',
            color: '#3b82f6',
            created_at: new Date().toISOString(),
          });

          // Check if subDl is inside this DT (standard Chrome unclosed DT format)
          let subDl = child.querySelector(':scope > dl') || child.querySelector('dl');

          // If not inside DT, check subsequent sibling element for DL or DD containing DL
          if (!subDl && i + 1 < children.length) {
            const nextEl = children[i + 1];
            if (nextEl.tagName === 'DL') {
              subDl = nextEl;
              i++; // consume sibling DL so it's not traversed at parent level
            } else if (nextEl.tagName === 'DD') {
              subDl = nextEl.querySelector('dl');
              i++; // consume sibling DD
            }
          }

          if (subDl) {
            traverse(subDl, colId);
          }
        } else if (link) {
          const url = link.getAttribute('href');
          if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
            const title = link.textContent?.trim() || url;
            const icon = link.getAttribute('icon') || link.getAttribute('icon_uri');
            const addDate = link.getAttribute('add_date');
            const tagsAttr = link.getAttribute('tags') || link.getAttribute('tag');

            let created_at = new Date().toISOString();
            if (addDate) {
              const timestamp = parseInt(addDate, 10);
              if (!isNaN(timestamp)) {
                created_at = new Date(timestamp > 1e11 ? timestamp : timestamp * 1000).toISOString();
              }
            }

            const tags = tagsAttr
              ? tagsAttr
                  .split(',')
                  .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
                  .filter(Boolean)
              : [];

            tags.forEach((t) => tagNames.add(t));

            bookmarks.push({
              id: generateId(),
              url,
              title,
              description: '',
              favicon: icon || undefined,
              collectionId: currentCollectionId,
              tags,
              isFavorite: false,
              isTrash: false,
              created_at,
              updated_at: created_at,
            });
          }
        }
      } else if (child.tagName === 'DL') {
        traverse(child, currentCollectionId);
      } else if (child.tagName === 'DD') {
        const nestedDl = child.querySelector('dl');
        if (nestedDl) {
          traverse(nestedDl, currentCollectionId);
        }
      }
    }
  }

  const rootDl = doc.querySelector('dl');
  if (rootDl) {
    traverse(rootDl, null);
  } else {
    // If no DL found, fallback to searching all <a> tags directly
    const links = doc.querySelectorAll('a[href]');
    links.forEach((link) => {
      const url = link.getAttribute('href');
      if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
        bookmarks.push({
          id: generateId(),
          url,
          title: link.textContent?.trim() || url,
          description: '',
          favicon: link.getAttribute('icon') || link.getAttribute('icon_uri') || undefined,
          collectionId: null,
          tags: [],
          isFavorite: false,
          isTrash: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }
    });
  }

  const tags: Tag[] = Array.from(tagNames).map((t) => ({
    id: generateId(),
    name: t,
    color: '#6366f1',
  }));

  return { bookmarks, collections, tags };
}

export function exportToNetscapeHTML(bookmarks: Bookmark[], collections: Collection[]): string {
  const collectionById = new Map(collections.map((c) => [c.id, c]));

  let html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>\n`;

  // Group bookmarks by collection
  const bookmarksByCol: Record<string, Bookmark[]> = { root: [] };
  collections.forEach((c) => {
    bookmarksByCol[c.id] = [];
  });

  bookmarks.forEach((bm) => {
    if (!bm.isTrash) {
      if (bm.collectionId && bookmarksByCol[bm.collectionId]) {
        bookmarksByCol[bm.collectionId].push(bm);
      } else {
        bookmarksByCol.root.push(bm);
      }
    }
  });

  // Root bookmarks
  for (const bm of bookmarksByCol.root) {
    const time = Math.floor(new Date(bm.created_at).getTime() / 1000);
    html += `    <DT><A HREF="${escapeHtml(bm.url)}" ADD_DATE="${time}">${escapeHtml(bm.title)}</A>\n`;
  }

  // Collections
  for (const col of collections) {
    const colBookmarks = bookmarksByCol[col.id] || [];
    html += `    <DT><H3>${escapeHtml(col.name)}</H3>\n    <DL><p>\n`;
    for (const bm of colBookmarks) {
      const time = Math.floor(new Date(bm.created_at).getTime() / 1000);
      html += `        <DT><A HREF="${escapeHtml(bm.url)}" ADD_DATE="${time}">${escapeHtml(bm.title)}</A>\n`;
    }
    html += `    </DL><p>\n`;
  }

  html += `</DL><p>\n`;
  return html;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
