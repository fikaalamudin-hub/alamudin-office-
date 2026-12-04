import React, { useEffect, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eraser,
  FileDown,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  PenTool,
  RotateCw,
  ScanText,
  Scissors,
  Sliders,
  Trash2,
  Unlock,
} from 'lucide-react';
import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import Tesseract from 'tesseract.js';
import { pdfjsLib } from '../../services/pdfSetup';
import {
  blobToBase64,
  buildDocxBlob,
  buildStyledXlsxBlob,
  downloadBlob,
} from '../../services/documentGenerators';
import { formatBytes } from '../../services/storageService';
import { HistoryRecord } from '../../types/office';
import { DropZone } from '../common/DropZone';
import { OutputActionBar, ProcessedOutput } from '../common/OutputActionBar';

type PdfTab = 'merge' | 'pages' | 'compress-lock' | 'annotate' | 'convert' | 'ocr';

interface PdfPageThumb {
  originalIndex: number; // 0-based
  dataUrl: string;
  rotation: number; // 0, 90, 180, 270
  selected: boolean;
}

interface PdfToolCenterProps {
  initialFile?: File | null;
  onClearInitialFile?: () => void;
  onOpenDrivePicker: () => void;
  driveConnected: boolean;
  onRecordHistory: (record: HistoryRecord) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export const PdfToolCenter: React.FC<PdfToolCenterProps> = ({
  initialFile,
  onClearInitialFile,
  onOpenDrivePicker,
  driveConnected,
  onRecordHistory,
  onNotify,
}) => {
  const [tab, setTab] = useState<PdfTab>('merge');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [output, setOutput] = useState<ProcessedOutput | null>(null);

  // Merge state
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);

  // Single PDF state (shared for pages, compress-lock, annotate, convert, ocr)
  const [activePdf, setActivePdf] = useState<File | null>(null);
  const [pageThumbs, setPageThumbs] = useState<PdfPageThumb[]>([]);
  const [splitRange, setSplitRange] = useState('1-2');

