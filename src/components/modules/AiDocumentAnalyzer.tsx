import React, { useEffect, useState } from 'react';
import { Loader2, ScanSearch, ShieldCheck, Sparkles } from 'lucide-react';
import * as mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { pdfjsLib } from '../../services/pdfSetup';
import { runAiDocumentAnalyze } from '../../services/aiService';
import {
  blobToBase64,
  buildDocxBlob,
  buildPptxBlob,
  buildStyledXlsxBlob,
} from '../../services/documentGenerators';
import { formatBytes } from '../../services/storageService';
import { AiModelId, HistoryRecord } from '../../types/office';
import { DropZone } from '../common/DropZone';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

interface AiDocumentAnalyzerProps {
  initialFile?: File | null;
  onClearInitialFile?: () => void;
  preferredModel: AiModelId;
  onOpenDrivePicker: () => void;
  driveConnected: boolean;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const QUICK_PROMPTS: Array<{
  label: string;
  instruction: string;
  format: 'text' | 'table_json' | 'slides_json';
}> = [
  { label: 'Ringkas Dokumen', instruction: 'Ringkas dokumen ini secara terstruktur menjadi poin-poin utama.', format: 'text' },
  { label: 'Buatkan Laporan', instruction: 'Buatkan laporan eksekutif yang rapi berdasarkan data dan fakta pada dokumen ini.', format: 'text' },
  { label: 'Cari Informasi Penting', instruction: 'Ekstrak seluruh tanggal, angka penting, pihak terkait, dan kesimpulan utama dari dokumen ini.', format: 'text' },
  { label: 'Temukan Inkonsistensi', instruction: 'Periksa kesalahan penulisan, data tidak konsisten, atau kejanggalan angka pada dokumen ini.', format: 'text' },
  { label: 'Analisis Data Excel', instruction: 'Analisis tren, nilai tertinggi/terendah, dan temuan utama dari data spreadsheet ini.', format: 'text' },
  { label: 'Buat Tabel (XLSX)', instruction: 'Ekstrak data penting dari dokumen ini menjadi tabel terstruktur.', format: 'table_json' },
  { label: 'Buat Presentasi (PPTX)', instruction: 'Susun materi dokumen ini menjadi presentasi profesional.', format: 'slides_json' },
];

export const AiDocumentAnalyzer: React.FC<AiDocumentAnalyzerProps> = ({
  initialFile,
  onClearInitialFile,
  preferredModel,
  onOpenDrivePicker,
  driveConnected,
  onRecordHistory,
  onNotify,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [userConsented, setUserConsented] = useState(false);
  const [instruction, setInstruction] = useState('Ringkas dokumen ini menjadi poin-poin utama.');
  const [outputFormat, setOutputFormat] = useState<'text' | 'table_json' | 'slides_json'>('text');
  const [analysisText, setAnalysisText] = useState('');
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  useEffect(() => {
    if (initialFile) {
      void loadDocumentLocally(initialFile);
      onClearInitialFile?.();
    }
  }, [initialFile]);

  const loadDocumentLocally = async (selected: File) => {
    setFile(selected);
    setExtractedText('');
    setImageDataUrl(null);
    setAnalysisText('');
    setOutput(null);
    setBusy(true);
    try {
      const lower = selected.name.toLowerCase();
      if (selected.type.startsWith('image/')) {
        const dataUrl = await blobToBase64(selected);
        setImageDataUrl(dataUrl);
      } else if (lower.endsWith('.pdf')) {
        const buffer = await selected.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
        const parts: string[] = [];
        for (let i = 1; i <= Math.min(pdf.numPages, 30); i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          parts.push(content.items.map((it) => ('str' in it ? it.str : '')).join(' '));
        }
        setExtractedText(parts.join('\n\n').trim());
      } else if (lower.endsWith('.docx')) {
        const buffer = await selected.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: buffer });
        setExtractedText(res.value.trim());
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
        const buffer = await selected.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const sheetSummaries = wb.SheetNames.map((name) => {
          const csv = XLSX.utils.sheet_to_csv(wb.Sheets[name]);
          return `=== Sheet: ${name} ===\n${csv}`;
        });
        setExtractedText(sheetSummaries.join('\n\n'));
      } else {
        const text = await selected.text();
        setExtractedText(text);
      }
      onNotify('info', 'Dokumen Dibaca Lokal', 'Tinjau isi dokumen sebelum mengirimkannya ke layanan AI.');
    } catch (err) {
      onNotify('error', 'Gagal Membaca Dokumen', err instanceof Error ? err.message : 'Format tidak didukung.');
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyze = async (customInstr?: string, customFmt?: 'text' | 'table_json' | 'slides_json') => {
    if (!file) return;
    if (!userConsented) {
      onNotify(
        'error',
        'Persetujuan Privasi Diperlukan',
        'Centang persetujuan terlebih dahulu sebelum mengirim isi dokumen pribadi ke layanan AI.'
      );
      return;
    }

    const activeInstr = customInstr || instruction;
    const activeFmt = customFmt || outputFormat;
    setBusy(true);
    setOutput(null);

    try {
      const res = await runAiDocumentAnalyze({
        userConsented: true,
        instruction: activeInstr,
        fileName: file.name,
        extractedText: extractedText || undefined,
        imageBase64: imageDataUrl || undefined,
        imageMimeType: file.type || undefined,
        outputFormat: activeFmt,
        model: preferredModel,
      });

      if (activeFmt === 'table_json' && res.structured) {
        const { summary, headers, rows } = res.structured as {
          summary: string;
          headers: string[];
          rows: string[][];
        };
        setAnalysisText(`${summary}\n\nKolom: ${headers.join(' | ')}\nTotal baris diekstrak: ${rows.length}`);
        const blob = await buildStyledXlsxBlob([{ name: 'Ekstrak_AI', rows: [headers, ...rows] }]);
        const fileName = `${file.name.replace(/\.[^.]+$/, '')}_tabel_ai.xlsx`;
        setOutput({ blob, fileName, mimeType: blob.type, summary: `${rows.length} baris` });
        onRecordHistory({
          id: `hist_${Date.now()}`,
          fileName,
          module: 'ai-analyzer',
          action: 'Ekstrak Tabel dari Dokumen',
          format: 'xlsx',
          sizeBytes: blob.size,
          createdAt: new Date().toISOString(),
        });
      } else if (activeFmt === 'slides_json' && res.structured) {
        const { deckTitle, subtitle, slides } = res.structured as {
          deckTitle: string;
          subtitle?: string;
          slides: Array<{ title: string; bullets: string[]; notes?: string }>;
        };
        setAnalysisText(
          slides.map((s, i) => `${i + 1}. ${s.title}\n${s.bullets.map((b) => `- ${b}`).join('\n')}`).join('\n\n')
        );
        const blob = await buildPptxBlob({ deckTitle, subtitle, theme: 'navy', slides });
        const fileName = `${file.name.replace(/\.[^.]+$/, '')}_slide_ai.pptx`;
        setOutput({ blob, fileName, mimeType: blob.type, summary: `${slides.length + 1} slide` });
        onRecordHistory({
          id: `hist_${Date.now()}`,
          fileName,
          module: 'ai-analyzer',
          action: 'Buat Presentasi dari Dokumen',
          format: 'pptx',
          sizeBytes: blob.size,
          createdAt: new Date().toISOString(),
        });
      } else if (res.text) {
        setAnalysisText(res.text);
        const blob = await buildDocxBlob({ title: `Analisis: ${file.name}`, body: res.text });
        const fileName = `${file.name.replace(/\.[^.]+$/, '')}_analisis.docx`;
        setOutput({ blob, fileName, mimeType: blob.type });
        onRecordHistory({
          id: `hist_${Date.now()}`,
          fileName,
          module: 'ai-analyzer',
          action: 'Analisis Dokumen AI',
          format: 'docx',
          sizeBytes: blob.size,
          createdAt: new Date().toISOString(),
        });
      }

      onNotify('success', 'Analisis Dokumen Selesai');
    } catch (err) {
      onNotify('error', 'Analisis Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <OutputActionBar output={output} onNotify={onNotify} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <ScanSearch className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Unggah Dokumen untuk Dianalisis
            </h2>
          </div>

          <DropZone
            accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.jpg,.jpeg,.png"
            title="Unggah PDF, Word, Excel, CSV, TXT, atau Gambar"
            subtitle="Isi dokumen diekstrak secara lokal terlebih dahulu sebelum Anda menyetujui analisis AI"
            onFilesSelected={(files) => files[0] && void loadDocumentLocally(files[0])}
            onOpenDrivePicker={onOpenDrivePicker}
            driveConnected={driveConnected}
          />

          {file && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {file.name} · {formatBytes(file.size)}
              </p>
              {imageDataUrl ? (
                <img src={imageDataUrl} alt={file.name} className="max-h-40 rounded object-contain" />
              ) : (
                <pre className="max-h-36 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  {extractedText.slice(0, 1200) || '(Tidak ada teks terbaca)'}
                </pre>
              )}
            </div>
          )}

          {/* Mandatory privacy consent */}
          <label className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs text-slate-800 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-slate-200">
            <input
              type="checkbox"
              checked={userConsented}
              onChange={(e) => setUserConsented(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              Saya menyetujui pengiriman teks/gambar dokumen di atas ke layanan AI Gemini untuk dianalisis sesuai instruksi saya.
            </span>
          </label>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Aksi Cepat Analisis Dokumen
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  disabled={!file || busy}
                  onClick={() => {
                    setInstruction(q.instruction);
                    setOutputFormat(q.format);
                    void handleAnalyze(q.instruction, q.format);
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-500 hover:bg-indigo-50/50 disabled:opacity-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Tulis instruksi analisis khusus..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value as typeof outputFormat)}
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="text">Teks & Word</option>
              <option value="table_json">Tabel Excel</option>
              <option value="slides_json">Slide PPTX</option>
            </select>
            <button
              type="button"
              disabled={!file || busy}
              onClick={() => void handleAnalyze()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>Analisis</span>
            </button>
          </div>

          <textarea
            rows={14}
            value={analysisText}
            onChange={(e) => setAnalysisText(e.target.value)}
            placeholder="Hasil analisis AI berbasis isi dokumen Anda akan muncul di sini..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed dark:border-slate-800 dark:bg-slate-950"
          />
        </div>
      </div>
    </div>
  );
};
