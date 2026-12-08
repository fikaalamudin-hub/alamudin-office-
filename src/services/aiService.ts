import { AiModelId } from '../types/office';

// Alamat server AI. Kosong = server yang sama (Render). Isi VITE_API_BASE jika tampilan di GitHub Pages.
const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '').replace(/\/$/, '');

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(API_BASE + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data: T & { error?: string };
  try {
    data = (await res.json()) as T & { error?: string };
  } catch {
    throw new Error('Fitur AI membutuhkan server AI yang belum terhubung (lihat PANDUAN-RENDER.txt). Alat PDF, Word, Excel, PowerPoint dan gambar tetap dapat dipakai.');
  }
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status})`);
  }
  return data;
}

export async function runAiWriting(params: {
  mode: string;
  context: 'office' | 'campus';
  prompt: string;
  inputText?: string;
  targetLanguage?: string;
  model: AiModelId;
}) {
  return postJson<{ text: string; model: string }>('/api/ai/writing', params);
}

export async function runAiExcelFormula(params: {
  question: string;
  columns?: string[];
  sampleRows?: unknown[][];
  model: AiModelId;
}) {
  return postJson<{
    result: {
      formula: string;
      formulaIndonesia: string;
      explanation: string;
      exampleResult?: string;
    };
    model: string;
  }>('/api/ai/excel-formula', params);
}

export async function runAiDocumentAnalyze(params: {
  userConsented: boolean;
  instruction: string;
  fileName: string;
  extractedText?: string;
  imageBase64?: string;
  imageMimeType?: string;
  outputFormat?: 'text' | 'table_json' | 'slides_json';
  model: AiModelId;
}) {
  return postJson<{
    text?: string;
    structured?: any;
    model: string;
  }>('/api/ai/analyze-document', params);
}

export async function runAiCampus(params: {
  feature: string;
  topic: string;
  course?: string;
  rawMaterial?: string;
  citationStyle?: string;
  referencesInput?: string;
  model: AiModelId;
}) {
  return postJson<{ text: string; model: string }>('/api/ai/campus', params);
}

export async function runAiOfficeDraft(params: {
  docType: string;
  details: string;
  sourceText?: string;
  target: 'word' | 'pptx';
  model: AiModelId;
}) {
  return postJson<{
    text?: string;
    structured?: {
      deckTitle: string;
      subtitle?: string;
      slides: Array<{ title: string; bullets: string[]; notes?: string }>;
    };
    model: string;
  }>('/api/ai/office-draft', params);
}
