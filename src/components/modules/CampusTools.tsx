import React, { useMemo, useState } from 'react';
import { Calculator, Copy, GraduationCap, Loader2, Presentation, ShieldAlert, Sparkles } from 'lucide-react';
import { runAiCampus, runAiOfficeDraft } from '../../services/aiService';
import {
  blobToBase64,
  buildDocxBlob,
  buildPptxBlob,
  buildStyledXlsxBlob,
} from '../../services/documentGenerators';
import { AiModelId, HistoryRecord } from '../../types/office';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

interface CampusToolsProps {
  preferredModel: AiModelId;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const CAMPUS_FEATURES = [
  'Kerangka Makalah',
  'Struktur Laporan Praktikum / PKL',
  'Proposal Penelitian (Bab 1–3)',
  'Rangkuman Materi Kuliah',
  'Soal Latihan & Pembahasan',
  'Penjelasan Materi Sulit',
  'Format Daftar Pustaka (Dari Sumber Asli)',
  'Periksa Konsistensi Format Penulisan',
];

export const CampusTools: React.FC<CampusToolsProps> = ({
  preferredModel,
  onRecordHistory,
  onNotify,
}) => {
  const [feature, setFeature] = useState(CAMPUS_FEATURES[0]);
  const [course, setCourse] = useState('');
  const [topic, setTopic] = useState('');
  const [citationStyle, setCitationStyle] = useState('APA 7th Edition');
  const [rawMaterial, setRawMaterial] = useState('');
  const [referencesInput, setReferencesInput] = useState('');
  const [resultText, setResultText] = useState('');
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  // Research Data Processor (Statistics Calculator)
  const [dataLabel, setDataLabel] = useState('Skor Responden');
  const [numericSeriesInput, setNumericSeriesInput] = useState('78, 82, 85, 90, 74, 88, 92, 80, 86, 84');

  const statsResult = useMemo(() => {
    const nums = numericSeriesInput
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n) && Number.isFinite(n));
    if (nums.length === 0) return null;
    const sorted = [...nums].sort((a, b) => a - b);
    const sum = nums.reduce((a, b) => a + b, 0);
    const mean = sum / nums.length;
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const variance = nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / nums.length;
    const stdDev = Math.sqrt(variance);
    return {
      n: nums.length,
      sum,
      mean,
      median,
      stdDev,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      nums,
    };
  }, [numericSeriesInput]);

  const handleRunCampusAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() && !rawMaterial.trim() && !referencesInput.trim()) {
      onNotify('error', 'Data Belum Lengkap', 'Isi topik, materi kuliah, atau daftar sumber asli Anda.');
      return;
    }
    setBusy(true);
    try {
      const res = await runAiCampus({
        feature,
        topic: topic.trim(),
        course: course.trim() || undefined,
        rawMaterial: rawMaterial.trim() || undefined,
        citationStyle,
        referencesInput: referencesInput.trim() || undefined,
        model: preferredModel,
      });
      setResultText(res.text);
      onNotify('success', 'Materi Akademik Selesai Disusun');
    } catch (err) {
      onNotify('error', 'Gagal Memproses Tugas Kampus', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportDocx = async () => {
    if (!resultText.trim()) return;
    const fileName = `Tugas_Kampus_${Date.now()}.docx`;
    const blob = await buildDocxBlob({ title: topic || feature, body: resultText });
    setOutput({ blob, fileName, mimeType: blob.type });
    onRecordHistory({
      id: `hist_${Date.now()}`,
      fileName,
      module: 'campus',
      action: feature,
      format: 'docx',
      sizeBytes: blob.size,
      createdAt: new Date().toISOString(),
      blobBase64: blob.size < 900_000 ? await blobToBase64(blob) : undefined,
      mimeType: blob.type,
    });
    onNotify('success', 'Dokumen Word Siap Diunduh');
  };

  const handleExportSlides = async () => {
    if (!resultText.trim() && !rawMaterial.trim()) return;
    setBusy(true);
    try {
      const res = await runAiOfficeDraft({
        docType: 'Presentasi Tugas Kuliah',
        details: topic || feature,
        sourceText: resultText || rawMaterial,
        target: 'pptx',
        model: preferredModel,
      });
      if (res.structured?.slides?.length) {
        const blob = await buildPptxBlob({
          deckTitle: res.structured.deckTitle || topic || 'Presentasi Kuliah',
          subtitle: course || 'Tugas Perkuliahan',
          theme: 'navy',
          slides: res.structured.slides,
        });
        const fileName = `Presentasi_Kuliah_${Date.now()}.pptx`;
        setOutput({ blob, fileName, mimeType: blob.type });
        onRecordHistory({
          id: `hist_${Date.now()}`,
          fileName,
          module: 'campus',
          action: 'Presentasi Tugas Kuliah',
          format: 'pptx',
          sizeBytes: blob.size,
          createdAt: new Date().toISOString(),
        });
        onNotify('success', 'Slide Presentasi Kuliah Siap Diunduh');
      }
    } catch (err) {
      onNotify('error', 'Gagal Membuat Slide', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportResearchTable = async () => {
    if (!statsResult) return;
    const rows: Array<Array<string | number>> = [
      ['No', dataLabel, 'Selisih dari Rata-rata'],
      ...statsResult.nums.map((v, i) => [i + 1, v, Number((v - statsResult.mean).toFixed(2))]),
      ['', '', ''],
      ['Ringkasan Statistik', 'Nilai', 'Keterangan'],
      ['Jumlah Sampel (n)', statsResult.n, 'Data valid'],
      ['Rata-rata (Mean)', Number(statsResult.mean.toFixed(2)), ''],
      ['Nilai Tengah (Median)', Number(statsResult.median.toFixed(2)), ''],
      ['Standar Deviasi', Number(statsResult.stdDev.toFixed(2)), 'Populasi'],
      ['Minimum / Maksimum', `${statsResult.min} / ${statsResult.max}`, 'Rentang data'],
    ];
    const blob = await buildStyledXlsxBlob([{ name: 'Data_Penelitian', rows }]);
    const fileName = `Tabel_Penelitian_${Date.now()}.xlsx`;
    setOutput({ blob, fileName, mimeType: blob.type });
    onRecordHistory({
      id: `hist_${Date.now()}`,
      fileName,
      module: 'campus',
      action: 'Olah Data Penelitian',
      format: 'xlsx',
      sizeBytes: blob.size,
      createdAt: new Date().toISOString(),
    });
    onNotify('success', 'Tabel Penelitian Diekspor ke Excel');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="leading-relaxed">
          <strong>Komitmen Integritas Akademik:</strong> Asisten AI dilarang mengarang sumber referensi, kutipan, atau hasil penelitian fiktif. Pastikan semua daftar pustaka dan data riset berasal dari sumber terverifikasi yang Anda masukkan.
        </p>
      </div>

      <OutputActionBar output={output} onNotify={onNotify} />

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleRunCampusAi}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Asisten Tugas Perkuliahan
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Fitur Akademik
            </label>
            <select
              value={feature}
              onChange={(e) => setFeature(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
            >
              {CAMPUS_FEATURES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Mata Kuliah / Prodi
              </label>
              <input
                type="text"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="Misal: Metodologi Penelitian"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Gaya Sitasi
              </label>
              <select
                value={citationStyle}
                onChange={(e) => setCitationStyle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="APA 7th Edition">APA 7th Edition</option>
                <option value="IEEE">IEEE</option>
                <option value="Chicago">Chicago</option>
                <option value="MLA">MLA</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Topik / Judul Tugas
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Contoh: Analisis Efektivitas Sistem Informasi Keuangan Daerah"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Materi Kuliah / Catatan / Draf yang Dicek
            </label>
            <textarea
              rows={4}
              value={rawMaterial}
              onChange={(e) => setRawMaterial(e.target.value)}
              placeholder="Tempel catatan kuliah atau draf tulisan Anda..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sumber Asli Anda (Untuk Diformat Menjadi Daftar Pustaka)
            </label>
            <textarea
              rows={3}
              value={referencesInput}
              onChange={(e) => setReferencesInput(e.target.value)}
              placeholder="Masukkan penulis, tahun, judul buku/jurnal, penerbit atau tautan jurnal asli..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 dark:bg-indigo-600"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>Proses Tugas Kampus</span>
          </button>
        </form>

        <div className="flex flex-col space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Hasil Penyusunan Akademik
            </h2>
            {resultText && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(resultText);
                    onNotify('success', 'Teks Disalin');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Salin
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportDocx()}
                  className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  Ekspor DOCX
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleExportSlides()}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  <Presentation className="h-3.5 w-3.5" />
                  Jadikan Slide PPTX
                </button>
              </div>
            )}
          </div>
          <textarea
            rows={17}
            value={resultText}
            onChange={(e) => setResultText(e.target.value)}
            placeholder="Kerangka makalah, rangkuman, soal latihan, atau daftar pustaka terverifikasi akan muncul di sini..."
            className="flex-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed dark:border-slate-800 dark:bg-slate-950"
          />
        </div>
      </div>

      {/* Research Data & Descriptive Statistics Calculator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Pengolah Data Penelitian & Tabel Statistik Deskriptif
            </h3>
          </div>
          <button
            type="button"
            disabled={!statsResult}
            onClick={() => void handleExportResearchTable()}
            className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
          >
            Ekspor Tabel Penelitian (.xlsx)
          </button>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-12">
          <div className="space-y-2 md:col-span-5">
            <input
              type="text"
              value={dataLabel}
              onChange={(e) => setDataLabel(e.target.value)}
              placeholder="Nama Variabel Data"
              className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={3}
              value={numericSeriesInput}
              onChange={(e) => setNumericSeriesInput(e.target.value)}
              placeholder="Masukkan angka dipisahkan koma atau spasi..."
              className="w-full rounded-xl border border-slate-300 p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 md:col-span-7">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[11px] text-slate-500">Sampel (n)</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">{statsResult?.n ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[11px] text-slate-500">Mean</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {statsResult ? statsResult.mean.toFixed(2) : '-'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[11px] text-slate-500">Median</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {statsResult ? statsResult.median.toFixed(2) : '-'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[11px] text-slate-500">Std. Deviasi</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {statsResult ? statsResult.stdDev.toFixed(2) : '-'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="text-[11px] text-slate-500">Min / Max</p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                {statsResult ? `${statsResult.min} / ${statsResult.max}` : '-'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
