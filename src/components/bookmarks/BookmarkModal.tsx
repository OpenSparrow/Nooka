import React, { useState, useEffect } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { X, Sparkles, Loader2, Star, Tag, Folder, Globe } from 'lucide-react';
import { getFaviconFallback, normalizeUrl } from '@/lib/utils';

export function BookmarkModal() {
  const {
    activeModal,
    editingBookmark,
    closeModal,
    openModal,
    addBookmark,
    updateBookmark,
    bookmarks,
    collections,
    tags: availableTags,
    activeFilter,
  } = useBookmarkStore();

  const isEditing = activeModal === 'edit_bookmark';
  const isOpen = activeModal === 'add_bookmark' || isEditing;

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [favicon, setFavicon] = useState('');
  const [collectionId, setCollectionId] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [isFetchingMetadata, setIsFetchingMetadata] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isEditing && editingBookmark) {
      setUrl(editingBookmark.url);
      setTitle(editingBookmark.title);
      setDescription(editingBookmark.description || '');
      setFavicon(editingBookmark.favicon || '');
      setCollectionId(editingBookmark.collectionId || '');
      setTags(editingBookmark.tags || []);
      setIsFavorite(editingBookmark.isFavorite || false);
    } else if (isOpen) {
      setUrl('');
      setTitle('');
      setDescription('');
      setFavicon('');
      setCollectionId(activeFilter.type === 'collection' ? activeFilter.id : '');
      setTags(activeFilter.type === 'tag' ? [activeFilter.name] : []);
      setIsFavorite(activeFilter.type === 'favorites');
      setError('');
    }
  }, [isOpen, isEditing, editingBookmark, activeFilter]);

  if (!isOpen) return null;

  const fetchMetadata = async (targetUrl: string) => {
    if (!targetUrl || targetUrl.length < 5) return;
    let validUrl = targetUrl.trim();
    if (!validUrl.startsWith('http://') && !validUrl.startsWith('https://')) {
      validUrl = 'https://' + validUrl;
    }

    setIsFetchingMetadata(true);
    try {
      const parsed = new URL(validUrl);
      setFavicon(getFaviconFallback(validUrl));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const res = await fetch(validUrl, { signal: controller.signal });
        if (res.ok) {
          const html = await res.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const fetchedTitle =
            doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
            doc.querySelector('title')?.textContent ||
            '';
          const fetchedDesc =
            doc.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
            doc.querySelector('meta[name="description"]')?.getAttribute('content') ||
            '';

          if (fetchedTitle.trim() && (!title || title === url)) {
            setTitle(fetchedTitle.trim());
          } else if (!title || title === url) {
            setTitle(parsed.hostname);
          }
          if (fetchedDesc.trim() && !description) {
            setDescription(fetchedDesc.trim());
          }
          return;
        }
      } catch {
        // CORS or network timeout: fallback to hostname
      } finally {
        clearTimeout(timer);
      }

      if (!title || title === url) {
        setTitle(parsed.hostname);
      }
    } catch {
      // Ignore
    } finally {
      setIsFetchingMetadata(false);
    }
  };

  const handleUrlBlur = () => {
    if (url && !title) {
      fetchMetadata(url);
    }
  };

  const handleAddTag = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();

    const clean = tagInput.trim().replace(/^#/, '').toLowerCase();
    if (clean && !tags.includes(clean)) {
      setTags([...tags, clean]);
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError('Please provide a valid URL.');
      return;
    }

    let finalUrl = url.trim();
    if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      finalUrl = 'https://' + finalUrl;
    }

    const finalFavicon = favicon || getFaviconFallback(finalUrl);

    if (isEditing && editingBookmark) {
      await updateBookmark(editingBookmark.id, {
        url: finalUrl,
        title: title.trim() || finalUrl,
        description: description.trim(),
        favicon: finalFavicon,
        collectionId: collectionId || null,
        tags,
        isFavorite,
      });
    } else {
      const normalizedTarget = normalizeUrl(finalUrl);
      const duplicate = bookmarks.find(
        (b) => !b.isTrash && normalizeUrl(b.url) === normalizedTarget
      );
      if (duplicate) {
        setError(`This URL is already saved as "${duplicate.title}".`);
        return;
      }

      await addBookmark({
        url: finalUrl,
        title: title.trim() || finalUrl,
        description: description.trim(),
        favicon: finalFavicon,
        collectionId: collectionId || null,
        tags,
        isFavorite,
      });
    }

    closeModal();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
      <div className="glass-modal rounded-3xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/50 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-sky-500/25">
              <Globe size={18} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              {isEditing ? 'Edit Bookmark' : 'Add New Bookmark'}
            </h3>
          </div>
          <button
            onClick={closeModal}
            className="p-1.5 rounded-xl glass-pill text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            <X size={17} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs font-medium">
              {error}
            </div>
          )}

          {/* URL Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              URL <span className="text-red-500">*</span>
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onBlur={handleUrlBlur}
                placeholder="https://example.com"
                className="w-full glass-input text-sm px-3.5 py-2.5 pr-24 rounded-xl text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => fetchMetadata(url)}
                disabled={isFetchingMetadata || !url}
                className="absolute right-2 px-2.5 py-1 text-xs font-semibold text-sky-600 dark:text-sky-400 glass-pill rounded-lg flex items-center gap-1 disabled:opacity-40"
              >
                {isFetchingMetadata ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>Auto-Fill</span>
              </button>
            </div>
          </div>

          {/* Title & Favorite */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Title
              </label>
              <button
                type="button"
                onClick={() => setIsFavorite(!isFavorite)}
                className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-xl transition-all ${
                  isFavorite
                    ? 'bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 font-semibold'
                    : 'glass-pill text-slate-400 hover:text-slate-600'
                }`}
              >
                <Star size={13} className={isFavorite ? 'fill-amber-500 text-amber-500' : ''} />
                <span>{isFavorite ? 'Favorited' : 'Favorite'}</span>
              </button>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Page title"
              className="w-full glass-input text-sm px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Description / Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief notes or summary..."
              className="w-full glass-input text-sm px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-slate-100 resize-none"
            />
          </div>

          {/* Collection Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Folder size={13} className="text-sky-500" />
              <span>Collection</span>
            </label>
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="w-full glass-input text-sm px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-slate-100"
            >
              <option value="" className="dark:bg-slate-900">Unsorted</option>
              {collections.map((col) => (
                <option key={col.id} value={col.id} className="dark:bg-slate-900">
                  {col.parentId ? '— ' : ''}{col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Tag size={13} className="text-indigo-500" />
              <span>Tags</span>
            </label>
            <div className="glass-input p-2.5 rounded-xl flex flex-wrap gap-1.5 min-h-[44px]">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/20 font-medium"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => removeTag(t)}
                    className="hover:text-red-500 ml-0.5"
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder={tags.length === 0 ? 'Type tag and press Enter...' : ''}
                className="bg-transparent text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none flex-1 min-w-[90px]"
              />
            </div>

            {/* Suggestions */}
            {availableTags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                <span className="text-[10px] text-slate-400 self-center mr-1">Suggestions:</span>
                {availableTags
                  .filter((t) => !tags.includes(t.name.toLowerCase()))
                  .slice(0, 5)
                  .map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setTags([...tags, t.name.toLowerCase()])}
                      className="text-[10px] px-2 py-0.5 rounded-lg glass-pill text-slate-600 dark:text-slate-300 hover:text-sky-500"
                    >
                      +{t.name}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="pt-4 flex items-center justify-end gap-2.5 border-t border-white/50 dark:border-white/10">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 glass-pill rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs sm:text-sm font-semibold bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white rounded-xl shadow-md shadow-sky-500/25 transition-all"
            >
              {isEditing ? 'Save Changes' : 'Add Bookmark'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
