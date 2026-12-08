import { MODULE_COLORS } from '../../data/moduleColors';
import avatarImg from '../../assets/images/avatar_alamudin_user_1796359079830.jpg';
import React from 'react';
import {
  Briefcase,
  Cloud,
  FileSpreadsheet,
  FileText,
  FolderGit2,
  GraduationCap,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  Presentation,
  ScanSearch,
  Settings,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { ModuleId, UserPreferences } from '../../types/office';

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  preferences: UserPreferences;
  driveConnected: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLockWorkspace: () => void;
}

interface NavGroup {
  label: string;
  items: Array<{ id: ModuleId; title: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [{ id: 'dashboard', title: 'Dashboard Utama', icon: LayoutDashboard }],
  },
  {
    label: 'Pengolah Dokumen',
    items: [
      { id: 'pdf', title: 'PDF Tool Center', icon: FileText },
      { id: 'excel', title: 'Excel & Spreadsheet', icon: FileSpreadsheet },
      { id: 'word', title: 'Word & Dokumen', icon: Wrench },
      { id: 'powerpoint', title: 'PowerPoint & Slide', icon: Presentation },
      { id: 'image-converter', title: 'Gambar & OCR', icon: ImageIcon },
    ],
  },
  {
    label: 'AI, Kampus & Kantor',
    items: [
      { id: 'ai-writing', title: 'AI Writing Assistant', icon: Sparkles },
      { id: 'ai-analyzer', title: 'AI Document Analyzer', icon: ScanSearch },
      { id: 'campus', title: 'Tugas Kampus', icon: GraduationCap },
      { id: 'office-admin', title: 'Administrasi Kantor', icon: Briefcase },
    ],
  },
  {
    label: 'Penyimpanan & Sistem',
    items: [
      { id: 'google-drive', title: 'Google Drive', icon: Cloud },
      { id: 'github-gas', title: 'GitHub & Apps Script', icon: FolderGit2 },
      { id: 'settings', title: 'Pengaturan Pribadi', icon: Settings },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  preferences,
  driveConnected,
  mobileOpen,
  onCloseMobile,
  onLockWorkspace,
}) => {
  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white dark:bg-indigo-600">
              AA
            </div>
            <span className="truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              ALAMUDIN APSS OFFICE
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
            Satu Platform untuk Semua Pekerjaan
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Navigasi Modul">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectModule(item.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                      active
                        ? `${MODULE_COLORS[item.id as keyof typeof MODULE_COLORS]?.active ?? 'bg-indigo-600'} text-white`
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-white' : MODULE_COLORS[item.id as keyof typeof MODULE_COLORS]?.icon ?? 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.title}</span>
                    </span>
                    {item.id === 'google-drive' && (
                      <span
                        className={`text-[11px] ${
                          active
                            ? 'text-indigo-100'
                            : driveConnected
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {driveConnected ? 'Aktif' : 'Opsional'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-slate-50 dark:hover:bg-slate-800/60">
          <button
            type="button"
            onClick={() => {
              onSelectModule('settings');
              onCloseMobile();
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-indigo-600 text-white">
              <img
                src={avatarImg}
                alt={preferences.displayName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {preferences.displayName}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {preferences.roleLabel}
              </p>
            </div>
          </button>
          {preferences.pinEnabled && (
            <button
              type="button"
              onClick={onLockWorkspace}
              title="Kunci Workspace dengan PIN"
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
            >
              <Lock className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
};
