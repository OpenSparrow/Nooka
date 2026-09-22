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
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#84cc16',
  '#eab308',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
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

  const validParents = collections.filter((c) => {
    if (!isEditing || !editingCollection) return true;
    if (c.id === editingCollection.id) return false;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
      <div className="glass-modal rounded-3xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/50 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-md ring-1 ring-white/50"
              style={{ backgroundColor: color }}
            >
              <FolderTree size={18} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base">
              {isEditing ? 'Edit Collection' : 'Create Collection'}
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

          {/* Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Collection Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Design Systems, Dev Tools"
              className="w-full glass-input text-sm px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Parent Collection for Nesting */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Parent Folder (Optional for nesting)
            </label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full glass-input text-sm px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-slate-100"
            >
              <option value="" className="dark:bg-slate-900">None (Top-level Collection)</option>
              {validParents.map((col) => (
                <option key={col.id} value={col.id} className="dark:bg-slate-900">
                  {col.name}
                </option>
              ))}
            </select>
          </div>

          {/* Color Picker */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              Color Accent
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    color === c
                      ? 'scale-125 ring-2 ring-offset-2 ring-sky-500 shadow-md'
                      : 'hover:scale-110 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Icon Picker */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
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
                    className={`p-2.5 rounded-xl flex items-center justify-center transition-all ${
                      isSelected
                        ? 'bg-sky-500/20 text-sky-600 dark:text-sky-400 border border-sky-500/40 shadow-xs'
                        : 'glass-pill text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <ItemIcon size={18} />
                  </button>
                );
              })}
            </div>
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
              {isEditing ? 'Save Changes' : 'Create Collection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