  // Compress & Security state
  const [compressQuality, setCompressQuality] = useState(0.65);
  const [pdfPassword, setPdfPassword] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);

  // Annotate state (Watermark, Page Numbers, Signature)
  const [watermarkText, setWatermarkText] = useState('DOKUMEN RESMI');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.22);
  const [addPageNumbers, setAddPageNumbers] = useState(true);
  const [sigImageDataUrl, setSigImageDataUrl] = useState<string | null>(null);
  const [sigPageNumber, setSigPageNumber] = useState(1);
  const [sigPosition, setSigPosition] = useState<'bottom-right' | 'bottom-left' | 'bottom-center'>('bottom-right');
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Convert state
  const [imageFilesForPdf, setImageFilesForPdf] = useState<File[]>([]);
  const [renderedImages, setRenderedImages] = useState<Array<{ page: number; dataUrl: string }>>([]);

  // OCR / Text extract state
  const [extractedText, setExtractedText] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);

  useEffect(() => {
    if (initialFile) {
      if (initialFile.name.toLowerCase().endsWith('.pdf')) {
        void loadSinglePdf(initialFile);
        setTab('pages');
      } else if (initialFile.type.startsWith('image/')) {
        setImageFilesForPdf([initialFile]);
        setTab('convert');
      }
      onClearInitialFile?.();
    }
  }, [initialFile]);

  const recordResult = async (blob: Blob, fileName: string, action: string, format: string, summary?: string) => {
    setOutput({ blob, fileName, mimeType: blob.type || 'application/pdf', summary });
    let blobBase64: string | undefined;
    if (blob.size < 900_000) {
      blobBase64 = await blobToBase64(blob);
    }
    onRecordHistory({
      id: `hist_${Date.now()}`,
      fileName,
      module: 'pdf',
      action,
      format,
      sizeBytes: blob.size,
      createdAt: new Date().toISOString(),
      blobBase64,
      mimeType: blob.type,
    });
  };

  const loadSinglePdf = async (file: File) => {
    setActivePdf(file);
    setOutput(null);
    setRenderedImages([]);
    setExtractedText('');
    setBusy(true);
    setStatusMsg('Membaca halaman PDF...');
    try {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const thumbs: PdfPageThumb[] = [];
      const limit = Math.min(pdf.numPages, 40);
      for (let i = 1; i <= limit; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 0.35 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          thumbs.push({
            originalIndex: i - 1,
            dataUrl: canvas.toDataURL('image/jpeg', 0.75),
            rotation: 0,
            selected: true,
          });
        }
      }
      setPageThumbs(thumbs);
      setSigPageNumber(1);
      if (pdf.numPages > 40) {
        onNotify('info', 'Pratinjau Halaman Dibatasi', `Menampilkan 40 dari ${pdf.numPages} halaman untuk menjaga kecepatan browser.`);
      }
    } catch (err) {
      onNotify('error', 'Gagal Membaca PDF', err instanceof Error ? err.message : 'File PDF mungkin terenkripsi atau rusak.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  // --- MERGE PDF ---
  const handleMergePdf = async () => {
    if (mergeFiles.length < 2) {
      onNotify('error', 'Minimal 2 File PDF', 'Tambahkan setidaknya 2 file PDF untuk digabungkan.');
      return;
    }
    setBusy(true);
    setStatusMsg('Menggabungkan dokumen PDF...');
    try {
      const merged = await PDFDocument.create();
      for (const file of mergeFiles) {
        const bytes = await file.arrayBuffer();
        const doc = await PDFDocument.load(bytes);
        const pages = await merged.copyPages(doc, doc.getPageIndices());
        pages.forEach((p) => merged.addPage(p));
      }
      const outBytes = await merged.save();
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      const outName = `Gabungan_${mergeFiles.length}_PDF.pdf`;
      await recordResult(blob, outName, 'Gabung PDF', 'pdf', `${merged.getPageCount()} halaman`);
      onNotify('success', 'PDF Berhasil Digabungkan', `${merged.getPageCount()} halaman selesai diproses.`);
    } catch (err) {
      onNotify('error', 'Gagal Menggabungkan PDF', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  // --- ORGANIZE / SPLIT / ROTATE / DELETE PAGES ---
  const handleApplyPageEdits = async () => {
    if (!activePdf) return;
    const kept = pageThumbs.filter((p) => p.selected);
    if (kept.length === 0) {
      onNotify('error', 'Tidak Ada Halaman Dipilih', 'Sisakan minimal 1 halaman untuk disimpan.');
      return;
    }
    setBusy(true);
    setStatusMsg('Menyusun ulang dan menyimpan halaman...');
    try {
      const srcBytes = await activePdf.arrayBuffer();
      const srcDoc = await PDFDocument.load(srcBytes);
      const outDoc = await PDFDocument.create();

      for (const thumb of kept) {
        const [copied] = await outDoc.copyPages(srcDoc, [thumb.originalIndex]);
        if (thumb.rotation !== 0) {
          const currentRot = copied.getRotation().angle;
          copied.setRotation(degrees((currentRot + thumb.rotation) % 360));
        }
        outDoc.addPage(copied);
      }

      const outBytes = await outDoc.save();
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      const outName = activePdf.name.replace(/\.pdf$/i, '') + '_diedit.pdf';
      await recordResult(blob, outName, 'Kelola Halaman PDF', 'pdf', `${kept.length} halaman`);
      onNotify('success', 'Perubahan Halaman Disimpan', `Total ${kept.length} halaman diekspor.`);
    } catch (err) {
      onNotify('error', 'Gagal Memproses Halaman', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  const handleSplitRange = async () => {
    if (!activePdf) return;
    setBusy(true);
    setStatusMsg('Memisahkan halaman PDF sesuai rentang...');
    try {
      const srcBytes = await activePdf.arrayBuffer();
      const srcDoc = await PDFDocument.load(srcBytes);
      const total = srcDoc.getPageCount();
      const indices = new Set<number>();

      for (const part of splitRange.split(',')) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        if (trimmed.includes('-')) {
          const [a, b] = trimmed.split('-').map((n) => parseInt(n.trim(), 10));
          if (!Number.isNaN(a) && !Number.isNaN(b)) {
            for (let p = Math.max(1, a); p <= Math.min(total, b); p++) indices.add(p - 1);
          }
        } else {
          const single = parseInt(trimmed, 10);
          if (!Number.isNaN(single) && single >= 1 && single <= total) indices.add(single - 1);
        }
      }

      if (indices.size === 0) {
        onNotify('error', 'Rentang Tidak Valid', `Masukkan nomor halaman antara 1 sampai ${total}, misal: 1-3, 5.`);
        setBusy(false);
        setStatusMsg('');
        return;
      }

      const outDoc = await PDFDocument.create();
      const sorted = Array.from(indices).sort((a, b) => a - b);
      const pages = await outDoc.copyPages(srcDoc, sorted);
      pages.forEach((p) => outDoc.addPage(p));

      const outBytes = await outDoc.save();
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      const outName = activePdf.name.replace(/\.pdf$/i, '') + '_pisah.pdf';
      await recordResult(blob, outName, 'Pisah PDF', 'pdf', `${sorted.length} halaman diekstrak`);
      onNotify('success', 'PDF Berhasil Dipisahkan', `${sorted.length} halaman berhasil diekstrak.`);
    } catch (err) {
      onNotify('error', 'Gagal Memisahkan PDF', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  // --- COMPRESS & PROTECT / UNLOCK ---
  const handleCompressPdf = async () => {
    if (!activePdf) return;
    setBusy(true);
    setStatusMsg('Mengompres halaman PDF...');
    try {
      const buffer = await activePdf.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      let doc: jsPDF | null = null;

      for (let i = 1; i <= pdf.numPages; i++) {
        setStatusMsg(`Mengompres halaman ${i} dari ${pdf.numPages}...`);
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.35 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const imgData = canvas.toDataURL('image/jpeg', compressQuality);
        const orientation = viewport.width > viewport.height ? 'landscape' : 'portrait';
        const wMm = (viewport.width * 25.4) / 96;
        const hMm = (viewport.height * 25.4) / 96;

        if (!doc) {
          doc = new jsPDF({ orientation, unit: 'mm', format: [wMm, hMm], compress: true });
        } else {
          doc.addPage([wMm, hMm], orientation);
        }
        doc.addImage(imgData, 'JPEG', 0, 0, wMm, hMm, undefined, 'FAST');
      }

      if (!doc) throw new Error('Tidak ada halaman yang diproses.');
      const blob = doc.output('blob');
      const ratio = Math.round(((activePdf.size - blob.size) / activePdf.size) * 100);
      const outName = activePdf.name.replace(/\.pdf$/i, '') + '_kompres.pdf';
      await recordResult(
        blob,
        outName,
        'Kompres PDF',
        'pdf',
        `Awal ${formatBytes(activePdf.size)} → ${formatBytes(blob.size)} (${ratio > 0 ? `hemat ${ratio}%` : 'dioptimalkan'})`
      );
      onNotify('success', 'Kompresi PDF Selesai', `Ukuran baru: ${formatBytes(blob.size)}`);
    } catch (err) {
      onNotify('error', 'Gagal Mengompres PDF', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  const handleProtectPdf = async () => {
    if (!activePdf) return;
    if (pdfPassword.trim().length < 4) {
      onNotify('error', 'Password Terlalu Pendek', 'Masukkan minimal 4 karakter password.');
      return;
    }
    setBusy(true);
    setStatusMsg('Mengenkripsi PDF dengan password...');
    try {
      const buffer = await activePdf.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const permissions: ('print' | 'modify' | 'copy' | 'annot-forms')[] = [];
      if (allowPrint) permissions.push('print');
      if (allowCopy) permissions.push('copy');

      let doc: jsPDF | null = null;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const imgData = canvas.toDataURL('image/jpeg', 0.88);
        const orientation = viewport.width > viewport.height ? 'landscape' : 'portrait';
        const wMm = (viewport.width * 25.4) / 96;
        const hMm = (viewport.height * 25.4) / 96;

        if (!doc) {
          doc = new jsPDF({
            orientation,
            unit: 'mm',
            format: [wMm, hMm],
            encryption: {
              userPassword: pdfPassword.trim(),
              ownerPassword: `${pdfPassword.trim()}_owner`,
              userPermissions: permissions,
            },
          });
        } else {
          doc.addPage([wMm, hMm], orientation);
        }
        doc.addImage(imgData, 'JPEG', 0, 0, wMm, hMm);
      }
      if (!doc) throw new Error('Gagal memproses halaman PDF.');
      const blob = doc.output('blob');
      const outName = activePdf.name.replace(/\.pdf$/i, '') + '_terlindungi.pdf';
      await recordResult(blob, outName, 'Proteksi Password PDF', 'pdf', 'Dilindungi password pengguna');
      onNotify('success', 'PDF Berhasil Dilindungi', 'File memerlukan password saat dibuka.');
    } catch (err) {
      onNotify('error', 'Gagal Melindungi PDF', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  const handleUnlockPdf = async (file: File) => {
    if (!unlockPassword) {
      onNotify('error', 'Password Diperlukan', 'Masukkan password PDF yang Anda miliki izin untuk membukanya.');
      return;
    }
    setBusy(true);
    setStatusMsg('Membuka proteksi PDF...');
    try {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer, password: unlockPassword }).promise;
      let doc: jsPDF | null = null;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.6 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const imgData = canvas.toDataURL('image/jpeg', 0.9);
        const orientation = viewport.width > viewport.height ? 'landscape' : 'portrait';
        const wMm = (viewport.width * 25.4) / 96;
        const hMm = (viewport.height * 25.4) / 96;
        if (!doc) {
          doc = new jsPDF({ orientation, unit: 'mm', format: [wMm, hMm] });
        } else {
          doc.addPage([wMm, hMm], orientation);
        }
        doc.addImage(imgData, 'JPEG', 0, 0, wMm, hMm);
      }
      if (!doc) throw new Error('PDF kosong.');
      const blob = doc.output('blob');
      const outName = file.name.replace(/\.pdf$/i, '') + '_terbuka.pdf';
      await recordResult(blob, outName, 'Buka Proteksi PDF', 'pdf', `${pdf.numPages} halaman tanpa password`);
      onNotify('success', 'Proteksi PDF Dibuka', 'Salinan PDF tanpa password siap diunduh.');
    } catch (err) {
      onNotify('error', 'Password Salah atau Gagal Membuka', err instanceof Error ? err.message : 'Pastikan password benar.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  // --- ANNOTATE (WATERMARK, PAGE NUMBERS, SIGNATURE) ---
  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = '#0B1F3A';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsDrawing(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !sigCanvasRef.current) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!isDrawing || !sigCanvasRef.current) return;
    setIsDrawing(false);
    setSigImageDataUrl(sigCanvasRef.current.toDataURL('image/png'));
  };

  const clearSignatureCanvas = () => {
    if (sigCanvasRef.current) {
      const ctx = sigCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, sigCanvasRef.current.width, sigCanvasRef.current.height);
    }
    setSigImageDataUrl(null);
  };

  const handleApplyAnnotations = async () => {
    if (!activePdf) return;
    setBusy(true);
    setStatusMsg('Menerapkan watermark, nomor halaman & tanda tangan...');
    try {
      const bytes = await activePdf.arrayBuffer();
      const doc = await PDFDocument.load(bytes);
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const regularFont = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const total = pages.length;

      let embeddedSig: Awaited<ReturnType<PDFDocument['embedPng']>> | null = null;
      if (sigImageDataUrl) {
        const res = await fetch(sigImageDataUrl);
        const sigBytes = await res.arrayBuffer();
        if (sigImageDataUrl.includes('image/jpeg')) {
          embeddedSig = await doc.embedJpg(sigBytes);
        } else {
          embeddedSig = await doc.embedPng(sigBytes);
        }
      }

      pages.forEach((page, idx) => {
        const { width, height } = page.getSize();
        if (watermarkText.trim()) {
          page.drawText(watermarkText.trim(), {
            x: width * 0.18,
            y: height * 0.45,
            size: Math.max(24, Math.min(48, width * 0.065)),
            font,
            color: rgb(0.15, 0.25, 0.45),
            opacity: watermarkOpacity,
            rotate: degrees(35),
          });
        }
        if (addPageNumbers) {
          const label = `Halaman ${idx + 1} dari ${total}`;
          const textWidth = regularFont.widthOfTextAtSize(label, 9.5);
          page.drawText(label, {
            x: (width - textWidth) / 2,
            y: 18,
            size: 9.5,
            font: regularFont,
            color: rgb(0.35, 0.4, 0.48),
          });
        }
        if (embeddedSig && idx + 1 === sigPageNumber) {
          const sigW = 120;
          const sigH = 48;
          const x =
            sigPosition === 'bottom-left'
              ? 40
              : sigPosition === 'bottom-center'
              ? (width - sigW) / 2
              : width - sigW - 40;
          page.drawImage(embeddedSig, {
            x,
            y: 42,
            width: sigW,
            height: sigH,
          });
        }
      });

      const outBytes = await doc.save();
      const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
      const outName = activePdf.name.replace(/\.pdf$/i, '') + '_anotasi.pdf';
      await recordResult(blob, outName, 'Watermark / Nomor / TTD PDF', 'pdf', `${total} halaman`);
      onNotify('success', 'Anotasi PDF Selesai', 'Watermark, penomoran, atau tanda tangan berhasil ditambahkan.');
    } catch (err) {
      onNotify('error', 'Gagal Menambahkan Anotasi', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  // --- CONVERSIONS ---
  const handleImagesToPdf = async () => {
    if (imageFilesForPdf.length === 0) return;
    setBusy(true);
    setStatusMsg('Mengubah gambar menjadi PDF...');
    try {
      const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
      for (let i = 0; i < imageFilesForPdf.length; i++) {
        const file = imageFilesForPdf[i];
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        });
        const img = await new Promise<HTMLImageElement>((resolve) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.src = dataUrl;
        });

        if (i > 0) pdf.addPage('a4', 'portrait');
        const pageW = 210 - 20;
        const pageH = 297 - 20;
        const ratio = Math.min(pageW / img.width, pageH / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        const x = (210 - w) / 2;
        const y = (297 - h) / 2;
        const format = file.type.includes('png') ? 'PNG' : 'JPEG';
        pdf.addImage(dataUrl, format, x, y, w, h);
      }

      const blob = pdf.output('blob');
      await recordResult(blob, `Gambar_ke_PDF_${imageFilesForPdf.length}.pdf`, 'Gambar ke PDF', 'pdf', `${imageFilesForPdf.length} gambar`);
      onNotify('success', 'Gambar Berhasil Diubah ke PDF');
    } catch (err) {
      onNotify('error', 'Gagal Konversi Gambar ke PDF', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  const handlePdfToImages = async (imgFormat: 'jpeg' | 'png') => {
    if (!activePdf) return;
    setBusy(true);
    setStatusMsg('Mengubah halaman PDF menjadi gambar...');
    try {
      const buffer = await activePdf.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const results: Array<{ page: number; dataUrl: string }> = [];
      const zip = new JSZip();

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.8 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const mime = imgFormat === 'png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mime, 0.92);
        results.push({ page: i, dataUrl });
        const base64 = dataUrl.split(',')[1];
        zip.file(`halaman_${String(i).padStart(2, '0')}.${imgFormat === 'png' ? 'png' : 'jpg'}`, base64, { base64: true });
      }
      setRenderedImages(results);
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const outName = activePdf.name.replace(/\.pdf$/i, '') + `_gambar_${imgFormat}.zip`;
      await recordResult(zipBlob, outName, 'PDF ke Gambar', 'zip', `${results.length} gambar ${imgFormat.toUpperCase()}`);
      onNotify('success', 'PDF Berhasil Diubah ke Gambar', `${results.length} halaman siap diunduh.`);
    } catch (err) {
      onNotify('error', 'Gagal Mengubah PDF ke Gambar', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  const handlePdfToWord = async () => {
    if (!activePdf) return;
    setBusy(true);
    setStatusMsg('Mengekstrak teks PDF ke dokumen Word...');
    try {
      const buffer = await activePdf.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const pageTexts: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        pageTexts.push(`### Halaman ${i}\n${text || '[Halaman ini tidak memiliki lapisan teks, gunakan OCR]'}`);
      }
      const docxBlob = await buildDocxBlob({
        title: activePdf.name.replace(/\.pdf$/i, ''),
        body: pageTexts.join('\n\n'),
      });
      const outName = activePdf.name.replace(/\.pdf$/i, '') + '.docx';
      await recordResult(docxBlob, outName, 'PDF ke Word', 'docx', `${pdf.numPages} halaman`);
      onNotify('success', 'Konversi PDF ke Word Selesai', `File ${outName} siap diunduh.`);
    } catch (err) {
      onNotify('error', 'Gagal Konversi PDF ke Word', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  const handlePdfToExcel = async () => {
    if (!activePdf) return;
    setBusy(true);
    setStatusMsg('Mengekstrak struktur baris tabel PDF ke Excel...');
    try {
      const buffer = await activePdf.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const sheets: Array<{ name: string; rows: Array<Array<string | number>> }> = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const lineMap = new Map<number, Array<{ x: number; text: string }>>();

        for (const item of content.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const yKey = Math.round(item.transform[5] / 6) * 6;
          const xVal = item.transform[4];
          const bucket = lineMap.get(yKey) ?? [];
          bucket.push({ x: xVal, text: item.str.trim() });
          lineMap.set(yKey, bucket);
        }

        const sortedLines = Array.from(lineMap.entries())
          .sort((a, b) => b[0] - a[0])
          .map(([, cells]) => cells.sort((a, b) => a.x - b.x).map((c) => c.text));

        if (sortedLines.length > 0) {
          sheets.push({ name: `Halaman_${i}`, rows: sortedLines });
        }
      }

      if (sheets.length === 0) {
        sheets.push({ name: 'Halaman_1', rows: [['Tidak ditemukan teks tabel pada PDF ini.']] });
      }

      const xlsxBlob = await buildStyledXlsxBlob(sheets);
      const outName = activePdf.name.replace(/\.pdf$/i, '') + '.xlsx';
      await recordResult(xlsxBlob, outName, 'PDF ke Excel', 'xlsx', `${sheets.length} sheet`);
      onNotify('success', 'Konversi PDF ke Excel Selesai');
    } catch (err) {
      onNotify('error', 'Gagal Konversi PDF ke Excel', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  // --- TEXT EXTRACT & OCR ---
  const handleExtractText = async () => {
    if (!activePdf) return;
    setBusy(true);
    setStatusMsg('Mengekstrak teks PDF...');
    try {
      const buffer = await activePdf.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const chunks: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const str = content.items.map((it) => ('str' in it ? it.str : '')).join(' ');
        chunks.push(`--- Halaman ${i} ---\n${str.trim()}`);
      }
      setExtractedText(chunks.join('\n\n'));
      onNotify('success', 'Teks PDF Diekstrak', `${pdf.numPages} halaman terbaca.`);
    } catch (err) {
      onNotify('error', 'Gagal Ekstrak Teks', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
      setStatusMsg('');
    }
  };

  const handleOcrPdf = async () => {
    if (!activePdf) return;
    setBusy(true);
    setOcrProgress(0);
    setStatusMsg('Menyiapkan mesin OCR (Indonesia & Inggris)...');
    try {
      const buffer = await activePdf.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const maxPages = Math.min(pdf.numPages, 8);
      const chunks: string[] = [];

      for (let i = 1; i <= maxPages; i++) {
        setStatusMsg(`Memindai OCR halaman ${i} dari ${maxPages}...`);
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;

        const { data } = await Tesseract.recognize(canvas, 'ind+eng', {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              setOcrProgress(Math.round(((i - 1 + m.progress) / maxPages) * 100));
            }
          },
        });
        chunks.push(`--- Halaman ${i} (OCR) ---\n${data.text.trim()}`);
      }

      setExtractedText(chunks.join('\n\n'));
      if (pdf.numPages > 8) {
        onNotify('info', 'OCR Selesai (8 Halaman Pertama)', 'Untuk dokumen sangat panjang, pisahkan per bab terlebih dahulu.');
      } else {
        onNotify('success', 'OCR PDF Scan Selesai', `${maxPages} halaman berhasil dipindai.`);
      }
    } catch (err) {
      onNotify('error', 'OCR Gagal', err instanceof Error ? err.message : 'Terjadi kesalahan saat memindai.');
    } finally {
      setBusy(false);
      setStatusMsg('');
      setOcrProgress(0);
    }
  };

  const TABS: Array<{ id: PdfTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'merge', label: 'Gabung PDF', icon: Layers },
    { id: 'pages', label: 'Pisah, Urut & Putar', icon: Scissors },
    { id: 'compress-lock', label: 'Kompres & Password', icon: Lock },
    { id: 'annotate', label: 'Watermark, Nomor & TTD', icon: PenTool },
    { id: 'convert', label: 'Konversi Format', icon: ImageIcon },
    { id: 'ocr', label: 'Ekstrak Teks & OCR', icon: ScanText },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-tool tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0B1F3A] text-white dark:bg-indigo-600'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {busy && (
        <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-medium text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-200">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          <span>{statusMsg || 'Memproses dokumen...'}</span>
          {ocrProgress > 0 && <span className="ml-auto font-mono tabular-nums">{ocrProgress}%</span>}
        </div>
      )}

      <OutputActionBar output={output} onNotify={onNotify} />

      {/* TAB 1: MERGE PDF */}
      {tab === 'merge' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Gabungkan Beberapa File PDF
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Unggah 2 atau lebih file PDF, atur urutan penggabungan, lalu simpan hasilnya.
            </p>
          </div>

          <DropZone
            accept=".pdf,application/pdf"
            multiple
            title="Tambahkan File PDF untuk Digabung"
            subtitle="Pilih beberapa file PDF sekaligus atau satu per satu"
            onFilesSelected={(files) => setMergeFiles((prev) => [...prev, ...files])}
            onOpenDrivePicker={onOpenDrivePicker}
            driveConnected={driveConnected}
          />

          {mergeFiles.length > 0 && (
            <div className="space-y-3">
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {mergeFiles.map((file, idx) => (
                  <div key={`${file.name}_${idx}`} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <FileText className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {file.name}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">{formatBytes(file.size)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...mergeFiles];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          setMergeFiles(next);
                        }}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                        title="Naikkan urutan"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === mergeFiles.length - 1}
                        onClick={() => {
                          const next = [...mergeFiles];
                          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                          setMergeFiles(next);
                        }}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                        title="Turunkan urutan"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMergeFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        title="Hapus"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMergeFiles([])}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Kosongkan Daftar
                </button>
                <button
                  type="button"
                  disabled={busy || mergeFiles.length < 2}
                  onClick={handleMergePdf}
                  className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-700"
                >
                  Gabungkan {mergeFiles.length} File PDF
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Single PDF Selector for Tabs 2..6 (except Image->PDF sub-section) */}
      {tab !== 'merge' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {activePdf ? `Dokumen Aktif: ${activePdf.name}` : 'Unggah Dokumen PDF Utama'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {activePdf
                  ? `${formatBytes(activePdf.size)} · ${pageThumbs.length} halaman terbaca`
                  : 'File diproses langsung di browser untuk menjaga kerahasiaan dokumen Anda.'}
              </p>
            </div>
            {activePdf && (
              <button
                type="button"
                onClick={() => {
                  setActivePdf(null);
                  setPageThumbs([]);
                  setExtractedText('');
                  setRenderedImages([]);
                }}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Ganti PDF Lain
              </button>
            )}
          </div>

          {!activePdf && (
            <DropZone
              accept=".pdf,application/pdf"
              title="Unggah File PDF untuk Diproses"
              subtitle="Mendukung pisah halaman, hapus, putar, kompres, watermark, tanda tangan, proteksi, dan OCR"
              onFilesSelected={(files) => {
                if (files[0]) void loadSinglePdf(files[0]);
              }}
              onOpenDrivePicker={onOpenDrivePicker}
              driveConnected={driveConnected}
            />
          )}

          {/* TAB 2: PAGES */}
          {tab === 'pages' && activePdf && (
            <div className="mt-4 space-y-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg bg-slate-50 p-4 dark:bg-slate-950/60">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Pisah / Ekstrak Rentang Halaman (misal: 1-3, 5)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={splitRange}
                      onChange={(e) => setSplitRange(e.target.value)}
                      className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSplitRange}
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      Ekstrak Rentang
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApplyPageEdits}
                  className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  Simpan Perubahan Urutan, Putar & Hapus
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                {pageThumbs.map((thumb, idx) => (
                  <div
                    key={`${thumb.originalIndex}_${idx}`}
                    className={`flex flex-col rounded-lg border p-2.5 transition-colors ${
                      thumb.selected
                        ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950'
                        : 'border-red-200 bg-red-50/40 opacity-55 dark:border-red-900/50 dark:bg-red-950/20'
                    }`}
                  >
                    <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded bg-slate-100 dark:bg-slate-900">
                      <img
                        src={thumb.dataUrl}
                        alt={`Halaman ${thumb.originalIndex + 1}`}
                        style={{ transform: `rotate(${thumb.rotation}deg)` }}
                        className="max-h-full max-w-full object-contain transition-transform"
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-400">
                      <span>Hal. {thumb.originalIndex + 1}</span>
                      <span>{thumb.rotation}°</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const next = [...pageThumbs];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          setPageThumbs(next);
                        }}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                        title="Geser kiri"
                      >
                        <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pageThumbs.length - 1}
                        onClick={() => {
                          const next = [...pageThumbs];
                          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                          setPageThumbs(next);
                        }}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                        title="Geser kanan"
                      >
                        <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPageThumbs((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
                          );
                        }}
                        className="rounded p-1 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                        title="Putar 90°"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPageThumbs((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, selected: !p.selected } : p))
                          );
                        }}
                        className={`rounded p-1 ${
                          thumb.selected
                            ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40'
                            : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                        }`}
                        title={thumb.selected ? 'Tandai untuk dihapus' : 'Kembalikan halaman'}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: COMPRESS & PROTECT / UNLOCK */}
          {tab === 'compress-lock' && (
            <div className="mt-4 grid gap-6 border-t border-slate-200 pt-5 md:grid-cols-2 dark:border-slate-800">
              <div className="space-y-4 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Kompres Ukuran PDF
                  </h3>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Kualitas Gambar Halaman</span>
                    <span className="font-mono tabular-nums">{Math.round(compressQuality * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={0.9}
                    step={0.05}
                    value={compressQuality}
                    onChange={(e) => setCompressQuality(Number(e.target.value))}
                    className="mt-2 w-full accent-indigo-600"
                  />
                </div>
                <button
                  type="button"
                  disabled={!activePdf || busy}
                  onClick={handleCompressPdf}
                  className="w-full rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
                >
                  Kompres PDF Sekarang
                </button>
              </div>

              <div className="space-y-4 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Lindungi PDF dengan Password
                  </h3>
                </div>
                <input
                  type="password"
                  value={pdfPassword}
                  onChange={(e) => setPdfPassword(e.target.value)}
                  placeholder="Password baru (min. 4 karakter)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={allowPrint} onChange={(e) => setAllowPrint(e.target.checked)} />
                    Izinkan Cetak
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={allowCopy} onChange={(e) => setAllowCopy(e.target.checked)} />
                    Izinkan Salin Teks
                  </label>
                </div>
                <button
                  type="button"
                  disabled={!activePdf || busy}
                  onClick={handleProtectPdf}
                  className="w-full rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
                >
                  Enkripsi & Simpan PDF
                </button>
              </div>

              <div className="space-y-3 rounded-lg border border-slate-200 p-4 md:col-span-2 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Unlock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Buka Proteksi PDF yang Memiliki Izin Edit
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Masukkan password sah dokumen Anda, lalu pilih file PDF terenkripsi untuk mengekspor salinan tanpa password.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="password"
                    value={unlockPassword}
                    onChange={(e) => setUnlockPassword(e.target.value)}
                    placeholder="Password PDF saat ini"
                    className="w-60 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                  <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                    Pilih & Buka PDF Terproteksi
                    <input
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUnlockPdf(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ANNOTATE (WATERMARK, PAGE NUMBERS, SIGNATURE) */}
          {tab === 'annotate' && activePdf && (
            <div className="mt-4 grid gap-6 border-t border-slate-200 pt-5 md:grid-cols-2 dark:border-slate-800">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Teks Watermark (kosongkan jika tidak perlu)
                  </label>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Transparansi Watermark</span>
                    <span className="font-mono tabular-nums">{Math.round(watermarkOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.08}
                    max={0.6}
                    step={0.04}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="mt-1.5 w-full accent-indigo-600"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={addPageNumbers}
                    onChange={(e) => setAddPageNumbers(e.target.checked)}
                  />
                  Tambahkan Nomor Halaman Otomatis (Halaman X dari Y)
                </label>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tanda Tangan Digital (Gambar atau Goresan)
                  </label>
                  <button
                    type="button"
                    onClick={clearSignatureCanvas}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Hapus TTD
                  </button>
                </div>

                <canvas
                  ref={sigCanvasRef}
                  width={360}
                  height={110}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerLeave={endDraw}
                  className="w-full cursor-crosshair rounded-lg border border-slate-300 bg-white touch-none dark:border-slate-700"
                />

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="cursor-pointer rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
                    Atau Unggah PNG/JPG TTD
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => setSigImageDataUrl(String(r.result));
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                  <span className="text-slate-500">Halaman:</span>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, pageThumbs.length)}
                    value={sigPageNumber}
                    onChange={(e) => setSigPageNumber(Number(e.target.value) || 1)}
                    className="w-14 rounded border border-slate-300 px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <select
                    value={sigPosition}
                    onChange={(e) => setSigPosition(e.target.value as typeof sigPosition)}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="bottom-right">Kanan Bawah</option>
                    <option value="bottom-center">Tengah Bawah</option>
                    <option value="bottom-left">Kiri Bawah</option>
                  </select>
                </div>
              </div>

              <div className="md:col-span-2 flex justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApplyAnnotations}
                  className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  Terapkan ke PDF & Simpan
                </button>
              </div>
            </div>
          )}

          {/* TAB 5: CONVERT */}
          {tab === 'convert' && (
            <div className="mt-4 space-y-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              {activePdf && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Konversi Dokumen PDF Aktif ({activePdf.name})
                  </h3>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handlePdfToWord}
                      className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                    >
                      PDF ke Word (.docx)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handlePdfToExcel}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      PDF ke Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handlePdfToImages('jpeg')}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      PDF ke JPG (ZIP)
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handlePdfToImages('png')}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      PDF ke PNG (ZIP)
                    </button>
                  </div>

                  {renderedImages.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {renderedImages.map((img) => (
                        <div
                          key={img.page}
                          className="rounded-lg border border-slate-200 p-2 dark:border-slate-800"
                        >
                          <img src={img.dataUrl} alt={`Halaman ${img.page}`} className="w-full rounded" />
                          <div className="mt-2 flex items-center justify-between text-xs">
                            <span className="font-mono text-slate-500">Hal {img.page}</span>
                            <a
                              href={img.dataUrl}
                              download={`halaman_${img.page}.png`}
                              className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              Unduh
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Konversi Gambar JPG / PNG ke PDF
                </h3>
                <DropZone
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  multiple
                  title="Pilih Gambar untuk Dijadikan PDF"
                  subtitle="Dapat memilih beberapa gambar sekaligus dalam satu dokumen PDF A4"
                  onFilesSelected={(files) => setImageFilesForPdf((prev) => [...prev, ...files])}
                />
                {imageFilesForPdf.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-950/60">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {imageFilesForPdf.length} gambar siap digabung ke PDF
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setImageFilesForPdf([])}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleImagesToPdf}
                        className="rounded-lg bg-[#0B1F3A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                      >
                        Buat PDF dari Gambar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: OCR & TEXT EXTRACT */}
          {tab === 'ocr' && activePdf && (
            <div className="mt-4 space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExtractText}
                  className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  Ekstrak Teks PDF Digital
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleOcrPdf}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  Jalankan OCR PDF Hasil Scan (Tesseract)
                </button>
              </div>

              {extractedText && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Hasil Teks Terekstrak
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(extractedText);
                          onNotify('success', 'Teks Disalin ke Clipboard');
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Salin
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadBlob(
                            new Blob([extractedText], { type: 'text/plain;charset=utf-8' }),
                            `${activePdf.name.replace(/\.pdf$/i, '')}_teks.txt`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        Unduh TXT
                      </button>
                    </div>
                  </div>
                  <textarea
                    value={extractedText}
                    onChange={(e) => setExtractedText(e.target.value)}
                    rows={12}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
