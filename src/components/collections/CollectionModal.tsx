'use client';

import React, { useState, useEffect } from 'react';
import { useBookmarkStore } from '@/store/useBookmarkStore';
import { Collection } from '@/types';
import {
  X,
  Folder,
  Code,
  Palette,
  Wrench,
  BookOpen,
  Globe,
  Briefcase,
  Heart,
  FileText,
  FolderTree
} from 'lucide-react';

const ICONS = [
  { name: 'Folder', component: Folder },
  { name: 'Code', component: Code },
  { name: 'Palette', component: Palette },
  { name: 'Wrench', component: Wrench },
  { name: 'BookOpen', component: BookOpen },
  { name: 'Globe', component: Globe },
  { name: 'Briefcase', component: Briefcase },
  { name: 'Heart', component: Heart },
  { name: 'FileText', component: FileText },
];

const COLORS = [
  '#3b82f6', // Blue
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#84cc16', // Lime
  '#eab308', // Yellow
  '#f97316', // Orange
  '#ef4444', // Red
  '#ec4899', // Pink
  '#8b5cf6', // Violet
  '#64748b', // Slate
];

export function CollectionModal() {
  const {
    activeModal,
    editingCollection,
    closeModal,
    addCollection,
    updateCollection,
    collections,
  } = useBookmarkStore();

  const isEditing = activeModal === 'edit_collection';
  const isOpen = activeModal === 'add_collection' || isEditing;

  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [icon, setIcon] = useState('Folder');
  const [color, setColor] = useState('#3b82f6');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isEditing && editingCollection) {
      setName(editingCollection.name);
      setParentId(editingCollection.parentId || '');
      setIcon(editingCollection.icon || 'Folder');
      setColor(editingCollection.color || '#3b82f6');
    } else if (isOpen) {
      setName('');
      setParentId('');
      setIcon('Folder');
      setColor('#3b82f6');
      setError('');
    }
  }, [isOpen, isEditing, editingCollection]);

  if (!isOpen) return null;

  // Prevent selecting self or descendant as parent in edit mode
  const validParents = collections.filter((c) => {
    if (!isEditing || !editingCollection) return true;
    if (c.id === editingCollection.id) return false;
    // Prevent descendant loops
    let curr: Collection | undefined = c;
    while (curr && curr.parentId) {
      if (curr.parentId === editingCollection.id) return false;
      curr = collections.find((x) => x.id === curr?.parentId);
    }
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a collection name.');
      return;
    }

    if (isEditing && editingCollection) {
      await updateCollection(editingCollection.id, {
        name: name.trim(),
        parentId: parentId || null,
        icon,
        color,
      });
    } else {
      await addCollection(name.trim(), parentId || null, icon, color);
    }

    closeModal();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
              style={{ backgroundColor: color }}
            >
              <FolderTree size={18} />
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-base">
              {isEditing ? 'Edit Collection' : 'Create Collection'}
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

          {/* Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Collection Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Design Resources, Tutorials"
              className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
            />
          </div>

          {/* Parent Collection for Nesting */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Parent Collection (Optional - for nesting)
            </label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 focus:border-sky-500 focus:outline-none"
            >
              <option value="">None (Top-level Collection)</option>
              {validParents.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Color Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Color Tag
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    color === c ? 'scale-125 ring-2 ring-offset-2 ring-slate-800 dark:ring-white' : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Icon Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Icon
            </label>
            <div className="grid grid-cols-5 gap-2">
              {ICONS.map((item) => {
                const ItemIcon = item.component;
                const isSelected = icon === item.name;
                return (
                  <button
                    type="button"
                    key={item.name}
                    onClick={() => setIcon(item.name)}
                    className={`p-2.5 rounded-lg border flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <ItemIcon size={18} />
                  </button>
                );
              })}
            </div>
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
              {isEditing ? 'Save Changes' : 'Create Collection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
