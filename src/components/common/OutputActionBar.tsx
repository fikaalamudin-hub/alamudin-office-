import React, { useState } from 'react';
import { CheckCircle2, CloudUpload, Download, Loader2 } from 'lucide-react';
import { downloadBlob } from '../../services/documentGenerators';
import { getDriveAccessToken, uploadFileToDrive } from '../../services/firebaseDrive';
import { formatBytes } from '../../services/storageService';

export interface ProcessedOutput {
  blob: Blob;
  fileName: string;
  mimeType: string;
  summary?: string;
}

interface OutputActionBarProps {
  output: ProcessedOutput | null;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const OutputActionBar: React.FC<OutputActionBarProps> = ({ output, onNotify }) => {
  const [savingDrive, setSavingDrive] = useState(false);

  if (!output) return null;

  const handleSaveToDrive = async () => {
    if (!getDriveAccessToken()) {
      onNotify(
        'info',
        'Google Drive Belum Terhubung',
        'Silakan masuk Google Drive terlebih dahulu melalui menu Google Drive di sidebar.'
      );
      return;
    }
    setSavingDrive(true);
    try {
      await uploadFileToDrive(output.blob, output.fileName, output.mimeType);
      onNotify('success', 'Tersimpan ke Google Drive', `File "${output.fileName}" berhasil diunggah.`);
    } catch (err) {
      onNotify(
        'error',
        'Gagal Menyimpan ke Drive',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah.'
      );
    } finally {
      setSavingDrive(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {output.fileName}
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            Ukuran hasil: {formatBytes(output.blob.size)}
            {output.summary ? ` · ${output.summary}` : ''}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => downloadBlob(output.blob, output.fileName)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-700 whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          <span>Download File</span>
        </button>
        <button
          type="button"
          onClick={handleSaveToDrive}
          disabled={savingDrive}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          {savingDrive ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CloudUpload className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          )}
          <span>{savingDrive ? 'Mengunggah...' : 'Simpan ke Google Drive'}</span>
        </button>
      </div>
    </div>
  );
};
