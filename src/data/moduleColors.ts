import { ModuleId } from '../types/office';

/**
 * Warna tiap alat/modul. Ubah di sini untuk mengganti warna sebuah alat.
 * (Tulis nama kelas penuh agar terbaca oleh Tailwind.)
 */
export interface ModuleColor {
  bar: string;        // garis aksen atas kartu
  tile: string;       // kotak ikon (normal + hover)
  hoverBorder: string; // border kartu saat hover
  arrow: string;      // panah saat hover
  icon: string;       // ikon di sidebar (tidak aktif)
  active: string;     // latar menu sidebar aktif
}

export const MODULE_COLORS: Record<ModuleId, ModuleColor> = {
  pdf: {
    bar: 'bg-rose-500',
    tile: 'bg-rose-100 text-rose-600 group-hover:bg-rose-600 group-hover:text-white dark:bg-rose-950/60 dark:text-rose-400 dark:group-hover:bg-rose-600 dark:group-hover:text-white',
    hoverBorder: 'hover:border-rose-400 dark:hover:border-rose-500/60',
    arrow: 'group-hover:text-rose-600 dark:group-hover:text-rose-400',
    icon: 'text-rose-500 dark:text-rose-400',
    active: 'bg-rose-600 dark:bg-rose-600',
  },
  excel: {
    bar: 'bg-emerald-500',
    tile: 'bg-emerald-100 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white dark:bg-emerald-950/60 dark:text-emerald-400 dark:group-hover:bg-emerald-600 dark:group-hover:text-white',
    hoverBorder: 'hover:border-emerald-400 dark:hover:border-emerald-500/60',
    arrow: 'group-hover:text-emerald-600 dark:group-hover:text-emerald-400',
    icon: 'text-emerald-500 dark:text-emerald-400',
    active: 'bg-emerald-600 dark:bg-emerald-600',
  },
  word: {
    bar: 'bg-sky-500',
    tile: 'bg-sky-100 text-sky-600 group-hover:bg-sky-600 group-hover:text-white dark:bg-sky-950/60 dark:text-sky-400 dark:group-hover:bg-sky-600 dark:group-hover:text-white',
    hoverBorder: 'hover:border-sky-400 dark:hover:border-sky-500/60',
    arrow: 'group-hover:text-sky-600 dark:group-hover:text-sky-400',
    icon: 'text-sky-500 dark:text-sky-400',
    active: 'bg-sky-600 dark:bg-sky-600',
  },
  powerpoint: {
    bar: 'bg-orange-500',
    tile: 'bg-orange-100 text-orange-600 group-hover:bg-orange-600 group-hover:text-white dark:bg-orange-950/60 dark:text-orange-400 dark:group-hover:bg-orange-600 dark:group-hover:text-white',
    hoverBorder: 'hover:border-orange-400 dark:hover:border-orange-500/60',
    arrow: 'group-hover:text-orange-600 dark:group-hover:text-orange-400',
    icon: 'text-orange-500 dark:text-orange-400',
    active: 'bg-orange-600 dark:bg-orange-600',
  },
  'ai-writing': {
    bar: 'bg-violet-500',
    tile: 'bg-violet-100 text-violet-600 group-hover:bg-violet-600 group-hover:text-white dark:bg-violet-950/60 dark:text-violet-400 dark:group-hover:bg-violet-600 dark:group-hover:text-white',
    hoverBorder: 'hover:border-violet-400 dark:hover:border-violet-500/60',
    arrow: 'group-hover:text-violet-600 dark:group-hover:text-violet-400',
    icon: 'text-violet-500 dark:text-violet-400',
    active: 'bg-violet-600 dark:bg-violet-600',
  },
  campus: {
    bar: 'bg-amber-500',
    tile: 'bg-amber-100 text-amber-600 group-hover:bg-amber-500 group-hover:text-white dark:bg-amber-950/60 dark:text-amber-400 dark:group-hover:bg-amber-500 dark:group-hover:text-white',
    hoverBorder: 'hover:border-amber-400 dark:hover:border-amber-500/60',
    arrow: 'group-hover:text-amber-600 dark:group-hover:text-amber-400',
    icon: 'text-amber-500 dark:text-amber-400',
    active: 'bg-amber-600 dark:bg-amber-600',
  },
  'office-admin': {
    bar: 'bg-teal-500',
    tile: 'bg-teal-100 text-teal-600 group-hover:bg-teal-600 group-hover:text-white dark:bg-teal-950/60 dark:text-teal-400 dark:group-hover:bg-teal-600 dark:group-hover:text-white',
    hoverBorder: 'hover:border-teal-400 dark:hover:border-teal-500/60',
    arrow: 'group-hover:text-teal-600 dark:group-hover:text-teal-400',
    icon: 'text-teal-500 dark:text-teal-400',
    active: 'bg-teal-600 dark:bg-teal-600',
  },
  'image-converter': {
    bar: 'bg-pink-500',
    tile: 'bg-pink-100 text-pink-600 group-hover:bg-pink-600 group-hover:text-white dark:bg-pink-950/60 dark:text-pink-400 dark:group-hover:bg-pink-600 dark:group-hover:text-white',
    hoverBorder: 'hover:border-pink-400 dark:hover:border-pink-500/60',
    arrow: 'group-hover:text-pink-600 dark:group-hover:text-pink-400',
    icon: 'text-pink-500 dark:text-pink-400',
    active: 'bg-pink-600 dark:bg-pink-600',
  },
  'ai-analyzer': {
    bar: 'bg-fuchsia-500',
    tile: 'bg-fuchsia-100 text-fuchsia-600 group-hover:bg-fuchsia-600 group-hover:text-white dark:bg-fuchsia-950/60 dark:text-fuchsia-400 dark:group-hover:bg-fuchsia-600 dark:group-hover:text-white',
    hoverBorder: 'hover:border-fuchsia-400 dark:hover:border-fuchsia-500/60',
    arrow: 'group-hover:text-fuchsia-600 dark:group-hover:text-fuchsia-400',
    icon: 'text-fuchsia-500 dark:text-fuchsia-400',
    active: 'bg-fuchsia-600 dark:bg-fuchsia-600',
  },
  'google-drive': {
    bar: 'bg-cyan-500',
    tile: 'bg-cyan-100 text-cyan-600 group-hover:bg-cyan-600 group-hover:text-white dark:bg-cyan-950/60 dark:text-cyan-400',
    hoverBorder: 'hover:border-cyan-400 dark:hover:border-cyan-500/60',
    arrow: 'group-hover:text-cyan-600 dark:group-hover:text-cyan-400',
    icon: 'text-cyan-500 dark:text-cyan-400',
    active: 'bg-cyan-600 dark:bg-cyan-600',
  },
  'github-gas': {
    bar: 'bg-slate-500',
    tile: 'bg-slate-200 text-slate-700 group-hover:bg-slate-700 group-hover:text-white dark:bg-slate-800 dark:text-slate-300',
    hoverBorder: 'hover:border-slate-400 dark:hover:border-slate-500/60',
    arrow: 'group-hover:text-slate-700 dark:group-hover:text-slate-300',
    icon: 'text-slate-500 dark:text-slate-400',
    active: 'bg-slate-700 dark:bg-slate-600',
  },
  dashboard: {
    bar: 'bg-indigo-500',
    tile: 'bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950/60 dark:text-indigo-400',
    hoverBorder: 'hover:border-indigo-400 dark:hover:border-indigo-500/60',
    arrow: 'group-hover:text-indigo-600 dark:group-hover:text-indigo-400',
    icon: 'text-indigo-500 dark:text-indigo-400',
    active: 'bg-indigo-600 dark:bg-indigo-600',
  },
  settings: {
    bar: 'bg-slate-500',
    tile: 'bg-slate-200 text-slate-700 group-hover:bg-slate-700 group-hover:text-white dark:bg-slate-800 dark:text-slate-300',
    hoverBorder: 'hover:border-slate-400 dark:hover:border-slate-500/60',
    arrow: 'group-hover:text-slate-700 dark:group-hover:text-slate-300',
    icon: 'text-slate-500 dark:text-slate-400',
    active: 'bg-slate-700 dark:bg-slate-600',
  },
};
