import React, { useState } from 'react';
import JSZip from 'jszip';
import { Copy, Download, FolderGit2, Terminal } from 'lucide-react';
import { downloadBlob } from '../../services/documentGenerators';

interface GitHubGasGuideProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const GAS_CODE_GS = `/**
 * ALAMUDIN APSS OFFICE — Google Apps Script Backend (Code.gs)
 * Sinkronisasi melalui clasp ke Google Apps Script & GitHub (smart-office-campus)
 */
function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('ALAMUDIN APSS OFFICE')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function listMyDriveFiles(query) {
  var q = "trashed = false";
  if (query) {
    q += " and title contains '" + query.replace(/'/g, "\\\\'") + "'";
  }
  var files = DriveApp.searchFiles(q);
  var result = [];
  var count = 0;
  while (files.hasNext() && count < 25) {
    var f = files.next();
    result.push({
      id: f.getId(),
      name: f.getName(),
      mimeType: f.getMimeType(),
      size: f.getSize(),
      url: f.getUrl()
    });
    count++;
  }
  return result;
}

function saveBase64ToDrive(fileName, mimeType, base64Data) {
  var decoded = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(decoded, mimeType, fileName);
  var file = DriveApp.createFile(blob);
  return { id: file.getId(), name: file.getName(), url: file.getUrl() };
}
`;

const APPSSCRIPT_JSON = `{
  "timeZone": "Asia/Jakarta",
  "dependencies": {},
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "MYSELF"
  }
}`;

const GITIGNORE_CONTENT = `node_modules/
dist/
.env
.env.*
!.env.example
.clasp.json
*.log
.DS_Store
`;

const README_CONTENT = `# ALAMUDIN APSS OFFICE (smart-office-campus)

> **Satu Platform untuk Semua Kebutuhan Pekerjaan dan Tugas** — Edisi Pribadi.

## Arsitektur & Struktur Proyek
- **Frontend Web App**: React + TypeScript + Tailwind CSS + PDF-lib / PDF.js / SheetJS / ExcelJS / Mammoth / docx / PptxGenJS / Tesseract.js
- **Backend AI Proxy**: Express + \`@google/genai\` (Kunci API tersimpan aman di environment server)
- **Cloud Opsional**: Google Drive API v3 & Google Apps Script (\`clasp\`)
- **Penyimpanan Lokal**: Browser \`localStorage\` (preferensi, template surat, database kantor, riwayat dengan pembersihan otomatis, dan kunci PIN SHA-256)

## Langkah Sinkronisasi GitHub (Private Repository)
\`\`\`bash
git init
git add .
git commit -m "Inisialisasi proyek ALAMUDIN APSS OFFICE"
git branch -M main
git remote add origin https://github.com/USERNAME_ANDA/smart-office-campus.git
git push -u origin main
\`\`\`

## Langkah Sinkronisasi Google Apps Script (clasp)
\`\`\`bash
npm install -g @google/clasp
clasp login
clasp create --title "ALAMUDIN APSS OFFICE" --type webapp --rootDir ./gas
clasp push
clasp deploy --description "Rilis v1.0"
\`\`\`
Catatan keamanan: Pastikan \`.clasp.json\` dan \`.env\` tetap berada di \`.gitignore\` agar Script ID pribadi dan API Key tidak masuk ke GitHub.
`;

