import React, { useRef, useState, useEffect } from 'react';
import { THEMES, ThemeConfig } from '@/lib/themes';
import { ThemePalette } from '@/types';
import { Check, ChevronLeft, ChevronRight, Sparkles, SlidersHorizontal, LayoutGrid } from 'lucide-react';

interface PaletteCarouselProps {
  selectedPalette: ThemePalette;
  onSelectPalette: (palette: ThemePalette) => void;
  showViewToggle?: boolean;
}

export function PaletteCarousel({
  selectedPalette,
  onSelectPalette,
  showViewToggle = true,
}: PaletteCarouselProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'carousel' | 'grid'>('carousel');

  const categories = ['All', 'Modern', 'Vibrant', 'Nature & Warm', 'Minimal & Dark'];

  const filteredThemes = activeCategory === 'All'
    ? THEMES
    : THEMES.filter((t) => t.category === activeCategory);

  const checkScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  useEffect(() => {
    checkScroll();
    const el = scrollContainerRef.current;
    if (!el) return;

    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);

    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [filteredThemes, viewMode]);

  // Scroll the selected palette into view on initial mount or category change
  useEffect(() => {
    if (viewMode !== 'carousel') return;
    const el = scrollContainerRef.current;
    if (!el) return;
    const selectedEl = el.querySelector<HTMLElement>(`[data-palette="${selectedPalette}"]`);
    if (selectedEl) {
      selectedEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [selectedPalette, activeCategory, viewMode]);

  const scrollRightward = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: 320, behavior: 'smooth' });
    }
  };

  const scrollLeftward = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: -320, behavior: 'smooth' });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (viewMode !== 'carousel') return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollLeft += e.deltaY;
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar: Category Pills & Navigation / View Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-sky-500 text-white shadow-xs shadow-sky-500/30'
                    : 'glass-card text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* View Toggle & Carousel Navigation Buttons */}
        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          {showViewToggle && (
            <div className="inline-flex rounded-xl p-0.5 bg-slate-100 dark:bg-slate-800/60 border border-slate-200/80 dark:border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('carousel')}
                title="Scrollable Horizontal Carousel"
                className={`p-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'carousel'
                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <SlidersHorizontal size={14} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Grid View"
                className={`p-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <LayoutGrid size={14} />
              </button>
            </div>
          )}

          {viewMode === 'carousel' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={scrollLeftward}
                disabled={!canScrollLeft}
                aria-label="Scroll left"
                title="Scroll palettes left"
                className="w-8 h-8 rounded-xl glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-500/40 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={scrollRightward}
                disabled={!canScrollRight}
                aria-label="Scroll right"
                title="Scroll palettes rightwards"
                className={`w-8 h-8 rounded-xl glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-500/40 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer ${
                  canScrollRight ? 'ring-1 ring-sky-500/30 text-sky-500' : ''
                }`}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Rightward Scroll Indicator Cue (when in carousel mode) */}
      {viewMode === 'carousel' && canScrollRight && (
        <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <Sparkles size={12} className="text-sky-500 animate-pulse" />
            <span>Scroll rightward to browse all {filteredThemes.length} designer palettes</span>
          </span>
          <button
            type="button"
            onClick={scrollRightward}
            className="text-sky-600 dark:text-sky-400 hover:underline font-medium inline-flex items-center gap-0.5"
          >
            <span>Scroll right</span>
            <ChevronRight size={12} />
          </button>
        </div>
      )}

      {/* Palettes Display: Horizontal Rightward Scrolling Carousel OR Grid */}
      {viewMode === 'carousel' ? (
        <div className="relative group">
          {/* Subtle Left Fade Gradient */}
          {canScrollLeft && (
            <div className="absolute left-0 top-0 bottom-3 w-8 bg-gradient-to-r from-white/90 dark:from-slate-900/90 to-transparent pointer-events-none z-10 rounded-l-2xl" />
          )}

          {/* Subtle Right Fade Gradient */}
          {canScrollRight && (
            <div className="absolute right-0 top-0 bottom-3 w-8 bg-gradient-to-l from-white/90 dark:from-slate-900/90 to-transparent pointer-events-none z-10 rounded-r-2xl" />
          )}

          <div
            ref={scrollContainerRef}
            onWheel={handleWheel}
            className="flex items-stretch gap-4 overflow-x-auto pb-4 pt-1 px-1 snap-x scroll-smooth custom-scrollbar select-none"
            style={{ scrollbarWidth: 'thin' }}
          >
            {filteredThemes.map((th) => (
              <PaletteCard
                key={th.id}
                theme={th}
                isSelected={(selectedPalette || 'default') === th.id}
                onSelect={() => onSelectPalette(th.id)}
                isCarousel
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
          {filteredThemes.map((th) => (
            <PaletteCard
              key={th.id}
              theme={th}
              isSelected={(selectedPalette || 'default') === th.id}
              onSelect={() => onSelectPalette(th.id)}
              isCarousel={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface PaletteCardProps {
  theme: ThemeConfig;
  isSelected: boolean;
  onSelect: () => void;
  isCarousel: boolean;
}

function PaletteCard({ theme, isSelected, onSelect, isCarousel }: PaletteCardProps) {
  return (
    <button
      type="button"
      data-palette={theme.id}
      onClick={onSelect}
      className={`text-left flex flex-col justify-between gap-3 p-4 rounded-2xl border transition-all relative overflow-hidden cursor-pointer group ${
        isCarousel ? 'w-64 min-w-[256px] max-w-[256px] snap-start shrink-0' : 'w-full'
      } ${
        isSelected
          ? 'border-sky-500 bg-sky-500/15 shadow-lg shadow-sky-500/15 ring-2 ring-sky-500/40'
          : 'glass-card hover:border-slate-300 dark:hover:border-white/20 hover:scale-[1.01] hover:shadow-md'
      }`}
    >
      {/* Top Header: Name, Category Pill, Selected Badge */}
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-slate-900 dark:text-white truncate tracking-tight">
              {theme.name}
            </span>
          </div>
          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {theme.category}
          </span>
        </div>

        {isSelected ? (
          <span className="w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Check size={12} strokeWidth={3} />
          </span>
        ) : (
          <span
            className="w-3 h-3 rounded-full opacity-60 group-hover:opacity-100 transition-opacity shrink-0"
            style={{ backgroundColor: theme.colors[0] }}
          />
        )}
      </div>

      {/* Description */}
      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 leading-relaxed">
        {theme.desc}
      </p>

      {/* Mini Visual Gradient & Surface Preview */}
      <div className="w-full h-8 rounded-xl overflow-hidden relative border border-black/5 dark:border-white/10 shadow-2xs">
        {/* Accent gradient stripe */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, ${theme.colors[0]}, ${theme.colors[1] || theme.colors[0]})`,
          }}
        />
        {/* Glass frosted bottom overlay previewing UI contrast */}
        <div className="absolute inset-x-0 bottom-0 h-4 bg-white/30 dark:bg-black/30 backdrop-blur-xs flex items-center justify-between px-2 text-[9px] font-semibold text-white/90">
          <span>Glass UI</span>
          <span>Accent</span>
        </div>
      </div>

      {/* Color Swatch Dots */}
      <div className="flex items-center justify-between pt-0.5 w-full">
        <div className="flex items-center gap-1.5">
          {theme.colors.map((c, i) => (
            <span
              key={i}
              className="w-4 h-4 rounded-full shadow-2xs border border-white/60 dark:border-white/20 transition-transform group-hover:scale-110"
              style={{ backgroundColor: c }}
              title={c}
            />
          ))}
        </div>

        <span
          className={`text-[10px] font-semibold transition-colors ${
            isSelected
              ? 'text-sky-600 dark:text-sky-400'
              : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'
          }`}
        >
          {isSelected ? 'Active' : 'Apply'}
        </span>
      </div>
    </button>
  );
}
