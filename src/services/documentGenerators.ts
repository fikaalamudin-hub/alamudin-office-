import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import { LetterheadConfig } from '../types/office';

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function base64ToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob {
  const [header, base64] = dataUrl.split(',');
  const mime = header?.match(/:(.*?);/)?.[1] || fallbackMime;
  const binary = atob(base64 || dataUrl);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export interface DocxExportOptions {
  title: string;
  body: string;
  letterhead?: LetterheadConfig;
  includeLetterhead?: boolean;
  tableData?: string[][];
}

export async function buildDocxBlob(options: DocxExportOptions): Promise<Blob> {
  const children: Array<Paragraph | Table> = [];

  if (options.includeLetterhead && options.letterhead) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: options.letterhead.organizationName.toUpperCase(),
            bold: true,
            size: 28,
            color: '0B1F3A',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: options.letterhead.address,
            size: 20,
            color: '334155',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        border: {
          bottom: { style: BorderStyle.DOUBLE, size: 12, color: '0B1F3A' },
        },
        children: [
          new TextRun({
            text: options.letterhead.contact,
            size: 18,
            color: '475569',
          }),
        ],
      })
    );
  }

  if (options.title.trim()) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 160, after: 160 },
        children: [
          new TextRun({
            text: options.title.trim(),
            bold: true,
            size: 26,
            color: '0F172A',
          }),
        ],
      })
    );
  }

  const lines = options.body.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      children.push(new Paragraph({ text: '' }));
      continue;
    }

    if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const clean = trimmed.replace(/^#{1,3}\s+/, '');
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 160, after: 80 },
          children: [new TextRun({ text: clean, bold: true, size: 24, color: '0B1F3A' })],
        })
      );
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: [new TextRun({ text: trimmed.slice(2), size: 22 })],
        })
      );
    } else {
      children.push(
        new Paragraph({
          spacing: { after: 100, line: 300 },
          children: [new TextRun({ text: line, size: 22 })],
        })
      );
    }
  }

  if (options.tableData && options.tableData.length > 0) {
    const rows = options.tableData.map(
      (row, rIdx) =>
        new TableRow({
          children: row.map(
            (cell) =>
              new TableCell({
                shading: rIdx === 0 ? { fill: '0B1F3A' } : undefined,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: String(cell ?? ''),
                        bold: rIdx === 0,
                        color: rIdx === 0 ? 'FFFFFF' : '0F172A',
                        size: 20,
                      }),
                    ],
                  }),
                ],
              })
          ),
        })
    );
    children.push(new Paragraph({ text: '' }));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows,
      })
    );
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  return Packer.toBlob(doc);
}

export function buildTextPdfBlob(options: {
  title: string;
  body: string;
  letterhead?: LetterheadConfig;
  includeLetterhead?: boolean;
  tableData?: string[][];
}): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  if (options.includeLetterhead && options.letterhead) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(11, 31, 58);
    doc.text(options.letterhead.organizationName.toUpperCase(), pageWidth / 2, y, { align: 'center' });
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(options.letterhead.address, pageWidth / 2, y, { align: 'center' });
    y += 4.5;
    doc.text(options.letterhead.contact, pageWidth / 2, y, { align: 'center' });
    y += 3;
    doc.setDrawColor(11, 31, 58);
    doc.setLineWidth(0.7);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;
  }

  if (options.title.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    const titleLines = doc.splitTextToSize(options.title.trim(), maxWidth);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 6 + 4;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);

  const paragraphs = options.body.split(/\r?\n/);
  for (const para of paragraphs) {
    const clean = para.replace(/^#{1,3}\s+/, '');
    const isHeading = /^#{1,3}\s+/.test(para.trim());
    doc.setFont('helvetica', isHeading ? 'bold' : 'normal');
    doc.setFontSize(isHeading ? 11.5 : 10.5);

    if (!clean.trim()) {
      y += 4;
      continue;
    }

    const wrapped = doc.splitTextToSize(clean, maxWidth);
    for (const line of wrapped) {
      if (y > pageHeight - 18) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, margin, y);
      y += 5.4;
    }
    y += 1.2;
  }

  if (options.tableData && options.tableData.length > 0) {
    y += 4;
    const cols = options.tableData[0].length || 1;
    const colWidth = maxWidth / cols;
    for (let r = 0; r < options.tableData.length; r++) {
      if (y > pageHeight - 20) {
        doc.addPage();
        y = 18;
      }
      const row = options.tableData[r];
      doc.setFillColor(r === 0 ? 11 : 248, r === 0 ? 31 : 250, r === 0 ? 58 : 252);
      doc.rect(margin, y - 4, maxWidth, 7, 'F');
      doc.setTextColor(r === 0 ? 255 : 15, r === 0 ? 255 : 23, r === 0 ? 255 : 42);
      doc.setFont('helvetica', r === 0 ? 'bold' : 'normal');
      doc.setFontSize(9);
      row.forEach((cell, cIdx) => {
        const text = String(cell ?? '').slice(0, 26);
        doc.text(text, margin + cIdx * colWidth + 2, y);
      });
      y += 7;
    }
  }

  return doc.output('blob');
}