export const GitHubGasGuide: React.FC<GitHubGasGuideProps> = ({ onNotify }) => {
  const [activeTab, setActiveTab] = useState<'architecture' | 'gas' | 'github'>('architecture');

  const handleDownloadKitZip = async () => {
    const zip = new JSZip();
    zip.file('README.md', README_CONTENT);
    zip.file('.gitignore', GITIGNORE_CONTENT);
    zip.file(
      '.clasp.json.example',
      JSON.stringify({ scriptId: 'ISI_SCRIPT_ID_PRIBADI_ANDA', rootDir: './gas' }, null, 2)
    );
    const gas = zip.folder('gas');
    if (gas) {
      gas.file('Code.gs', GAS_CODE_GS);
      gas.file('appsscript.json', APPSSCRIPT_JSON);
      gas.file('Index.html', '<!DOCTYPE html><html><head><base target="_top"><?!= include("CSS"); ?></head><body><h1>ALAMUDIN APSS OFFICE</h1><?!= include("PDFTools"); ?><?!= include("ExcelTools"); ?><?!= include("WordTools"); ?><?!= include("AIAssistant"); ?><?!= include("JavaScript"); ?></body></html>');
      gas.file('CSS.html', '<style>body{font-family:sans-serif;background:#f8fafc;color:#0f172a;}</style>');
      gas.file('JavaScript.html', '<script>/* Handler client-side Google Apps Script */</script>');
      gas.file('PDFTools.html', '<section id="pdf-tools"></section>');
      gas.file('ExcelTools.html', '<section id="excel-tools"></section>');
      gas.file('WordTools.html', '<section id="word-tools"></section>');
      gas.file('AIAssistant.html', '<section id="ai-assistant"></section>');
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(blob, 'smart-office-campus-gas-kit.zip');
    onNotify('success', 'Paket Starter GitHub & GAS Diunduh', 'File smart-office-campus-gas-kit.zip siap diekstrak.');
  };

  const copyBlock = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    onNotify('success', `${label} Disalin`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B1F3A] text-white dark:bg-indigo-600">
            <FolderGit2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Arsitektur, Sinkronisasi GitHub & Google Apps Script
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Repository target: <span className="font-mono">smart-office-campus</span> (Private) · Sinkronisasi CLI <span className="font-mono">clasp</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleDownloadKitZip()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
        >
          <Download className="h-4 w-4" />
          <span>Unduh Paket GAS + GitHub (.zip)</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setActiveTab('architecture')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${
            activeTab === 'architecture'
              ? 'bg-[#0B1F3A] text-white dark:bg-indigo-600'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          Analisis Sistem, Arsitektur & Struktur
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('gas')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${
            activeTab === 'gas'
              ? 'bg-[#0B1F3A] text-white dark:bg-indigo-600'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          Kode Google Apps Script (Code.gs)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('github')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold ${
            activeTab === 'github'
              ? 'bg-[#0B1F3A] text-white dark:bg-indigo-600'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          Panduan GitHub & Deployment
        </button>
      </div>

      {activeTab === 'architecture' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              1. Analisis Kebutuhan & Arsitektur Modular
            </h3>
            <p className="text-slate-600 dark:text-slate-400">
              Aplikasi dirancang dengan pendekatan <strong>Browser-First Processing</strong> untuk seluruh operasi dokumen (PDF, Excel, Word, PPTX, Gambar, dan OCR) sehingga file pribadi pengguna tidak perlu diunggah ke server pihak ketiga kecuali saat pengguna menyetujui analisis AI secara eksplisit.
            </p>
            <ul className="list-disc space-y-1.5 pl-4 text-slate-600 dark:text-slate-400">
              <li><strong>Frontend Modular:</strong> Komponen terpisah per modul di <code>src/components/modules/*</code>.</li>
              <li><strong>Lapisan Layanan:</strong> <code>aiService.ts</code>, <code>firebaseDrive.ts</code>, <code>storageService.ts</code>, dan <code>documentGenerators.ts</code>.</li>
              <li><strong>Backend AI Aman:</strong> Server Express (<code>server.ts</code>) menjaga <code>GEMINI_API_KEY</code> tetap di server dan memvalidasi persetujuan privasi dokumen.</li>
            </ul>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              2. Rancangan Penyimpanan Lokal & Cloud
            </h3>
            <ul className="list-disc space-y-1.5 pl-4 text-slate-600 dark:text-slate-400">
              <li><strong>Preferensi Pribadi:</strong> Nama, kop surat default, tema Terang/Gelap, model AI, dan hash SHA-256 PIN pribadi.</li>
              <li><strong>Riwayat & File Sementara:</strong> Disimpan dengan kebijakan pembersihan otomatis (default 7 hari) dan dapat dihapus kapan saja.</li>
              <li><strong>Database Administrasi Kantor:</strong> Tabel absensi, kas, inventaris, jadwal, dan agenda surat tersimpan lokal dengan ekspor instan XLSX/PDF.</li>
              <li><strong>Google Drive (Opsional):</strong> Akses token disimpan hanya di memori RAM selama sesi aktif.</li>
            </ul>
          </div>
        </div>
      )}

      {activeTab === 'gas' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Code.gs & appsscript.json
            </h3>
            <button
              type="button"
              onClick={() => copyBlock(GAS_CODE_GS, 'Code.gs')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin Code.gs
            </button>
          </div>
          <pre className="max-h-80 overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-100">
            {GAS_CODE_GS}
          </pre>
          <pre className="overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-100">
            {APPSSCRIPT_JSON}
          </pre>
        </div>
      )}

      {activeTab === 'github' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Perintah Sinkronisasi GitHub (Private) & clasp
            </h3>
          </div>
          <pre className="overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
            {README_CONTENT}
          </pre>
        </div>
      )}
    </div>
  );
};
