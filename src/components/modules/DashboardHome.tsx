import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Cloud,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Presentation,
  ScanSearch,
  Search,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { MODULE_LABELS, TOOLS_CATALOG } from '../../data/toolsCatalog';
import { MODULE_COLORS } from '../../data/moduleColors';
import { base64ToBlob, downloadBlob } from '../../services/documentGenerators';
import { formatBytes } from '../../services/storageService';
import { HistoryRecord, ModuleId, UserPreferences } from '../../types/office';
import { ConfirmModal } from '../common/ConfirmModal';
import { DropZone } from '../common/DropZone';

interface DashboardHomeProps {
  preferences: UserPreferences;
  history: HistoryRecord[];
  driveConnected: boolean;
  onSelectModule: (id: ModuleId) => void;
  onQuickFileUpload: (file: File, targetModule: ModuleId) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onOpenDrivePicker: () => void;
}

const CATEGORY_CARDS: Array<{
  id: ModuleId;
  title: string;
  summary: string;
  meta: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'pdf',
    title: 'PDF Tool Center',
    summary: 'Gabung, pisah, atur ulang, putar, kompres, watermark, TTD, proteksi, OCR, dan konversi PDF.',
    meta: '12+ fungsi · Browser lokal',
    icon: FileText,
  },
  {
    id: 'excel',
    title: 'Excel & Spreadsheet',
    summary: 'Buat, edit XLS/XLSX/CSV, gabung sheet, bersihkan duplikat, grafik, rekap saldo, dan rumus AI.',
    meta: 'XLSX / CSV / PDF · Asisten AI',
    icon: FileSpreadsheet,
  },
  {
    id: 'word',
    title: 'Word & Dokumen',
    summary: 'Buat surat resmi, undangan, tugas, notulen, berita acara, proposal, kop surat, dan edit DOCX.',
    meta: '10 template surat · DOCX & PDF',
    icon: Wrench,
  },
  {
    id: 'powerpoint',
    title: 'PowerPoint & Slide',
    summary: 'Susun presentasi profesional dari materi teks atau PDF lengkap dengan tata letak dan ekspor PPTX.',
    meta: 'Ekspor PPTX & PDF · 4 tema',
    icon: Presentation,
  },
  {
    id: 'ai-writing',
    title: 'AI Writing Assistant',
    summary: 'Buat tulisan, rapikan kalimat, tata bahasa, abstrak, terjemahan, surat kantor, dan karya ilmiah.',
    meta: 'Kantor & Akademik · Gemini AI',
    icon: Sparkles,
  },
  {
    id: 'campus',
    title: 'Tugas Kampus',
    summary: 'Kerangka makalah, proposal penelitian, soal latihan, tabel riset, dan format daftar pustaka terverifikasi.',
    meta: 'Anti-halusinasi referensi',
    icon: GraduationCap,
  },
  {
    id: 'office-admin',
    title: 'Administrasi Kantor',
    summary: 'Rekap absensi, kas keuangan, inventaris aset, jadwal kegiatan, agenda surat masuk/keluar.',
    meta: 'CRUD lokal · Ekspor Excel/PDF',
    icon: Briefcase,
  },
  {
    id: 'image-converter',
    title: 'Konverter Gambar & OCR',
    summary: 'Ubah JPG/PNG/WebP, resize, kompres, gabungkan banyak gambar, dan ekstrak teks OCR.',
    meta: 'Tesseract OCR ID/EN',
    icon: ImageIcon,
  },
  {
    id: 'ai-analyzer',
    title: 'AI Document Analyzer',
    summary: 'Unggah PDF, Word, Excel, atau gambar untuk diringkas, diekstrak menjadi tabel, atau slide.',
    meta: 'Persetujuan privasi wajib',
    icon: ScanSearch,
  },
];

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  preferences,
  history,
  driveConnected,
  onSelectModule,
  onQuickFileUpload,
  onDeleteHistoryItem,
  onClearHistory,
  onOpenDrivePicker,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return TOOLS_CATALOG.filter(
      (tool) =>
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.moduleName.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.includes(q))
    ).slice(0, 8);
  }, [searchQuery]);

  const stats = useMemo(() => {
    const totalFiles = history.length;
    const totalBytes = history.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);
    const pdfCount = history.filter((item) => item.format.toLowerCase() === 'pdf').length;
    const officeCount = history.filter((item) =>
      ['xlsx', 'docx', 'pptx', 'csv'].includes(item.format.toLowerCase())
    ).length;
    return { totalFiles, totalBytes, pdfCount, officeCount };
  }, [history]);

  const detectDefaultModule = (file: File): ModuleId => {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.pdf')) return 'pdf';
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) return 'excel';
    if (lower.endsWith('.docx')) return 'word';
    if (file.type.startsWith('image/')) return 'image-converter';
    return 'ai-analyzer';
  };

  const handleFilesSelected = (files: File[]) => {
    if (files.length === 0) return;
    setPendingUploadFile(files[0]);
  };

  return (
    <div className="space-y-8">
      {/* Hero / Search + Quick Upload */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div>
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {preferences.institution} · Edisi Pribadi
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100 [text-wrap:balance]">
                Satu Platform untuk Semua Kebutuhan Pekerjaan dan Tugas
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Olah PDF, spreadsheet Excel, surat resmi Word, presentasi PowerPoint, administrasi kantor, hingga tugas perkuliahan secara cepat langsung dari browser Anda.
              </p>
            </div>

            <div className="relative max-w-xl">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari alat: misal Gabung PDF, OCR, Rumus Excel, Surat Tugas, Daftar Pustaka..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-950"
              />

              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1.5 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-lg dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-900">
                  {searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        onSelectModule(item.moduleId);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {item.moduleName} · {item.description}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <DropZone
              accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.jpg,.jpeg,.png,.webp"
              maxSizeMb={50}
              title="Unggah Dokumen Cepat"
              subtitle="PDF, DOCX, XLSX, CSV, TXT, JPG, PNG"
              onFilesSelected={handleFilesSelected}
              onOpenDrivePicker={onOpenDrivePicker}
              driveConnected={driveConnected}
            />

            {pendingUploadFile && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/30">
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                  {pendingUploadFile.name} ({formatBytes(pendingUploadFile.size)})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = detectDefaultModule(pendingUploadFile);
                      onQuickFileUpload(pendingUploadFile, target);
                      setPendingUploadFile(null);
                    }}
                    className="rounded-md bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 whitespace-nowrap"
                  >
                    Buka di {MODULE_LABELS[detectDefaultModule(pendingUploadFile)]}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onQuickFileUpload(pendingUploadFile, 'ai-analyzer');
                      setPendingUploadFile(null);
                    }}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                  >
                    Analisis AI
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Real Usage Statistics Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Dokumen Diproses
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {stats.totalFiles}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tersimpan di riwayat lokal
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Volume Output
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {formatBytes(stats.totalBytes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pembersihan otomatis {preferences.autoCleanupDays} hari
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Output PDF & Office
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {stats.pdfCount} / {stats.officeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            PDF · DOCX / XLSX / PPTX
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Penyimpanan Cloud
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <Cloud className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <span className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {driveConnected ? 'Google Drive Aktif' : 'Mode Lokal'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectModule('google-drive')}
            className="mt-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {driveConnected ? 'Kelola file Drive' : 'Hubungkan Google Drive'}
          </button>
        </div>
      </section>

      {/* Module Category Cards */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Pusat Modul & Perangkat Kerja
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih kategori pekerjaan kantor, pengolahan dokumen, atau tugas perkuliahan.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {CATEGORY_CARDS.map((card) => {
            const Icon = card.icon;
            const color = MODULE_COLORS[card.id];
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectModule(card.id)}
                className={`group relative flex flex-col items-center justify-start gap-2 overflow-hidden rounded-3xl border border-slate-200 bg-white p-3 text-center transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-95 sm:items-stretch sm:justify-between sm:gap-0 sm:rounded-2xl sm:p-5 sm:text-left dark:border-slate-800 dark:bg-slate-900 ${color.hoverBorder}`}
              >
                <span className={`absolute inset-x-0 top-0 hidden h-1 sm:block ${color.bar}`} aria-hidden="true" />
                <div className="flex w-full flex-col items-center sm:items-stretch">
                  <div className="flex w-full items-center justify-center sm:justify-between">
                    <div className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-colors sm:h-11 sm:w-11 ${color.tile}`}>
                      <Icon className="h-6 w-6 sm:h-5 sm:w-5" />
                    </div>
                    <ArrowRight className={`hidden h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 sm:block dark:text-slate-600 ${color.arrow}`} />
                  </div>
                  <h3 className="mt-2 font-display text-xs font-semibold leading-tight text-slate-900 sm:mt-4 sm:text-base dark:text-slate-100">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 hidden text-xs leading-relaxed text-slate-600 sm:block dark:text-slate-400">
                    {card.summary}
                  </p>
                </div>
                <p className="mt-4 hidden border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500 sm:block dark:border-slate-800 dark:text-slate-400">
                  {card.meta}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Processed Documents & History */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Riwayat Pekerjaan & Dokumen Terakhir
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Daftar dokumen yang baru diproses dan diekspor di perangkat ini.
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/30 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Bersihkan Riwayat</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <FileText className="h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
              Belum ada dokumen yang diproses
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Setelah Anda mengolah PDF, membuat laporan Excel, menyusun surat Word, atau mengekspor presentasi, riwayat hasil akan muncul di sini.
            </p>
            <button
              type="button"
              onClick={() => onSelectModule('pdf')}
              className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
            >
              Mulai di PDF Tool Center
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                  <th className="px-5 py-3 font-semibold">Nama Dokumen</th>
                  <th className="px-4 py-3 font-semibold">Modul & Proses</th>
                  <th className="px-4 py-3 font-semibold">Format</th>
                  <th className="px-4 py-3 text-right font-semibold">Ukuran</th>
                  <th className="px-4 py-3 text-right font-semibold">Waktu</th>
                  <th className="px-5 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {item.fileName}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      {MODULE_LABELS[item.module]} · {item.action}
                    </td>
                    <td className="px-4 py-3 font-mono uppercase text-slate-700 dark:text-slate-300">
                      {item.format}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums dark:text-slate-400">
                      {formatBytes(item.sizeBytes)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums dark:text-slate-400">
                      {new Date(item.createdAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {item.blobBase64 && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadBlob(
                                base64ToBlob(item.blobBase64!, item.mimeType),
                                item.fileName
                              )
                            }
                            title="Unduh kembali"
                            className="rounded-md p-1.5 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteHistoryItem(item.id)}
                          title="Hapus dari riwayat"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmModal
        open={confirmClearOpen}
        title="Hapus Semua Riwayat Pekerjaan?"
        description="Seluruh daftar riwayat sementara dan salinan file lokal di browser akan dihapus permanen."
        confirmLabel="Hapus Semua"
        destructive
        onConfirm={() => {
          onClearHistory();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
