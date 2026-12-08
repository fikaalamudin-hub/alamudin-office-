import React, { useRef, useState } from 'react';
import { Cloud, FileUp, AlertCircle } from 'lucide-react';
import { formatBytes } from '../../services/storageService';

interface DropZoneProps {
  accept: string;
  multiple?: boolean;
  maxSizeMb?: number;
  title: string;
  subtitle: string;
  onFilesSelected: (files: File[]) => void;
  onOpenDrivePicker?: () => void;
  driveConnected?: boolean;
}

export const DropZone: React.FC<DropZoneProps> = ({
  accept,
  multiple = false,
  maxSizeMb = 50,
  title,
  subtitle,
  onFilesSelected,
  onOpenDrivePicker,
  driveConnected = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allowedExts = accept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const validateAndEmit = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const maxBytes = maxSizeMb * 1024 * 1024;
    const valid: File[] = [];

    for (const file of Array.from(fileList)) {
      if (file.size > maxBytes) {
        setError(`File "${file.name}" (${formatBytes(file.size)}) melebihi batas ${maxSizeMb} MB.`);
        return;
      }
      if (allowedExts.length > 0 && !allowedExts.includes('*/*')) {
        const lowerName = file.name.toLowerCase();
        const matches = allowedExts.some((ext) => {
          if (ext.endsWith('/*')) {
            return file.type.startsWith(ext.replace('/*', '/'));
          }
          if (ext.startsWith('.')) {
            return lowerName.endsWith(ext);
          }
          return file.type === ext;
        });
        if (!matches) {
          setError(`Format file "${file.name}" tidak didukung untuk alat ini (${accept}).`);
          return;
        }
      }
      valid.push(file);
      if (!multiple) break;
    }

    if (valid.length > 0) {
      onFilesSelected(valid);
    }
  };

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          validateAndEmit(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging
            ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/30'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-slate-600'
        }`}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-indigo-400 dark:ring-slate-700">
          <FileUp className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {subtitle} · Maksimal {maxSizeMb} MB per file
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-700 whitespace-nowrap"
          >
            Pilih File dari Perangkat
          </button>
          {onOpenDrivePicker && (
            <button
              type="button"
              onClick={onOpenDrivePicker}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Cloud className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{driveConnected ? 'Ambil dari Google Drive' : 'Google Drive'}</span>
            </button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            validateAndEmit(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
