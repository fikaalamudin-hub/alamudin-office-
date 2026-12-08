import React from 'react';
import { Menu, Moon, Search, Settings, Sun } from 'lucide-react';
import { MODULE_LABELS } from '../../data/toolsCatalog';
import { ModuleId } from '../../types/office';

interface TopHeaderProps {
  activeModule: ModuleId;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onSelectModule: (id: ModuleId) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeModule,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onOpenSearch,
  onSelectModule,
}) => {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Buka menu navigasi"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav className="flex min-w-0 items-center gap-2 text-sm" aria-label="Breadcrumb">
          <button
            type="button"
            onClick={() => onSelectModule('dashboard')}
            className="hidden font-display font-semibold text-slate-500 hover:text-slate-900 sm:inline whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-100"
          >
            ALAMUDIN APSS OFFICE
          </button>
          <span className="hidden text-slate-300 sm:inline dark:text-slate-600">/</span>
          <span className="truncate font-display font-semibold text-slate-900 dark:text-slate-100">
            {MODULE_LABELS[activeModule]}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Cari Tools</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden md:inline">Terang</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-slate-600" />
              <span className="hidden md:inline">Gelap</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectModule('settings')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-700 whitespace-nowrap shrink-0"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Pengaturan</span>
        </button>
      </div>
    </header>
  );
};
