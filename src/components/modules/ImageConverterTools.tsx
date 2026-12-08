import React, { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Copy, Image as ImageIcon, Loader2, ScanText } from 'lucide-react';
import Tesseract from 'tesseract.js';
import { blobToBase64, buildDocxBlob, downloadBlob } from '../../services/documentGenerators';
import { formatBytes } from '../../services/storageService';
import { HistoryRecord } from '../../types/office';
import { DropZone } from '../common/DropZone';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

interface ImageConverterToolsProps {
  initialFile?: File | null;
  onClearInitialFile?: () => void;
  onOpenDrivePicker: () => void;
  driveConnected: boolean;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const ImageConverterTools: React.FC<ImageConverterToolsProps> = ({
  initialFile,
  onClearInitialFile,
  onOpenDrivePicker,
  driveConnected,
  onRecordHistory,
  onNotify,
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [origDims, setOrigDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const [targetFormat, setTargetFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/jpeg');
  const [quality, setQuality] = useState(0.85);
  const [widthPx, setWidthPx] = useState<number>(0);
  const [heightPx, setHeightPx] = useState<number>(0);
  const [keepRatio, setKeepRatio] = useState(true);
  const [mergeLayout, setMergeLayout] = useState<'vertical' | 'horizontal'>('vertical');

  const [ocrText, setOcrText] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      handleFiles([initialFile]);
      onClearInitialFile?.();
    }
  }, [initialFile]);

  const handleFiles = (selected: File[]) => {
    setFiles(selected);
    setOcrText('');
    setOutput(null);
    const first = selected[0];
    if (!first) return;
    const url = URL.createObjectURL(first);
    setPreviewUrl(url);
    const img = new Image();
    img.onload = () => {
      setOrigDims({ w: img.width, h: img.height });
      setWidthPx(img.width);
      setHeightPx(img.height);
    };
    img.src = url;
  };

  const loadImageElement = (file: File): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });

  const handleConvertAndResize = async () => {
    if (!files[0]) return;
    setBusy(true);
    try {
      const img = await loadImageElement(files[0]);
      const w = Math.max(16, widthPx || img.width);
      const h = Math.max(16, heightPx || img.height);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas tidak tersedia.');

      if (targetFormat === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal mengonversi gambar.'))), targetFormat, quality)
      );

      const ext = targetFormat === 'image/png' ? 'png' : targetFormat === 'image/webp' ? 'webp' : 'jpg';
      const baseName = files[0].name.replace(/\.[^.]+$/, '');
      const fileName = `${baseName}_hasil.${ext}`;
      setOutput({
        blob,
        fileName,
        mimeType: targetFormat,
        summary: `${w}×${h}px · Awal ${formatBytes(files[0].size)} → ${formatBytes(blob.size)}`,
      });
      onRecordHistory({
        id: `hist_${Date.now()}`,
        fileName,
        module: 'image-converter',
        action: `Konversi & Kompres ${ext.toUpperCase()}`,
        format: ext,
        sizeBytes: blob.size,
        createdAt: new Date().toISOString(),
        blobBase64: blob.size < 900_000 ? await blobToBase64(blob) : undefined,
        mimeType: targetFormat,
      });
      onNotify('success', 'Gambar Berhasil Diproses');
    } catch (err) {
      onNotify('error', 'Proses Gambar Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleMergeImages = async (asPdf: boolean) => {
    if (files.length === 0) return;
    setBusy(true);
    try {
      const imgs = await Promise.all(files.map(loadImageElement));

      if (asPdf) {
        const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
        for (let i = 0; i < imgs.length; i++) {
          if (i > 0) pdf.addPage('a4', 'portrait');
          const c = document.createElement('canvas');
          c.width = imgs[i].width;
          c.height = imgs[i].height;
          c.getContext('2d')?.drawImage(imgs[i], 0, 0);
          const dataUrl = c.toDataURL('image/jpeg', 0.9);
          const ratio = Math.min(190 / imgs[i].width, 277 / imgs[i].height);
          const w = imgs[i].width * ratio;
          const h = imgs[i].height * ratio;
          pdf.addImage(dataUrl, 'JPEG', (210 - w) / 2, (297 - h) / 2, w, h);
        }
        const blob = pdf.output('blob');
        const fileName = `Gabungan_${files.length}_Gambar.pdf`;
        setOutput({ blob, fileName, mimeType: 'application/pdf', summary: `${files.length} gambar` });
        onNotify('success', 'Gambar Digabung ke PDF');
        return;
      }

      const totalW =
        mergeLayout === 'horizontal'
          ? imgs.reduce((s, im) => s + im.width, 0)
          : Math.max(...imgs.map((im) => im.width));
      const totalH =
        mergeLayout === 'vertical'
          ? imgs.reduce((s, im) => s + im.height, 0)
          : Math.max(...imgs.map((im) => im.height));

      const canvas = document.createElement('canvas');
      canvas.width = totalW;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas gagal dibuat.');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, totalW, totalH);

      let offset = 0;
      for (const im of imgs) {
        if (mergeLayout === 'vertical') {
          ctx.drawImage(im, 0, offset);
          offset += im.height;
        } else {
          ctx.drawImage(im, offset, 0);
          offset += im.width;
        }
      }

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal menggabungkan gambar.'))), 'image/png')
      );
      const fileName = `Gabungan_${files.length}_Gambar.png`;
      setOutput({ blob, fileName, mimeType: 'image/png', summary: `${totalW}×${totalH}px` });
      onRecordHistory({
        id: `hist_${Date.now()}`,
        fileName,
        module: 'image-converter',
        action: 'Gabung Gambar',
        format: 'png',
        sizeBytes: blob.size,
        createdAt: new Date().toISOString(),
      });
      onNotify('success', 'Gambar Berhasil Digabungkan');
    } catch (err) {
      onNotify('error', 'Gagal Menggabungkan Gambar', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleOcrImage = async () => {
    if (!files[0]) return;
    setBusy(true);
    setOcrProgress(0);
    try {
      const { data } = await Tesseract.recognize(files[0], 'ind+eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') setOcrProgress(Math.round(m.progress * 100));
        },
      });
      setOcrText(data.text.trim());
      onNotify('success', 'OCR Gambar Selesai');
    } catch (err) {
      onNotify('error', 'OCR Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setOcrProgress(0);
    }
  };

  return (
    <div className="space-y-6">
      <OutputActionBar output={output} onNotify={onNotify} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <DropZone
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            multiple
            title="Unggah Gambar (JPG, PNG, WebP)"
            subtitle="Pilih 1 gambar untuk konversi/kompres/OCR, atau beberapa untuk digabung"
            onFilesSelected={handleFiles}
            onOpenDrivePicker={onOpenDrivePicker}
            driveConnected={driveConnected}
          />

          {previewUrl && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <img src={previewUrl} alt="Pratinjau gambar" className="max-h-56 w-full rounded object-contain bg-slate-100 dark:bg-slate-950" />
              <p className="text-xs text-slate-500 tabular-nums">
                {files.length} file · Dimensi awal {origDims.w}×{origDims.h}px · {formatBytes(files[0].size)}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Konversi Format, Resize, Kompres & Gabung
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Format Output
              </label>
              <select
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value as typeof targetFormat)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="image/jpeg">JPG / JPEG</option>
                <option value="image/png">PNG (Transparan)</option>
                <option value="image/webp">WebP (Ringan)</option>
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Kualitas Kompresi</span>
                <span className="font-mono tabular-nums">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2.5 w-full accent-indigo-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Lebar (px)
              </label>
              <input
                type="number"
                value={widthPx || ''}
                onChange={(e) => {
                  const w = Number(e.target.value) || 0;
                  setWidthPx(w);
                  if (keepRatio && origDims.w > 0) {
                    setHeightPx(Math.round((w / origDims.w) * origDims.h));
                  }
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tinggi (px)
              </label>
              <input
                type="number"
                value={heightPx || ''}
                onChange={(e) => {
                  const h = Number(e.target.value) || 0;
                  setHeightPx(h);
                  if (keepRatio && origDims.h > 0) {
                    setWidthPx(Math.round((h / origDims.h) * origDims.w));
                  }
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input type="checkbox" checked={keepRatio} onChange={(e) => setKeepRatio(e.target.checked)} />
            Pertahankan rasio aspek gambar asli
          </label>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={!files[0] || busy}
              onClick={() => void handleConvertAndResize()}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
            >
              Proses Konversi & Kompres
            </button>
            <button
              type="button"
              disabled={files.length === 0 || busy}
              onClick={() => void handleMergeImages(true)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700"
            >
              Gambar ke PDF ({files.length})
            </button>
            {files.length > 1 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={mergeLayout}
                  onChange={(e) => setMergeLayout(e.target.value as typeof mergeLayout)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="vertical">Gabung Vertikal</option>
                  <option value="horizontal">Gabung Horizontal</option>
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleMergeImages(false)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  Gabung Jadi 1 PNG
                </button>
              </div>
            )}
          </div>

          {/* OCR Section */}
          <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScanText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Ambil Teks dari Gambar (OCR)
                </h3>
              </div>
              <button
                type="button"
                disabled={!files[0] || busy}
                onClick={() => void handleOcrImage()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700"
              >
                {busy && ocrProgress > 0 && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{ocrProgress > 0 ? `Memindai ${ocrProgress}%` : 'Jalankan OCR Gambar'}</span>
              </button>
            </div>

            {ocrText && (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(ocrText);
                      onNotify('success', 'Teks OCR Disalin');
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium dark:border-slate-700"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Salin Teks
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const blob = await buildDocxBlob({ title: 'Hasil OCR Gambar', body: ocrText });
                      downloadBlob(blob, 'Hasil_OCR_Gambar.docx');
                    }}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium dark:border-slate-700"
                  >
                    Ekspor ke Word (.docx)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
