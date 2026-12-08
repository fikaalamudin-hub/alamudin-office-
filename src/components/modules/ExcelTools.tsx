import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calculator,
  FilePlus,
  Filter,
  GitMerge,
  Loader2,
  Plus,
  Sparkles,
  Split,
  Trash2,
  Wand2,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { pdfjsLib } from '../../services/pdfSetup';
import { runAiExcelFormula } from '../../services/aiService';
import {
  blobToBase64,
  buildStyledXlsxBlob,
  buildTextPdfBlob,
} from '../../services/documentGenerators';
import { AiModelId, HistoryRecord } from '../../types/office';
import { DropZone } from '../common/DropZone';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

interface SheetModel {
  name: string;
  rows: string[][];
}

interface ExcelToolsProps {
  initialFile?: File | null;
  onClearInitialFile?: () => void;
  preferredModel: AiModelId;
  onOpenDrivePicker: () => void;
  driveConnected: boolean;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const DEFAULT_SHEET: SheetModel = {
  name: 'Data_Utama',
  rows: [
    ['Tanggal', 'Keterangan', 'Kategori', 'Pemasukan', 'Pengeluaran'],
    ['2026-12-01', 'Saldo Awal Kas', 'Kas', '10000000', '0'],
    ['2026-12-02', 'Pembelian ATK Kantor', 'Operasional', '0', '450000'],
    ['2026-12-03', 'Pembayaran Jasa Administrasi', 'Pendapatan', '2500000', '0'],
    ['2026-12-03', 'Biaya Internet & Listrik', 'Operasional', '0', '850000'],
  ],
};

export const ExcelTools: React.FC<ExcelToolsProps> = ({
  initialFile,
  onClearInitialFile,
  preferredModel,
  onOpenDrivePicker,
  driveConnected,
  onRecordHistory,
  onNotify,
}) => {
  const [sheets, setSheets] = useState<SheetModel[]>([DEFAULT_SHEET]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [workbookName, setWorkbookName] = useState('Rekap_Data_Alamudin');
  const [filterQuery, setFilterQuery] = useState('');
  const [selectedColIdx, setSelectedColIdx] = useState(3);
  const [categoryColIdx, setCategoryColIdx] = useState(2);
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  // AI Formula state
  const [formulaQuestion, setFormulaQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [formulaResult, setFormulaResult] = useState<{
    formula: string;
    formulaIndonesia: string;
    explanation: string;
    exampleResult?: string;
  } | null>(null);

  const activeSheet = sheets[activeSheetIdx] ?? sheets[0];

  useEffect(() => {
    if (initialFile) {
      void handleImportFiles([initialFile]);
      onClearInitialFile?.();
    }
  }, [initialFile]);

  const loadWorkbookFromFile = async (file: File): Promise<SheetModel[]> => {
    if (file.name.toLowerCase().endsWith('.pdf')) {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const outSheets: SheetModel[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const lineMap = new Map<number, Array<{ x: number; text: string }>>();
        for (const item of content.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const yKey = Math.round(item.transform[5] / 6) * 6;
          const bucket = lineMap.get(yKey) ?? [];
          bucket.push({ x: item.transform[4], text: item.str.trim() });
          lineMap.set(yKey, bucket);
        }
        const rows = Array.from(lineMap.entries())
          .sort((a, b) => b[0] - a[0])
          .map(([, cells]) => cells.sort((a, b) => a.x - b.x).map((c) => c.text));
        if (rows.length > 0) {
          outSheets.push({ name: `PDF_Hal_${i}`, rows });
        }
      }
      return outSheets.length ? outSheets : [{ name: 'PDF_Data', rows: [['Tidak ada teks tabel ditemukan']] }];
    }

    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    return wb.SheetNames.map((name) => {
      const ws = wb.Sheets[name];
      const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
      const rows = raw.map((r) => r.map((cell) => String(cell ?? '')));
      return { name, rows: rows.length ? rows : [['Kolom 1']] };
    });
  };

  const handleImportFiles = async (files: File[], mergeIntoCurrent = false) => {
    setBusy(true);
    try {
      const loadedSheets: SheetModel[] = [];
      for (const f of files) {
        const parsed = await loadWorkbookFromFile(f);
        loadedSheets.push(...parsed);
      }
      if (mergeIntoCurrent) {
        setSheets((prev) => [...prev, ...loadedSheets]);
        onNotify('success', 'Sheet Berhasil Ditambahkan', `${loadedSheets.length} sheet digabungkan ke workbook.`);
      } else {
        setSheets(loadedSheets);
        setActiveSheetIdx(0);
        setWorkbookName(files[0].name.replace(/\.(xlsx|xls|csv|pdf)$/i, ''));
        onNotify('success', 'File Berhasil Dimuat', `${loadedSheets.length} sheet siap diolah.`);
      }
    } catch (err) {
      onNotify('error', 'Gagal Membaca File', err instanceof Error ? err.message : 'Format file tidak valid.');
    } finally {
      setBusy(false);
    }
  };

  const updateActiveRows = (updater: (rows: string[][]) => string[][]) => {
    setSheets((prev) =>
      prev.map((s, idx) => (idx === activeSheetIdx ? { ...s, rows: updater(s.rows) } : s))
    );
  };

  // --- DATA PROCESSING OPERATIONS ---
  const handleRemoveDuplicates = () => {
    const header = activeSheet.rows[0] ?? [];
    const body = activeSheet.rows.slice(1);
    const seen = new Set<string>();
    const unique: string[][] = [];
    for (const row of body) {
      const key = row.map((c) => c.trim().toLowerCase()).join('|');
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(row);
      }
    }
    const removed = body.length - unique.length;
    updateActiveRows(() => [header, ...unique]);
    onNotify('success', 'Duplikat Dibersihkan', `${removed} baris duplikat dihapus.`);
  };

  const handleCleanWhitespace = () => {
    const header = activeSheet.rows[0] ?? [];
    const cleaned = activeSheet.rows
      .slice(1)
      .filter((r) => r.some((cell) => cell.trim() !== ''))
      .map((r) => r.map((cell) => cell.replace(/\s+/g, ' ').trim()));
    updateActiveRows(() => [header, ...cleaned]);
    onNotify('success', 'Data Dirapikan', 'Spasi berlebih dan baris kosong berhasil dibersihkan.');
  };

  const handleSortByColumn = (ascending: boolean) => {
    const header = activeSheet.rows[0] ?? [];
    const body = [...activeSheet.rows.slice(1)];
    body.sort((a, b) => {
      const va = a[selectedColIdx] ?? '';
      const vb = b[selectedColIdx] ?? '';
      const na = Number(va.replace(/[^0-9.-]/g, ''));
      const nb = Number(vb.replace(/[^0-9.-]/g, ''));
      if (!Number.isNaN(na) && !Number.isNaN(nb) && va !== '' && vb !== '') {
        return ascending ? na - nb : nb - na;
      }
      return ascending ? va.localeCompare(vb, 'id') : vb.localeCompare(va, 'id');
    });
    updateActiveRows(() => [header, ...body]);
    onNotify('success', `Data Diurutkan ${ascending ? 'A-Z / Terkecil' : 'Z-A / Terbesar'}`);
  };

  const handleFormatColumnAsCurrency = () => {
    const header = activeSheet.rows[0] ?? [];
    const body = activeSheet.rows.slice(1).map((row) => {
      const next = [...row];
      const raw = next[selectedColIdx] ?? '';
      const num = Number(raw.replace(/[^0-9.-]/g, ''));
      if (!Number.isNaN(num) && raw.trim() !== '') {
        next[selectedColIdx] = new Intl.NumberFormat('id-ID').format(num);
      }
      return next;
    });
    updateActiveRows(() => [header, ...body]);
    onNotify('success', 'Format Angka Diterapkan', `Kolom "${header[selectedColIdx] ?? ''}" diformat ke ribuan Indonesia.`);
  };

  const handleFormatDates = () => {
    const header = activeSheet.rows[0] ?? [];
    const body = activeSheet.rows.slice(1).map((row) => {
      const next = [...row];
      const raw = next[selectedColIdx] ?? '';
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime()) && raw.length >= 6) {
        next[selectedColIdx] = d.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });
      }
      return next;
    });
    updateActiveRows(() => [header, ...body]);
    onNotify('success', 'Format Tanggal Diterapkan', 'Format DD/MM/YYYY diterapkan pada kolom terpilih.');
  };

  const handleAddRunningBalance = () => {
    const header = activeSheet.rows[0] ?? [];
    const inIdx = header.findIndex((h) => /masuk|debit|income|terima/i.test(h));
    const outIdx = header.findIndex((h) => /keluar|kredit|expense|biaya/i.test(h));
    const targetIn = inIdx >= 0 ? inIdx : selectedColIdx;
    let balance = 0;

    const nextHeader = [...header, 'Saldo'];
    const nextBody = activeSheet.rows.slice(1).map((row) => {
      const parseNum = (v?: string) => {
        if (!v) return 0;
        const clean = v.replace(/\./g, '').replace(/,/g, '.').replace(/[^0-9.-]/g, '');
        const n = Number(clean);
        return Number.isNaN(n) ? 0 : n;
      };
      const plus = parseNum(row[targetIn]);
      const minus = outIdx >= 0 ? parseNum(row[outIdx]) : 0;
      balance += plus - minus;
      return [...row, String(balance)];
    });

    updateActiveRows(() => [nextHeader, ...nextBody]);
    onNotify('success', 'Kolom Saldo Otomatis Ditambahkan');
  };

  const handleMergeAllSheets = () => {
    if (sheets.length < 2) {
      onNotify('info', 'Hanya Ada 1 Sheet', 'Impor atau tambahkan sheet lain terlebih dahulu untuk digabungkan.');
      return;
    }
    const baseHeader = sheets[0].rows[0] ?? [];
    const combinedRows: string[][] = [baseHeader];
    for (const s of sheets) {
      combinedRows.push(...s.rows.slice(1));
    }
    setSheets((prev) => [...prev, { name: 'Gabungan_Semua', rows: combinedRows }]);
    setActiveSheetIdx(sheets.length);
    onNotify('success', 'Semua Sheet Digabungkan', `${combinedRows.length - 1} baris digabungkan ke sheet "Gabungan_Semua".`);
  };

  const handleSplitByCategory = () => {
    const header = activeSheet.rows[0] ?? [];
    const groups = new Map<string, string[][]>();
    for (const row of activeSheet.rows.slice(1)) {
      const cat = (row[categoryColIdx] || 'Lainnya').trim() || 'Lainnya';
      const bucket = groups.get(cat) ?? [];
      bucket.push(row);
      groups.set(cat, bucket);
    }
    const newSheets: SheetModel[] = Array.from(groups.entries()).map(([cat, rows]) => ({
      name: cat.slice(0, 28),
      rows: [header, ...rows],
    }));
    setSheets((prev) => [...prev, ...newSheets]);
    onNotify('success', 'Data Dipisahkan per Kategori', `${newSheets.length} sheet kategori baru dibuat.`);
  };

  // --- NUMERIC SUMMARY & CHART ---
  const numericMetrics = useMemo(() => {
    const header = activeSheet.rows[0] ?? [];
    const values = activeSheet.rows.slice(1).map((r) => {
      const raw = r[selectedColIdx] ?? '';
      const normalized = raw.includes('.') && !raw.includes(',') && /\.\d{3}/.test(raw)
        ? raw.replace(/\./g, '')
        : raw.replace(/,/g, '');
      const n = Number(normalized.replace(/[^0-9.-]/g, ''));
      return Number.isNaN(n) ? 0 : n;
    });
    const total = values.reduce((a, b) => a + b, 0);
    const avg = values.length ? total / values.length : 0;
    const max = values.length ? Math.max(...values, 1) : 1;
    const chartPoints = activeSheet.rows.slice(1, 13).map((r, i) => ({
      label: (r[0] || `B${i + 1}`).slice(0, 12),
      value: values[i] ?? 0,
      pct: total > 0 ? ((values[i] ?? 0) / total) * 100 : 0,
    }));
    return {
      colName: header[selectedColIdx] || `Kolom ${selectedColIdx + 1}`,
      count: values.length,
      total,
      avg,
      max,
      chartPoints,
    };
  }, [activeSheet, selectedColIdx]);

  const filteredRowIndices = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return activeSheet.rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row, idx }) => {
        if (idx === 0) return false;
        if (!q) return true;
        return row.some((c) => c.toLowerCase().includes(q));
      });
  }, [activeSheet.rows, filterQuery]);

  // --- EXPORT ---
  const handleExport = async (format: 'xlsx' | 'csv' | 'pdf') => {
    setBusy(true);
    try {
      let blob: Blob;
      const fileName = `${workbookName}.${format}`;

      if (format === 'xlsx') {
        blob = await buildStyledXlsxBlob(sheets);
      } else if (format === 'csv') {
        const csv = activeSheet.rows
          .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
          .join('\n');
        blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      } else {
        blob = buildTextPdfBlob({
          title: `${workbookName} — ${activeSheet.name}`,
          body: `Total baris data: ${activeSheet.rows.length - 1}\nDiekspor dari ALAMUDIN APSS OFFICE.`,
          tableData: activeSheet.rows.slice(0, 45),
        });
      }

      setOutput({ blob, fileName, mimeType: blob.type, summary: `${sheets.length} sheet` });
      onRecordHistory({
        id: `hist_${Date.now()}`,
        fileName,
        module: 'excel',
        action: `Ekspor ${format.toUpperCase()}`,
        format,
        sizeBytes: blob.size,
        createdAt: new Date().toISOString(),
        blobBase64: blob.size < 900_000 ? await blobToBase64(blob) : undefined,
        mimeType: blob.type,
      });
      onNotify('success', `Ekspor ${format.toUpperCase()} Berhasil`);
    } catch (err) {
      onNotify('error', 'Ekspor Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  // --- AI FORMULA ASSISTANT ---
  const handleAskFormulaAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formulaQuestion.trim()) return;
    setAiLoading(true);
    try {
      const res = await runAiExcelFormula({
        question: formulaQuestion.trim(),
        columns: activeSheet.rows[0] ?? [],
        sampleRows: activeSheet.rows.slice(1, 5),
        model: preferredModel,
      });
      setFormulaResult(res.result);
    } catch (err) {
      onNotify('error', 'Asisten Rumus AI Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setAiLoading(false);
    }
  };

  const headers = activeSheet.rows[0] ?? [];

  return (
    <div className="space-y-6">
      <OutputActionBar output={output} onNotify={onNotify} />

      {/* Top Action & Upload Bar */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <DropZone
            accept=".xlsx,.xls,.csv,.pdf"
            multiple
            title="Impor File Excel, CSV, atau Tabel PDF"
            subtitle="Unggah 1 atau beberapa file sekaligus untuk diolah atau digabungkan"
            onFilesSelected={(files) => void handleImportFiles(files, false)}
            onOpenDrivePicker={onOpenDrivePicker}
            driveConnected={driveConnected}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Plus className="h-3.5 w-3.5" />
              Gabung File Excel Lain ke Workbook
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) void handleImportFiles(Array.from(e.target.files), true);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setSheets([{ name: 'Sheet_Baru', rows: [['Kolom A', 'Kolom B', 'Kolom C'], ['', '', '']] }]);
                setActiveSheetIdx(0);
                setWorkbookName('Dokumen_Excel_Baru');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FilePlus className="h-3.5 w-3.5" />
              Buat Excel Baru
            </button>
          </div>
        </div>

        {/* AI Formula Assistant Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Asisten Rumus Excel Berbasis AI
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Jelaskan perhitungan yang Anda butuhkan (misal: &quot;Hitung total pengeluaran kategori Operasional&quot; atau &quot;Jelaskan rumus VLOOKUP&quot;).
          </p>
          <form onSubmit={handleAskFormulaAi} className="mt-3 flex gap-2">
            <input
              type="text"
              value={formulaQuestion}
              onChange={(e) => setFormulaQuestion(e.target.value)}
              placeholder="Tulis kebutuhan rumus Excel Anda..."
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 dark:bg-indigo-600 whitespace-nowrap"
            >
              {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
              <span>Buat Rumus</span>
            </button>
          </form>

          {formulaResult && (
            <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <code className="rounded bg-white px-2 py-1 font-mono font-semibold text-indigo-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-indigo-300 dark:ring-slate-700">
                  {formulaResult.formula}
                </code>
                <span className="font-mono text-[11px] text-slate-500">
                  Regional ID: {formulaResult.formulaIndonesia}
                </span>
              </div>
              <p className="leading-relaxed text-slate-700 dark:text-slate-300">{formulaResult.explanation}</p>
            </div>
          )}
        </div>
      </div>

      {/* Processing Toolbar */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={workbookName}
              onChange={(e) => setWorkbookName(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="flex flex-wrap gap-1">
              {sheets.map((s, idx) => (
                <button
                  key={`${s.name}_${idx}`}
                  type="button"
                  onClick={() => setActiveSheetIdx(idx)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    idx === activeSheetIdx
                      ? 'bg-indigo-600 text-white dark:bg-indigo-600'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExport('xlsx')}
              className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 whitespace-nowrap"
            >
              Ekspor XLSX
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExport('csv')}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              Ekspor CSV
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExport('pdf')}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              Ekspor PDF
            </button>
          </div>
        </div>

        {/* Data Transformation Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Kolom Target:</span>
            <select
              value={selectedColIdx}
              onChange={(e) => setSelectedColIdx(Number(e.target.value))}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {headers.map((h, i) => (
                <option key={i} value={i}>
                  {h || `Kolom ${i + 1}`}
                </option>
              ))}
            </select>
          </div>

          <button type="button" onClick={() => handleSortByColumn(true)} className="rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            Urutkan A-Z / Naik
          </button>
          <button type="button" onClick={() => handleSortByColumn(false)} className="rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            Urutkan Z-A / Turun
          </button>
          <button type="button" onClick={handleRemoveDuplicates} className="rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            Hapus Duplikat
          </button>
          <button type="button" onClick={handleCleanWhitespace} className="rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            Rapikan Data
          </button>
          <button type="button" onClick={handleFormatColumnAsCurrency} className="rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            Format Angka
          </button>
          <button type="button" onClick={handleFormatDates} className="rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            Format Tanggal
          </button>
          <button type="button" onClick={handleAddRunningBalance} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <Calculator className="h-3.5 w-3.5 text-indigo-600" />
            Hitung Saldo Otomatis
          </button>
          <button type="button" onClick={handleMergeAllSheets} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <GitMerge className="h-3.5 w-3.5" />
            Gabung Semua Sheet
          </button>

          <div className="flex items-center gap-1">
            <select
              value={categoryColIdx}
              onChange={(e) => setCategoryColIdx(Number(e.target.value))}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {headers.map((h, i) => (
                <option key={i} value={i}>
                  Kat: {h || `Kolom ${i + 1}`}
                </option>
              ))}
            </select>
            <button type="button" onClick={handleSplitByCategory} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
              <Split className="h-3.5 w-3.5" />
              Pisah Kategori
            </button>
          </div>
        </div>

        {/* Live Filter + Row/Col Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-64">
            <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter isi tabel..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => updateActiveRows((rows) => [...rows, new Array(headers.length).fill('')])}
              className="rounded-md border border-slate-300 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              + Tambah Baris
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveRows((rows) =>
                  rows.map((r, i) => [...r, i === 0 ? `Kolom ${r.length + 1}` : ''])
                )
              }
              className="rounded-md border border-slate-300 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              + Tambah Kolom
            </button>
          </div>
        </div>

        {/* Editable Data Grid */}
        <div className="max-h-[380px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 bg-indigo-600 text-white">
              <tr>
                <th className="w-10 border-r border-slate-700 px-2 py-2 text-center font-mono">#</th>
                {headers.map((h, cIdx) => (
                  <th key={cIdx} className="min-w-[130px] border-r border-slate-700 px-2 py-1.5 text-left">
                    <input
                      type="text"
                      value={h}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateActiveRows((rows) =>
                          rows.map((r, rI) =>
                            rI === 0 ? r.map((c, cI) => (cI === cIdx ? val : c)) : r
                          )
                        );
                      }}
                      className="w-full bg-transparent font-semibold text-white focus:outline-none"
                    />
                  </th>
                ))}
                <th className="w-10 px-2 py-2 text-center">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRowIndices.map(({ row, idx }) => (
                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="border-r border-slate-200 px-2 py-1.5 text-center font-mono text-slate-400 tabular-nums dark:border-slate-800">
                    {idx}
                  </td>
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="border-r border-slate-200 p-0 dark:border-slate-800">
                      <input
                        type="text"
                        value={row[cIdx] ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateActiveRows((rows) =>
                            rows.map((r, rI) =>
                              rI === idx ? r.map((c, cI) => (cI === cIdx ? val : c)) : r
                            )
                          );
                        }}
                        className="w-full bg-transparent px-2.5 py-1.5 font-mono text-slate-800 focus:bg-indigo-50/50 focus:outline-none dark:text-slate-200 dark:focus:bg-indigo-950/30"
                      />
                    </td>
                  ))}
                  <td className="px-2 py-1 text-center">
                    <button
                      type="button"
                      onClick={() => updateActiveRows((rows) => rows.filter((_, rI) => rI !== idx))}
                      className="rounded p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Auto Recap & Bar Chart */}
        <div className="grid gap-6 border-t border-slate-200 pt-5 lg:grid-cols-12 dark:border-slate-800">
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Rekapitulasi Kolom: {numericMetrics.colName}
              </h3>
            </div>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex justify-between">
                <span className="text-slate-500">Jumlah Baris</span>
                <span className="font-mono font-semibold tabular-nums">{numericMetrics.count}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total (SUM)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {new Intl.NumberFormat('id-ID').format(numericMetrics.total)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Rata-rata (AVERAGE)</span>
                <span className="font-mono font-semibold tabular-nums">
                  {new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(numericMetrics.avg)}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Visualisasi Grafik & Persentase Kontribusi (Maks. 12 Baris Pertama)
            </p>
            <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              {numericMetrics.chartPoints.map((pt, i) => (
                <div key={i} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                  <span className="col-span-3 truncate font-medium text-slate-600 dark:text-slate-400">
                    {pt.label}
                  </span>
                  <div className="col-span-6 h-3 overflow-hidden rounded-sm bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full bg-indigo-600 dark:bg-indigo-500"
                      style={{ width: `${Math.min(100, Math.max(2, (pt.value / numericMetrics.max) * 100))}%` }}
                    />
                  </div>
                  <span className="col-span-3 text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    {new Intl.NumberFormat('id-ID').format(pt.value)} ({pt.pct.toFixed(1)}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
