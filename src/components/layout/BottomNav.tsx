import React from 'react';
import { FileSpreadsheet, FileText, LayoutDashboard, Menu as MenuIcon, Wrench } from 'lucide-react';
import { ModuleId } from '../../types/office';
import { MODULE_COLORS } from '../../data/moduleColors';

interface BottomNavProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  onOpenMenu: () => void;
}

const ITEMS: Array<{ id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
  { id: 'pdf', label: 'PDF', icon: FileText },
  { id: 'excel', label: 'Excel', icon: FileSpreadsheet },
  { id: 'word', label: 'Word', icon: Wrench },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeModule, onSelectModule, onOpenMenu }) => {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="mx-auto flex max-w-md items-center justify-between gap-1 rounded-3xl border border-slate-200/80 bg-white/90 p-1.5 shadow-[0_8px_30px_-8px_rgba(15,23,42,0.25)] backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/90">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          const color = MODULE_COLORS[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectModule(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-2 text-[11px] font-semibold transition-all ${
                active
                  ? `${color.active} text-white shadow-sm`
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'text-white' : color.icon}`} />
              {item.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-2 text-[11px] font-semibold text-slate-500 transition-all hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <MenuIcon className="h-5 w-5 text-slate-500 dark:text-slate-400" />
          Menu
        </button>
      </div>
    </nav>
  );
};