export async function buildStyledXlsxBlob(
  sheets: Array<{ name: string; rows: Array<Array<string | number>> }>
): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ALAMUDIN APSS OFFICE';
  wb.created = new Date();

  for (const sheet of sheets) {
    const safeName = sheet.name.replace(/[\\/*?:[\]]/g, '').slice(0, 31) || 'Sheet1';
    const ws = wb.addWorksheet(safeName);

    sheet.rows.forEach((row, rowIndex) => {
      const excelRow = ws.addRow(row);
      excelRow.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
        if (rowIndex === 0) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF0B1F3A' },
          };
          cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        }
      });
    });

    ws.columns.forEach((col) => {
      let maxLen = 12;
      col.eachCell?.({ includeEmpty: true }, (cell) => {
        const val = cell.value ? String(cell.value) : '';
        if (val.length + 3 > maxLen) maxLen = Math.min(val.length + 3, 45);
      });
      col.width = maxLen;
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export interface SlideDefinition {
  title: string;
  bullets: string[];
  notes?: string;
  layout?: 'title' | 'bullets' | 'two-column';
}

export async function buildPptxBlob(options: {
  deckTitle: string;
  subtitle?: string;
  theme: 'navy' | 'clean' | 'slate' | 'blue';
  slides: SlideDefinition[];
}): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'ALAMUDIN APSS OFFICE';
  pptx.title = options.deckTitle;

  const palette = {
    navy: { bg: '0B1F3A', titleBg: '0B1F3A', accent: '2563EB', text: '0F172A', lightText: 'FFFFFF' },
    clean: { bg: 'FFFFFF', titleBg: '1E3A8A', accent: '2563EB', text: '0F172A', lightText: 'FFFFFF' },
    slate: { bg: 'F8FAFC', titleBg: '1E293B', accent: '0284C7', text: '0F172A', lightText: 'F8FAFC' },
    blue: { bg: 'EFF6FF', titleBg: '1D4ED8', accent: '0F172A', text: '0F172A', lightText: 'FFFFFF' },
  }[options.theme];

  // Cover slide
  const cover = pptx.addSlide();
  cover.background = { color: palette.titleBg };
  cover.addText(options.deckTitle || 'Presentasi ALAMUDIN APSS OFFICE', {
    x: 0.8,
    y: 1.9,
    w: 8.4,
    h: 1.4,
    fontSize: 32,
    bold: true,
    color: palette.lightText,
    fontFace: 'Plus Jakarta Sans',
  });
  if (options.subtitle) {
    cover.addText(options.subtitle, {
      x: 0.8,
      y: 3.4,
      w: 8.4,
      h: 0.8,
      fontSize: 16,
      color: 'CBD5E1',
      fontFace: 'DM Sans',
    });
  }
  cover.addText('ALAMUDIN APSS OFFICE', {
    x: 0.8,
    y: 4.9,
    w: 5,
    h: 0.4,
    fontSize: 11,
    color: '94A3B8',
  });

  options.slides.forEach((s, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: 'FFFFFF' };
    // Top bar accent
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.85,
      fill: { color: palette.titleBg },
    });
    slide.addText(`${idx + 1}. ${s.title}`, {
      x: 0.6,
      y: 0.16,
      w: 8.8,
      h: 0.55,
      fontSize: 20,
      bold: true,
      color: 'FFFFFF',
    });

    const bullets = s.bullets.filter((b) => b.trim());
    if (s.layout === 'two-column' && bullets.length >= 2) {
      const mid = Math.ceil(bullets.length / 2);
      const left = bullets.slice(0, mid);
      const right = bullets.slice(mid);
      slide.addText(
        left.map((text) => ({ text, options: { bullet: true, breakLine: true } })),
        { x: 0.6, y: 1.2, w: 4.2, h: 3.8, fontSize: 15, color: palette.text, valign: 'top' }
      );
      slide.addText(
        right.map((text) => ({ text, options: { bullet: true, breakLine: true } })),
        { x: 5.2, y: 1.2, w: 4.2, h: 3.8, fontSize: 15, color: palette.text, valign: 'top' }
      );
    } else {
      slide.addText(
        bullets.map((text) => ({ text, options: { bullet: true, breakLine: true } })),
        { x: 0.6, y: 1.2, w: 8.8, h: 3.9, fontSize: 16, color: palette.text, valign: 'top' }
      );
    }

    if (s.notes) {
      slide.addNotes(s.notes);
    }
  });

  const out = await pptx.write({ outputType: 'blob' });
  return out as Blob;
}

export function buildSlidesPdfBlob(options: {
  deckTitle: string;
  subtitle?: string;
  slides: SlideDefinition[];
}): Blob {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [254, 142.88] });

  // Cover
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, 254, 142.88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text(doc.splitTextToSize(options.deckTitle, 210), 22, 56);
  if (options.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.setTextColor(203, 213, 225);
    doc.text(doc.splitTextToSize(options.subtitle, 210), 22, 86);
  }

  options.slides.forEach((s, idx) => {
    doc.addPage([254, 142.88], 'landscape');
    doc.setFillColor(11, 31, 58);
    doc.rect(0, 0, 254, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(`${idx + 1}. ${s.title}`, 16, 14);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    let y = 36;
    for (const b of s.bullets) {
      if (!b.trim()) continue;
      const lines = doc.splitTextToSize(`•  ${b}`, 220);
      doc.text(lines, 18, y);
      y += lines.length * 6.5 + 3;
      if (y > 128) break;
    }
  });

  return doc.output('blob');
}
