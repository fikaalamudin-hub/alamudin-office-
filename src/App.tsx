import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, CheckCircle2, Info, Search, X, AlertCircle } from 'lucide-react';
import { DrivePickerModal } from './components/common/DrivePickerModal';
import { PinLockScreen } from './components/common/PinLockScreen';
import { BottomNav } from './components/layout/BottomNav';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { AiDocumentAnalyzer } from './components/modules/AiDocumentAnalyzer';
import { AiWritingAssistant } from './components/modules/AiWritingAssistant';
import { CampusTools } from './components/modules/CampusTools';
import { DashboardHome } from './components/modules/DashboardHome';
import { ExcelTools } from './components/modules/ExcelTools';
import { GitHubGasGuide } from './components/modules/GitHubGasGuide';
import { GoogleDrivePanel } from './components/modules/GoogleDrivePanel';
import { ImageConverterTools } from './components/modules/ImageConverterTools';
import { OfficeAdminTools } from './components/modules/OfficeAdminTools';
import { PdfToolCenter } from './components/modules/PdfToolCenter';
import { PowerPointTools } from './components/modules/PowerPointTools';
import { SettingsPanel } from './components/modules/SettingsPanel';
import { WordTools } from './components/modules/WordTools';
import { TOOLS_CATALOG } from './data/toolsCatalog';
import { initDriveAuth } from './services/firebaseDrive';
import {
  addHistoryRecord,
  clearAllHistory,
  deleteHistoryRecord,
  loadHistory,
  loadPreferences,
  savePreferences,
} from './services/storageService';
import {
  HistoryRecord,
  ModuleId,
  NotificationToast,
  UserPreferences,
} from './types/office';

