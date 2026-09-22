'use client';

import React, { useState, useEffect } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Bookmark, Collection } from '@/types';
import { X, Sparkles, Loader2, Star, Tag, Folder, Globe } from 'lucide-react';
import { getFaviconFallback } from '@/lib/utils';

export function BookmarkModal() {
  const {
    activeModal,
    editingBookmark,
    closeModal,
    addBookmark,
    updateBookmark,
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

  // Pre-fill state when opening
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
      // If currently viewing a collection, preselect it
      setCollectionId(activeFilter.type === 'collection' ? activeFilter.id : '');
      // If currently viewing a tag, preselect it
      setTags(activeFilter.type === 'tag' ? [activeFilter.name] : []);
      setIsFavorite(activeFilter.type === 'favorites');
      setError('');
    }
  }, [isOpen, isEditing, editingBookmark, activeFilter]);

  if (!isOpen) return null;

  // Auto-fetch metadata from URL
  const fetchMetadata = async (targetUrl: string) => {
    if (!targetUrl || targetUrl.length < 5) return;
    let validUrl = targetUrl.trim();
    if (!validUrl.startsWith('http://') && !validUrl.startsWith('https://')) {
      validUrl = 'https://' + validUrl;
    }

    setIsFetchingMetadata(true);
    try {
      const res = await fetch(`/api/metadata?url=${encodeURIComponent(validUrl)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.title && (!title || title === url)) {
          setTitle(data.title);
        }
        if (data.description && !description) {
          setDescription(data.description);
        }
        if (data.favicon) {
          setFavicon(data.favicon);
        }
      }
    } catch {
      // Ignore metadata fetch failures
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Globe size={18} />
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-base">
              {isEditing ? 'Edit Bookmark' : 'Add New Bookmark'}
            </h3>
          </div>
          <button
            onClick={closeModal}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs">
              {error}
            </div>
          )}

          {/* URL Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-sm px-3 py-2 pr-24 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => fetchMetadata(url)}
                disabled={isFetchingMetadata || !url}
                className="absolute right-1.5 px-2 py-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded flex items-center gap-1 disabled:opacity-40"
              >
                {isFetchingMetadata ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>Fetch</span>
              </button>
            </div>
          </div>

          {/* Title & Favorite */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Title
              </label>
              <button
                type="button"
                onClick={() => setIsFavorite(!isFavorite)}
                className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded transition-colors ${
                  isFavorite
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 font-medium'
                    : 'text-slate-400 hover:text-slate-600'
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
              placeholder="Page title or description"
              className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Description / Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary or thoughts..."
              className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none resize-none"
            />
          </div>

          {/* Collection Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
              <Folder size={13} />
              <span>Collection</span>
            </label>
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
            >
              <option value="">Unsorted</option>
              {collections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.parentId ? '— ' : ''}{col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
              <Tag size={13} />
              <span>Tags (press Enter or comma)</span>
            </label>
            <div className="p-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg flex flex-wrap gap-1.5 min-h-[42px]">
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300"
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
                placeholder={tags.length === 0 ? 'e.g. tools, react' : ''}
                className="bg-transparent text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none flex-1 min-w-[80px]"
              />
            </div>

            {/* Suggested existing tags */}
            {availableTags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5 max-h-16 overflow-y-auto">
                <span className="text-[10px] text-slate-400 self-center mr-1">Suggestions:</span>
                {availableTags
                  .filter((t) => !tags.includes(t.name.toLowerCase()))
                  .slice(0, 6)
                  .map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => setTags([...tags, t.name.toLowerCase()])}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/60 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-sky-100 dark:hover:bg-sky-900"
                    >
                      +{t.name}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs sm:text-sm font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg shadow-sm transition-all"
            >
              {isEditing ? 'Save Changes' : 'Add Bookmark'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
