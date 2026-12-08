import React, { useEffect, useState } from 'react';
import {
  Cloud,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { downloadBlob } from '../../services/documentGenerators';
import {
  deleteDriveFile,
  downloadDriveFile,
  getDriveAccessToken,
  listDriveFiles,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  uploadFileToDrive,
} from '../../services/firebaseDrive';
import { formatBytes } from '../../services/storageService';
import { DriveFileItem, ModuleId } from '../../types/office';
import { ConfirmModal } from '../common/ConfirmModal';

interface GoogleDrivePanelProps {
  user: User | null;
  driveConnected: boolean;
  onAuthUpdated: (connected: boolean) => void;
  onOpenFileInModule: (file: File, targetModule: ModuleId) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const GoogleDrivePanel: React.FC<GoogleDrivePanelProps> = ({
  user,
  driveConnected,
  onAuthUpdated,
  onOpenFileInModule,
  onNotify,
}) => {
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<DriveFileItem | null>(null);

  const refreshFiles = async (search = query) => {
    if (!getDriveAccessToken()) return;
    setLoading(true);
    try {
      const list = await listDriveFiles(search);
      setFiles(list);
    } catch (err) {
      onNotify('error', 'Gagal Memuat Google Drive', err instanceof Error ? err.message : 'Silakan masuk kembali.');
      if (!getDriveAccessToken()) onAuthUpdated(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (driveConnected) {
      void refreshFiles('');
    }
  }, [driveConnected]);

  const handleSignIn = async () => {
    setLoading(true);
    try {
      await signInWithGoogleDrive();
      onAuthUpdated(true);
      onNotify('success', 'Google Drive Terhubung');
      await refreshFiles('');
    } catch (err) {
      onNotify('error', 'Gagal Masuk dengan Google', err instanceof Error ? err.message : 'Coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleDrive();
    setFiles([]);
    onAuthUpdated(false);
    onNotify('info', 'Koneksi Google Drive Diputus');
  };

  const handleUploadLocal = async (file: File) => {
    setUploading(true);
    try {
      await uploadFileToDrive(file, file.name, file.type || 'application/octet-stream');
      onNotify('success', 'Berhasil Diunggah ke Drive', `File "${file.name}" tersimpan.`);
      await refreshFiles();
    } catch (err) {
      onNotify('error', 'Gagal Mengunggah', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadOrRoute = async (item: DriveFileItem, routeToModule: boolean) => {
    setLoading(true);
    try {
      const { blob, fileName, mimeType } = await downloadDriveFile(item);
      if (!routeToModule) {
        downloadBlob(blob, fileName);
        onNotify('success', 'File Diunduh', fileName);
      } else {
        const file = new File([blob], fileName, { type: mimeType });
        const lower = fileName.toLowerCase();
        const target: ModuleId = lower.endsWith('.pdf')
          ? 'pdf'
          : lower.endsWith('.xlsx') || lower.endsWith('.csv')
          ? 'excel'
          : lower.endsWith('.docx')
          ? 'word'
          : mimeType.startsWith('image/')
          ? 'image-converter'
          : 'ai-analyzer';
        onOpenFileInModule(file, target);
      }
    } catch (err) {
      onNotify('error', 'Gagal Mengakses File', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setLoading(true);
    try {
      await deleteDriveFile(target.id);
      setFiles((prev) => prev.filter((f) => f.id !== target.id));
      onNotify('success', 'File Dihapus dari Drive', target.name);
    } catch (err) {
      onNotify('error', 'Gagal Menghapus File', err instanceof Error ? err.message : 'Pastikan Anda memiliki izin.');
    } finally {
      setLoading(false);
    }
  };

  if (!driveConnected) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
          <Cloud className="h-6 w-6" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
          Hubungkan Google Drive (Penyimpanan Cloud Opsional)
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Masuk dengan akun Google Anda untuk menelusuri dokumen di Drive, mengimpornya langsung ke alat PDF/Excel/Word, atau menyimpan hasil ekspor ke cloud. Token akses hanya disimpan sementara di memori sesi browser.
        </p>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            disabled={loading}
            onClick={handleSignIn}
            className="gsi-material-button"
          >
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
              </div>
              <span className="gsi-material-button-contents">
                {loading ? 'Menghubungkan...' : 'Sign in with Google'}
              </span>
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Google Drive Terhubung
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Akun aktif: {user?.displayName || user?.email || 'Pengguna Google'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600">
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudUpload className="h-3.5 w-3.5" />}
            <span>{uploading ? 'Mengunggah...' : 'Unggah File ke Drive'}</span>
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUploadLocal(f);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => void refreshFiles()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            Putuskan
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 p-4 dark:border-slate-800">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void refreshFiles(query);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari file di Google Drive..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white dark:bg-indigo-600"
            >
              Cari
            </button>
          </form>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Memuat file Google Drive...
          </div>
        ) : files.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Tidak ada file ditemukan di Google Drive Anda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
                  <th className="px-5 py-3 font-semibold">Nama File</th>
                  <th className="px-4 py-3 font-semibold">Tipe</th>
                  <th className="px-4 py-3 text-right font-semibold">Ukuran</th>
                  <th className="px-4 py-3 text-right font-semibold">Diubah</th>
                  <th className="px-5 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {files
                  .filter((f) => f.mimeType !== 'application/vnd.google-apps.folder')
                  .map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          <span className="truncate max-w-xs">{item.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{item.mimeType.split('.').pop()}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {item.size ? formatBytes(Number(item.size)) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                        {item.modifiedTime
                          ? new Date(item.modifiedTime).toLocaleDateString('id-ID')
                          : '-'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDownloadOrRoute(item, true)}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            Olah di Alat
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDownloadOrRoute(item, false)}
                            title="Unduh"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          {item.webViewLink && (
                            <a
                              href={item.webViewLink}
                              target="_blank"
                              rel="noreferrer"
                              title="Buka di Google Drive"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setPendingDelete(item)}
                            title="Hapus dari Google Drive"
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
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
      </div>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Hapus File dari Google Drive?"
        description={`Apakah Anda yakin ingin menghapus "${pendingDelete?.name}" dari Google Drive? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel="Hapus Permanen"
        destructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