export default function App() {
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [unlocked, setUnlocked] = useState<boolean>(() => !loadPreferences().pinEnabled);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [history, setHistory] = useState<HistoryRecord[]>(() =>
    loadHistory(loadPreferences().autoCleanupDays)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Google Drive Auth state
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveConnected, setDriveConnected] = useState(false);
  const [drivePickerOpen, setDrivePickerOpen] = useState(false);

  // Shared file handoff between modules / Drive picker / Quick DropZone
  const [pendingFile, setPendingFile] = useState<{ module: ModuleId; file: File } | null>(null);

  // Quick search modal
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');

  // Toast notifications
  const [toasts, setToasts] = useState<NotificationToast[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme]);

  useEffect(() => {
    const unsubscribe = initDriveAuth((user, hasToken) => {
      setDriveUser(user);
      setDriveConnected(Boolean(user && hasToken));
    });
    return () => unsubscribe();
  }, []);

  const notify = (type: 'success' | 'error' | 'info', title: string, message?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const handleSavePreferences = (next: UserPreferences) => {
    setPreferences(next);
    savePreferences(next);
  };

  const handleToggleTheme = () => {
    const nextTheme = preferences.theme === 'dark' ? 'light' : 'dark';
    handleSavePreferences({ ...preferences, theme: nextTheme });
  };

  const handleRecordHistory = (record: HistoryRecord) => {
    setHistory(addHistoryRecord(record));
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory(deleteHistoryRecord(id));
  };

  const handleClearHistory = () => {
    setHistory(clearAllHistory());
  };

  const handleRouteFileToModule = (file: File, targetModule: ModuleId) => {
    setPendingFile({ module: targetModule, file });
    setActiveModule(targetModule);
  };

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return TOOLS_CATALOG.slice(0, 8);
    return TOOLS_CATALOG.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.moduleName.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q))
    );
  }, [globalQuery]);

  if (preferences.pinEnabled && preferences.pinHash && !unlocked) {
    return (
      <PinLockScreen
        expectedHash={preferences.pinHash}
        displayName={preferences.displayName}
        onUnlock={() => setUnlocked(true)}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-gradient-to-b from-indigo-50 via-slate-50 to-slate-50 text-slate-900 dark:from-slate-950 dark:via-slate-950 dark:to-slate-950 dark:text-slate-100">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        preferences={preferences}
        driveConnected={driveConnected}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLockWorkspace={() => setUnlocked(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          activeModule={activeModule}
          theme={preferences.theme}
          onToggleTheme={handleToggleTheme}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSearch={() => setSearchModalOpen(true)}
          onSelectModule={setActiveModule}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8">
          {activeModule === 'dashboard' && (
            <DashboardHome
              preferences={preferences}
              history={history}
              driveConnected={driveConnected}
              onSelectModule={setActiveModule}
              onQuickFileUpload={handleRouteFileToModule}
              onDeleteHistoryItem={handleDeleteHistoryItem}
              onClearHistory={handleClearHistory}
              onOpenDrivePicker={() => setDrivePickerOpen(true)}
            />
          )}

          {activeModule === 'pdf' && (
            <PdfToolCenter
              initialFile={pendingFile?.module === 'pdf' ? pendingFile.file : null}
              onClearInitialFile={() => setPendingFile(null)}
              onOpenDrivePicker={() => setDrivePickerOpen(true)}
              driveConnected={driveConnected}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'excel' && (
            <ExcelTools
              initialFile={pendingFile?.module === 'excel' ? pendingFile.file : null}
              onClearInitialFile={() => setPendingFile(null)}
              preferredModel={preferences.preferredModel}
              onOpenDrivePicker={() => setDrivePickerOpen(true)}
              driveConnected={driveConnected}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'word' && (
            <WordTools
              initialFile={pendingFile?.module === 'word' ? pendingFile.file : null}
              onClearInitialFile={() => setPendingFile(null)}
              letterhead={preferences.letterhead}
              preferredModel={preferences.preferredModel}
              onOpenDrivePicker={() => setDrivePickerOpen(true)}
              driveConnected={driveConnected}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'powerpoint' && (
            <PowerPointTools
              preferredModel={preferences.preferredModel}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'ai-writing' && (
            <AiWritingAssistant
              preferredModel={preferences.preferredModel}
              letterhead={preferences.letterhead}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'campus' && (
            <CampusTools
              preferredModel={preferences.preferredModel}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'office-admin' && (
            <OfficeAdminTools
              letterhead={preferences.letterhead}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'image-converter' && (
            <ImageConverterTools
              initialFile={pendingFile?.module === 'image-converter' ? pendingFile.file : null}
              onClearInitialFile={() => setPendingFile(null)}
              onOpenDrivePicker={() => setDrivePickerOpen(true)}
              driveConnected={driveConnected}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'ai-analyzer' && (
            <AiDocumentAnalyzer
              initialFile={pendingFile?.module === 'ai-analyzer' ? pendingFile.file : null}
              onClearInitialFile={() => setPendingFile(null)}
              preferredModel={preferences.preferredModel}
              onOpenDrivePicker={() => setDrivePickerOpen(true)}
              driveConnected={driveConnected}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
            />
          )}

          {activeModule === 'google-drive' && (
            <GoogleDrivePanel
              user={driveUser}
              driveConnected={driveConnected}
              onAuthUpdated={setDriveConnected}
              onOpenFileInModule={handleRouteFileToModule}
              onNotify={notify}
            />
          )}

          {activeModule === 'github-gas' && <GitHubGasGuide onNotify={notify} />}

          {activeModule === 'settings' && (
            <SettingsPanel
              preferences={preferences}
              onSavePreferences={handleSavePreferences}
              onClearHistory={handleClearHistory}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <BottomNav
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* Drive File Picker Modal */}
      <DrivePickerModal
        open={drivePickerOpen}
        onClose={() => setDrivePickerOpen(false)}
        onFilePicked={(file) => {
          const target: ModuleId =
            activeModule === 'dashboard' || activeModule === 'google-drive'
              ? file.name.toLowerCase().endsWith('.pdf')
                ? 'pdf'
                : file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.csv')
                ? 'excel'
                : file.name.toLowerCase().endsWith('.docx')
                ? 'word'
                : file.type.startsWith('image/')
                ? 'image-converter'
                : 'ai-analyzer'
              : activeModule;
          handleRouteFileToModule(file, target);
          notify('success', 'File Dimuat dari Google Drive', file.name);
        }}
      />

      {/* Global Search Modal */}
      {searchModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16"
          onClick={() => setSearchModalOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Cari fitur atau alat di ALAMUDIN APSS OFFICE..."
                className="flex-1 bg-transparent text-sm text-slate-900 focus:outline-none dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {searchResults.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(tool.moduleId);
                    setSearchModalOpen(false);
                    setGlobalQuery('');
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {tool.title}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {tool.moduleName} · {tool.description}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-2xl border p-3.5 shadow-lg ${
              toast.type === 'error'
                ? 'border-red-200 bg-white text-red-900 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-200'
                : toast.type === 'success'
                ? 'border-emerald-200 bg-white text-slate-900 dark:border-emerald-900/60 dark:bg-slate-900 dark:text-slate-100'
                : 'border-indigo-200 bg-white text-slate-900 dark:border-indigo-900/60 dark:bg-slate-900 dark:text-slate-100'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            ) : toast.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            )}
            <div className="min-w-0 flex-1 text-xs">
              <p className="font-semibold">{toast.title}</p>
              {toast.message && (
                <p className="mt-0.5 text-slate-600 dark:text-slate-400">{toast.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
