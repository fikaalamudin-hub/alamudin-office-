import React, { useEffect, useState } from 'react';
import { Cloud, FileText, Loader2, Search, X } from 'lucide-react';
import {
  downloadDriveFile,
  getDriveAccessToken,
  listDriveFiles,
  signInWithGoogleDrive,
} from '../../services/firebaseDrive';
import { formatBytes } from '../../services/storageService';
import { DriveFileItem } from '../../types/office';

interface DrivePickerModalProps {
  open: boolean;
  onClose: () => void;
  onFilePicked: (file: File) => void;
}

export const DrivePickerModal: React.FC<DrivePickerModalProps> = ({
  open,
  onClose,
  onFilePicked,
}) => {
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(!getDriveAccessToken());

  const loadFiles = async (searchQuery = query) => {
    if (!getDriveAccessToken()) {
      setNeedsSignIn(true);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await listDriveFiles(searchQuery);
      setFiles(list);
      setNeedsSignIn(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat file Google Drive.');
      if (!getDriveAccessToken()) setNeedsSignIn(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      const hasToken = Boolean(getDriveAccessToken());
      setNeedsSignIn(!hasToken);
      if (hasToken) {
        void loadFiles('');
      }
    }
  }, [open]);

  if (!open) return null;

  const handleConnect = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogleDrive();
      setNeedsSignIn(false);
      await loadFiles('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectFile = async (item: DriveFileItem) => {
    setDownloadingId(item.id);
    setError(null);
    try {
      const { blob, fileName, mimeType } = await downloadDriveFile(item);
      const file = new File([blob], fileName, { type: mimeType });
      onFilePicked(file);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh file.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pilih Dokumen dari Google Drive
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {needsSignIn ? (
            <div className="flex flex-col items-center py-8 text-center">
              <Cloud className="h-10 w-10 text-indigo-600 dark:text-indigo-400" />
              <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                Hubungkan Google Drive untuk Mengakses File Anda
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                Dokumen yang dipilih akan diunduh langsung ke browser untuk diproses secara lokal.
              </p>
              <button
                type="button"
                onClick={handleConnect}
                disabled={loading}
                className="gsi-material-button mt-5"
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
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadFiles(query);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama file di Google Drive..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 whitespace-nowrap"
                >
                  Cari
                </button>
              </form>

              {error && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </p>
              )}

              {loading ? (
                <div className="flex items-center justify-center py-10 text-sm text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Memuat daftar file...
                </div>
              ) : files.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Tidak ada file yang ditemukan di Google Drive Anda.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {files
                    .filter((f) => f.mimeType !== 'application/vnd.google-apps.folder')
                    .map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                              {file.name}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {file.size ? formatBytes(Number(file.size)) : 'Google Docs/Sheet'} ·{' '}
                              {file.modifiedTime
                                ? new Date(file.modifiedTime).toLocaleDateString('id-ID')
                                : '-'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={downloadingId === file.id}
                          onClick={() => handleSelectFile(file)}
                          className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          {downloadingId === file.id ? 'Mengunduh...' : 'Gunakan File'}
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
