import { ThemePalette } from '@/types';

export interface ThemeConfig {
  id: ThemePalette;
  name: string;
  desc: string;
  category: 'All' | 'Modern' | 'Vibrant' | 'Nature & Warm' | 'Minimal & Dark';
  colors: string[];
}

export const THEMES: ThemeConfig[] = [
  {
    id: 'default',
    name: 'Ocean Glass',
    desc: 'Modern translucent cyan & deep azure',
    category: 'Modern',
    colors: ['#0ea5e9', '#2563eb', '#f1f5f9'],
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    desc: 'Deep amethyst & violet nebula',
    category: 'Modern',
    colors: ['#7c3aed', '#a855f7', '#18181b'],
  },
  {
    id: 'tokyonight',
    name: 'Tokyo Night',
    desc: 'Deep storm navy & vibrant neon azure',
    category: 'Modern',
    colors: ['#7aa2f7', '#3d59a1', '#16161e'],
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    desc: 'Soothing pastel lavender & soft mauve',
    category: 'Modern',
    colors: ['#cba6f7', '#89b4fa', '#181825'],
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    desc: 'Electric yellow & laser crimson',
    category: 'Vibrant',
    colors: ['#fcee0a', '#ff003c', '#050505'],
  },
  {
    id: 'synthwave',
    name: "Synthwave '84",
    desc: 'Neon retro fuchsia & electric cyan',
    category: 'Vibrant',
    colors: ['#f43f5e', '#06b6d4', '#150924'],
  },
  {
    id: 'monokai',
    name: 'Monokai',
    desc: 'Vivid magenta & electric lime',
    category: 'Vibrant',
    colors: ['#f92672', '#a6e22e', '#272822'],
  },
  {
    id: 'dracula',
    name: 'Dracula',
    desc: 'Vampiric orchid & neon cyan',
    category: 'Vibrant',
    colors: ['#ff79c6', '#8be9fd', '#282a36'],
  },
  {
    id: 'emerald',
    name: 'Emerald Forest',
    desc: 'Lush evergreen & mint frost',
    category: 'Nature & Warm',
    colors: ['#10b981', '#059669', '#041a14'],
  },
  {
    id: 'sunset',
    name: 'Sunset Mirage',
    desc: 'Warm rose gold & radiant amber',
    category: 'Nature & Warm',
    colors: ['#f97316', '#f43f5e', '#1a0e08'],
  },
  {
    id: 'rosepine',
    name: 'Rosé Pine',
    desc: 'Earthy pine & warm blush rose',
    category: 'Nature & Warm',
    colors: ['#eb6f92', '#f6c177', '#191724'],
  },
  {
    id: 'coffee',
    name: 'Warm Café',
    desc: 'Rich espresso & cozy caramel',
    category: 'Nature & Warm',
    colors: ['#d97706', '#b45309', '#18120e'],
  },
  {
    id: 'nord',
    name: 'Nord',
    desc: 'Clean arctic frost & glacier teal',
    category: 'Minimal & Dark',
    colors: ['#88c0d0', '#5e81ac', '#242933'],
  },
  {
    id: 'nightowl',
    name: 'Night Owl',
    desc: 'Nocturnal turquoise & indigo glow',
    category: 'Minimal & Dark',
    colors: ['#7fdbca', '#82aaff', '#011627'],
  },
  {
    id: 'solarized',
    name: 'Solarized',
    desc: 'Classic cyan & warm amber',
    category: 'Minimal & Dark',
    colors: ['#2aa198', '#b58900', '#002b36'],
  },
  {
    id: 'midnight',
    name: 'Midnight AMOLED',
    desc: 'Stark titanium & pitch obsidian',
    category: 'Minimal & Dark',
    colors: ['#38bdf8', '#818cf8', '#000000'],
  },
];
