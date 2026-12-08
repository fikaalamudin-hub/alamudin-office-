import React, { useState } from 'react';
import { Loader2, Plus, Presentation, Sparkles, Trash2 } from 'lucide-react';
import { pdfjsLib } from '../../services/pdfSetup';
import { runAiOfficeDraft } from '../../services/aiService';
import {
  blobToBase64,
  buildPptxBlob,
  buildSlidesPdfBlob,
  SlideDefinition,
} from '../../services/documentGenerators';
import { AiModelId, HistoryRecord } from '../../types/office';
import { DropZone } from '../common/DropZone';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

interface PowerPointToolsProps {
  preferredModel: AiModelId;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const PowerPointTools: React.FC<PowerPointToolsProps> = ({
  preferredModel,
  onRecordHistory,
  onNotify,
}) => {
  const [deckTitle, setDeckTitle] = useState('Presentasi Evaluasi Kinerja & Rencana Kerja');
  const [subtitle, setSubtitle] = useState('Disusun melalui ALAMUDIN APSS OFFICE');
  const [theme, setTheme] = useState<'navy' | 'clean' | 'slate' | 'blue'>('navy');
  const [slides, setSlides] = useState<SlideDefinition[]>([
    {
      title: 'Ringkasan Eksekutif',
      bullets: [
        'Digitalisasi alur administrasi dan pelaporan dokumen terpadu.',
        'Standarisasi format laporan keuangan, surat resmi, dan arsip.',
        'Peningkatan kecepatan penyelesaian tugas rutin hingga lebih efisien.',
      ],
      layout: 'bullets',
    },
    {
      title: 'Rencana Tindak Lanjut',
      bullets: [
        'Minggu 1: Konsolidasi template surat dan spreadsheet laporan.',
        'Minggu 2: Uji coba alur arsip lokal dan pencadangan Google Drive.',
        'Minggu 3: Evaluasi hasil dan penyempurnaan prosedur.',
        'Minggu 4: Pelaporan final ke pimpinan.',
      ],
      layout: 'two-column',
    },
  ]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [materialText, setMaterialText] = useState('');
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  const activeSlide = slides[activeIdx] ?? slides[0];

  const handleGenerateFromMaterial = async () => {
    if (!materialText.trim()) {
      onNotify('error', 'Materi Kosong', 'Masukkan teks materi atau unggah file PDF terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      const res = await runAiOfficeDraft({
        docType: 'Presentasi Profesional',
        details: deckTitle,
        sourceText: materialText,
        target: 'pptx',
        model: preferredModel,
      });
      if (res.structured?.slides?.length) {
        setDeckTitle(res.structured.deckTitle || deckTitle);
        setSubtitle(res.structured.subtitle || subtitle);
        setSlides(
          res.structured.slides.map((s) => ({
            title: s.title,
            bullets: s.bullets,
            notes: s.notes,
            layout: s.bullets.length > 4 ? 'two-column' : 'bullets',
          }))
        );
        setActiveIdx(0);
        onNotify('success', 'Slide Berhasil Disusun AI', `${res.structured.slides.length} slide siap disunting.`);
      }
    } catch (err) {
      onNotify('error', 'Gagal Menyusun Slide', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handlePdfUploadForSlides = async (file: File) => {
    setBusy(true);
    try {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const texts: string[] = [];
      for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        texts.push(content.items.map((it) => ('str' in it ? it.str : '')).join(' '));
      }
      setMaterialText(texts.join('\n\n'));
      setDeckTitle(file.name.replace(/\.pdf$/i, ''));
      onNotify('success', 'Teks PDF Dimuat', 'Klik "Ubah Materi Jadi Slide" untuk membuat presentasi otomatis.');
    } catch (err) {
      onNotify('error', 'Gagal Membaca PDF', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format: 'pptx' | 'pdf') => {
    setBusy(true);
    try {
      const safeName = (deckTitle || 'Presentasi').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
      const fileName = `${safeName}.${format}`;
      const blob =
        format === 'pptx'
          ? await buildPptxBlob({ deckTitle, subtitle, theme, slides })
          : buildSlidesPdfBlob({ deckTitle, subtitle, slides });

      setOutput({ blob, fileName, mimeType: blob.type, summary: `${slides.length + 1} slide` });
      onRecordHistory({
        id: `hist_${Date.now()}`,
        fileName,
        module: 'powerpoint',
        action: `Ekspor Presentasi ${format.toUpperCase()}`,
        format,
        sizeBytes: blob.size,
        createdAt: new Date().toISOString(),
        blobBase64: blob.size < 900_000 ? await blobToBase64(blob) : undefined,
        mimeType: blob.type,
      });
      onNotify('success', `File ${format.toUpperCase()} Siap Diunduh`);
    } catch (err) {
      onNotify('error', 'Ekspor Presentasi Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <OutputActionBar output={output} onNotify={onNotify} />

      {/* Generator from Material / PDF */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Ubah Materi atau PDF Jadi Slide
          </h2>
          <DropZone
            accept=".pdf"
            title="Unggah PDF Sumber Presentasi (Opsional)"
            subtitle="Teks PDF diekstrak secara lokal untuk diringkas menjadi slide"
            onFilesSelected={(files) => files[0] && void handlePdfUploadForSlides(files[0])}
          />
          <textarea
            rows={4}
            value={materialText}
            onChange={(e) => setMaterialText(e.target.value)}
            placeholder="Atau tempel catatan/materi kuliah/laporan di sini..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGenerateFromMaterial()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 dark:bg-indigo-600"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span>Ubah Materi Jadi Slide Otomatis</span>
          </button>
        </div>

        {/* Slide Deck Settings & Live Preview */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Judul Presentasi (Cover)
              </label>
              <input
                type="text"
                value={deckTitle}
                onChange={(e) => setDeckTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Tema Slide
              </label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as typeof theme)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="navy">Navy Executive</option>
                <option value="clean">Minimal Putih</option>
                <option value="slate">Slate Akademik</option>
                <option value="blue">Biru Modern</option>
              </select>
            </div>
          </div>

          {/* 16:9 Live Preview */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-700">
            <div className="bg-indigo-600 px-5 py-3 text-white">
              <p className="font-display text-sm font-bold">
                {activeIdx + 1}. {activeSlide?.title}
              </p>
            </div>
            <div
              className={`min-h-[180px] p-5 text-xs text-slate-800 ${
                activeSlide?.layout === 'two-column' ? 'grid grid-cols-2 gap-4' : 'space-y-2'
              }`}
            >
              {(activeSlide?.bullets ?? []).map((b, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                  <p className="leading-relaxed">{b}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500 tabular-nums">
              Total {slides.length + 1} slide (termasuk sampul)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExport('pptx')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
              >
                <Presentation className="h-4 w-4" />
                <span>Ekspor PPTX</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExport('pdf')}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Ekspor PDF
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Slide List & Editor */}
      <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-5 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-2 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">Daftar Slide</h3>
            <button
              type="button"
              onClick={() => {
                const next = [...slides, { title: `Slide Baru ${slides.length + 1}`, bullets: ['Poin utama 1', 'Poin utama 2'], layout: 'bullets' as const }];
                setSlides(next);
                setActiveIdx(next.length - 1);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Slide
            </button>
          </div>
          <div className="space-y-1.5">
            {slides.map((s, idx) => (
              <div
                key={idx}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  idx === activeIdx
                    ? 'border-indigo-600 bg-indigo-50/70 font-semibold text-slate-900 dark:border-indigo-500 dark:bg-indigo-950/30 dark:text-slate-100'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className="min-w-0 flex-1 truncate text-left"
                >
                  {idx + 1}. {s.title}
                </button>
                {slides.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = slides.filter((_, i) => i !== idx);
                      setSlides(next);
                      setActiveIdx(Math.max(0, Math.min(activeIdx, next.length - 1)));
                    }}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 lg:col-span-8">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Judul Slide
              </label>
              <input
                type="text"
                value={activeSlide?.title ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setSlides((prev) => prev.map((s, i) => (i === activeIdx ? { ...s, title: val } : s)));
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tata Letak
              </label>
              <select
                value={activeSlide?.layout ?? 'bullets'}
                onChange={(e) => {
                  const val = e.target.value as 'bullets' | 'two-column';
                  setSlides((prev) => prev.map((s, i) => (i === activeIdx ? { ...s, layout: val } : s)));
                }}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="bullets">1 Kolom Poin</option>
                <option value="two-column">2 Kolom Sejajar</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Poin Isi Slide (Satu poin per baris)
            </label>
            <textarea
              rows={6}
              value={(activeSlide?.bullets ?? []).join('\n')}
              onChange={(e) => {
                const bullets = e.target.value.split(/\r?\n/);
                setSlides((prev) => prev.map((s, i) => (i === activeIdx ? { ...s, bullets } : s)));
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
