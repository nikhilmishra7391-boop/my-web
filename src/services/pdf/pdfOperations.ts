import JSZip from 'jszip';
import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';
import type {
  AcroFormFieldDescriptor,
  EditorOverlayElement,
  EditorPageState,
  ExportVerificationResult,
  ImageUploadItem,
  PdfFontFamily,
  PdfImageElement,
  PdfTextElement,
  ScanFilterMode,
  SmartProfile,
} from '../../types/editor';
import { destroyPdfDocument, loadPdfDocument, renderPdfPageToBlob } from './pdfjsClient';

export function hexToRgbColor(hex: string) {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return rgb(r, g, b);
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return rgb(r, g, b);
    }
  }
  return rgb(0.09, 0.145, 0.33);
}

export function getBaseFileName(fileName: string): string {
  const clean = fileName.trim();
  const idx = clean.lastIndexOf('.');
  return idx > 0 ? clean.slice(0, idx) : clean || 'document';
}

export function downloadBytes(
  bytes: Uint8Array,
  filename: string,
  mimeType = 'application/pdf'
): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mimeType });
  downloadBlob(blob, filename);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Generates a clean 2-page sample PDF in memory using pdf-lib with real text and real AcroForm fields.
 */
export async function createSampleEditablePdf(): Promise<File> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const page1 = pdfDoc.addPage([595.28, 841.89]);
  page1.drawRectangle({
    x: 48,
    y: 730,
    width: 499,
    height: 62,
    color: rgb(0.94, 0.965, 1),
    borderColor: rgb(0.75, 0.85, 0.99),
    borderWidth: 1,
  });
  page1.drawText('Project Proposal & Document Brief', {
    x: 68,
    y: 760,
    size: 20,
    font: bold,
    color: rgb(0.09, 0.145, 0.33),
  });
  page1.drawText('Prepared for Workspace Review  |  Sample 2-Page PDF', {
    x: 68,
    y: 742,
    size: 10.5,
    font: regular,
    color: rgb(0.28, 0.33, 0.41),
  });

  page1.drawText('1. Executive Summary', {
    x: 48,
    y: 685,
    size: 14,
    font: bold,
    color: rgb(0.09, 0.145, 0.33),
  });
  const bodyLines = [
    'Use this sample document to test real PDF editing directly in your browser.',
    'Click Add Text to place new copy, or switch to Edit Text to replace any existing line.',
    'You can also drag, resize, copy, duplicate, delete, undo, redo, rotate, and export.',
  ];
  bodyLines.forEach((line, i) => {
    page1.drawText(line, {
      x: 48,
      y: 658 - i * 19,
      size: 11.5,
      font: regular,
      color: rgb(0.2, 0.25, 0.33),
    });
  });

  page1.drawText('2. Recipient Information (Fillable Form Fields)', {
    x: 48,
    y: 565,
    size: 14,
    font: bold,
    color: rgb(0.09, 0.145, 0.33),
  });

  const form = pdfDoc.getForm();
  const fieldDefs = [
    { label: 'Full Name', name: 'full_name', y: 525 },
    { label: 'Email Address', name: 'email_address', y: 472 },
    { label: 'Company', name: 'company', y: 419 },
    { label: 'Date', name: 'signature_date', y: 366 },
  ];

  for (const def of fieldDefs) {
    page1.drawText(def.label, {
      x: 48,
      y: def.y + 8,
      size: 10.5,
      font: bold,
      color: rgb(0.28, 0.33, 0.41),
    });
    const textField = form.createTextField(def.name);
    textField.addToPage(page1, {
      x: 180,
      y: def.y,
      width: 340,
      height: 28,
      backgroundColor: rgb(0.97, 0.98, 1),
      borderColor: rgb(0.58, 0.64, 0.72),
      borderWidth: 1,
    });
  }

  const agreeCheck = form.createCheckBox('agree_terms');
  agreeCheck.addToPage(page1, {
    x: 48,
    y: 312,
    width: 16,
    height: 16,
    borderColor: rgb(0.12, 0.25, 0.69),
    borderWidth: 1,
  });
  page1.drawText('I confirm that the details above are accurate for review.', {
    x: 74,
    y: 315,
    size: 11,
    font: regular,
    color: rgb(0.2, 0.25, 0.33),
  });

  page1.drawText('Page 1 of 2', {
    x: 268,
    y: 36,
    size: 9.5,
    font: regular,
    color: rgb(0.39, 0.45, 0.55),
  });

  const page2 = pdfDoc.addPage([595.28, 841.89]);
  page2.drawText('3. Deliverables Schedule', {
    x: 48,
    y: 760,
    size: 16,
    font: bold,
    color: rgb(0.09, 0.145, 0.33),
  });
  const milestones = [
    ['Phase 01', 'Homepage, responsive navigation, and drag-and-drop upload'],
    ['Phase 02', 'Real PDF rendering, text editing, images, and page tools'],
    ['Phase 03', 'Merge, split, compress, rotate, scan, and image conversion'],
    ['Phase 04', 'Cloud authentication and saved document history'],
  ];
  milestones.forEach(([phase, desc], idx) => {
    const y = 708 - idx * 46;
    page2.drawRectangle({
      x: 48,
      y: y - 10,
      width: 499,
      height: 36,
      color: idx % 2 === 0 ? rgb(0.97, 0.98, 0.99) : rgb(1, 1, 1),
      borderColor: rgb(0.89, 0.91, 0.94),
      borderWidth: 0.75,
    });
    page2.drawText(phase, {
      x: 62,
      y: y + 3,
      size: 10.5,
      font: bold,
      color: rgb(0.12, 0.25, 0.69),
    });
    page2.drawText(desc, {
      x: 140,
      y: y + 3,
      size: 10.5,
      font: regular,
      color: rgb(0.2, 0.25, 0.33),
    });
  });

  page2.drawText('Notes: Try reordering this page before Page 1 or rotating it 90 degrees.', {
    x: 48,
    y: 490,
    size: 11,
    font: regular,
    color: rgb(0.28, 0.33, 0.41),
  });

  page2.drawText('Page 2 of 2', {
    x: 268,
    y: 36,
    size: 9.5,
    font: regular,
    color: rgb(0.39, 0.45, 0.55),
  });

  const pdfBytes = await pdfDoc.save();
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);
  return new File([copy], 'sample-proposal.pdf', { type: 'application/pdf' });
}

function resolveFontName(family: PdfFontFamily, bold: boolean, italic: boolean): StandardFonts {
  if (family === 'times') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (family === 'courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

/**
 * Converts a point from displayed top-left viewport coordinates (with `totalRotation` degrees CW)
 * back into unrotated PDF bottom-left coordinates used by `pdf-lib`.
 */
function viewportPointToPdfCoords(
  vx: number,
  vy: number,
  rawW: number,
  rawH: number,
  totalRotation: number
): { x: number; y: number } {
  const rot = ((totalRotation % 360) + 360) % 360;
  if (rot === 90) {
    return { x: vy, y: vx };
  }
  if (rot === 180) {
    return { x: rawW - vx, y: vy };
  }
  if (rot === 270) {
    return { x: rawW - vy, y: rawH - vx };
  }
  return { x: vx, y: rawH - vy };
}

/**
 * Safely encodes characters unsupported by WinAnsi (standard PDF fonts) by replacing smart quotes/dashes.
 */
function sanitizeForWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '?');
}

async function dataUrlToEmbeddedImage(
  outDoc: PDFDocument,
  el: PdfImageElement
): Promise<Awaited<ReturnType<typeof outDoc.embedPng>>> {
  const response = await fetch(el.dataUrl);
  const rawBlob = await response.blob();

  if (el.mimeType === 'image/png') {
    const bytes = new Uint8Array(await rawBlob.arrayBuffer());
    return outDoc.embedPng(bytes);
  }
  if (el.mimeType === 'image/jpeg' || el.mimeType === 'image/jpg') {
    const bytes = new Uint8Array(await rawBlob.arrayBuffer());
    return outDoc.embedJpg(bytes);
  }

  // Convert WebP or other formats cleanly to PNG via canvas
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const node = new Image();
    node.onload = () => resolve(node);
    node.onerror = () => reject(new Error(`Could not decode image "${el.name}".`));
    node.src = el.dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable for image embedding.');
  ctx.drawImage(img, 0, 0);
  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image conversion failed.'))), 'image/png');
  });
  canvas.width = 0;
  canvas.height = 0;
  return outDoc.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
}

/**
 * Exports a genuine edited PDF using pdf-lib with ZERO watermarks.
 * Supports multiple source PDFs (for imported pages), reorder, delete, rotation,
 * whiteout covers, text formatting (bold, italic, underline, align, color, font), and embedded images.
 */
export async function exportEditedPdf(
  sources: Record<string, Uint8Array>,
  pages: EditorPageState[],
  elements: EditorOverlayElement[]
): Promise<Uint8Array> {
  if (pages.length === 0) {
    throw new Error('Cannot export an empty document. Keep at least one page.');
  }

  const loadedSources = new Map<string, PDFDocument>();
  for (const [sourceId, bytes] of Object.entries(sources)) {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    loadedSources.set(sourceId, doc);
  }

  const outDoc = await PDFDocument.create();
  const primaryDoc = loadedSources.get('primary');
  const title = primaryDoc?.getTitle();
  if (title) outDoc.setTitle(title);

  const fontCache = new Map<StandardFonts, Awaited<ReturnType<typeof outDoc.embedFont>>>();
  const getFont = async (family: PdfFontFamily, bold: boolean, italic: boolean) => {
    const key = resolveFontName(family, bold, italic);
    const cached = fontCache.get(key);
    if (cached) return cached;
    const embedded = await outDoc.embedFont(key);
    fontCache.set(key, embedded);
    return embedded;
  };

  for (const pageState of pages) {
    const srcDoc = loadedSources.get(pageState.sourceId);
    if (!srcDoc) continue;
    const srcIdx = pageState.sourcePageNumber - 1;
    if (srcIdx < 0 || srcIdx >= srcDoc.getPageCount()) continue;

    const [copiedPage] = await outDoc.copyPages(srcDoc, [srcIdx]);
    const existingRotation = copiedPage.getRotation().angle || 0;
    const totalRotation = (existingRotation + pageState.rotation + 360) % 360;
    copiedPage.setRotation(degrees(totalRotation));

    const { width: rawW, height: rawH } = copiedPage.getSize();
    const pageElements = elements.filter((el) => el.pageId === pageState.id);

    for (const el of pageElements) {
      if (el.kind === 'image') {
        const embedded = await dataUrlToEmbeddedImage(outDoc, el);
        const anchor = viewportPointToPdfCoords(el.x, el.y + el.height, rawW, rawH, totalRotation);
        copiedPage.drawImage(embedded, {
          x: anchor.x,
          y: anchor.y,
          width: el.width,
          height: el.height,
          rotate: degrees(totalRotation),
        });
        continue;
      }

      const textEl = el as PdfTextElement;
      const font = await getFont(textEl.fontFamily, textEl.bold, textEl.italic);
      const color = hexToRgbColor(textEl.color);
      const lineHeight = textEl.fontSize * 1.24;
      const lines = sanitizeForWinAnsi(textEl.text.replace(/\r\n/g, '\n')).split('\n');

      if (textEl.coverOriginal) {
        const coverCol = hexToRgbColor(textEl.coverColor || '#FFFFFF');
        const p1 = viewportPointToPdfCoords(textEl.x - 1, textEl.y - 1, rawW, rawH, totalRotation);
        const p2 = viewportPointToPdfCoords(
          textEl.x + textEl.width + 2,
          textEl.y + Math.max(textEl.height, lines.length * lineHeight) + 2,
          rawW,
          rawH,
          totalRotation
        );
        copiedPage.drawRectangle({
          x: Math.min(p1.x, p2.x),
          y: Math.min(p1.y, p2.y),
          width: Math.abs(p2.x - p1.x),
          height: Math.abs(p2.y - p1.y),
          color: coverCol,
        });
      }

      lines.forEach((line, idx) => {
        if (!line) return;
        const measuredWidth = font.widthOfTextAtSize(line, textEl.fontSize);
        let vx = textEl.x;
        if (textEl.align === 'center') {
          vx = textEl.x + Math.max(0, (textEl.width - measuredWidth) / 2);
        } else if (textEl.align === 'right') {
          vx = textEl.x + Math.max(0, textEl.width - measuredWidth);
        }

        const baselineVy = textEl.y + textEl.fontSize * 0.9 + idx * lineHeight;
        const pos = viewportPointToPdfCoords(vx, baselineVy, rawW, rawH, totalRotation);

        copiedPage.drawText(line, {
          x: pos.x,
          y: pos.y,
          size: textEl.fontSize,
          font,
          color,
          rotate: degrees(totalRotation),
        });

        if (textEl.underline) {
          const lineStart = viewportPointToPdfCoords(vx, baselineVy + 1.8, rawW, rawH, totalRotation);
          const lineEnd = viewportPointToPdfCoords(
            vx + measuredWidth,
            baselineVy + 1.8,
            rawW,
            rawH,
            totalRotation
          );
          copiedPage.drawLine({
            start: lineStart,
            end: lineEnd,
            thickness: Math.max(0.75, textEl.fontSize * 0.06),
            color,
          });
        }
      });
    }

    outDoc.addPage(copiedPage);
  }

  return outDoc.save({ useObjectStreams: true });
}

/**
 * Reopens the exported PDF bytes with pdfjs-dist to genuinely verify structure, page count,
 * and readable content before telling the user export succeeded.
 */
export async function verifyExportedPdf(
  exportedBytes: Uint8Array,
  expectedPageCount: number
): Promise<ExportVerificationResult> {
  try {
    const verifyDoc = await loadPdfDocument(exportedBytes);
    try {
      const pageCount = verifyDoc.numPages;
      const firstPage = await verifyDoc.getPage(1);
      const tc = await firstPage.getTextContent();
      const textSample = tc.items
        .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
        .join(' ')
        .trim()
        .slice(0, 140);

      if (pageCount !== expectedPageCount) {
        return {
          valid: false,
          pageCount,
          expectedPageCount,
          byteLength: exportedBytes.byteLength,
          textSample,
          error: `Expected ${expectedPageCount} pages in exported PDF, found ${pageCount}.`,
        };
      }

      return {
        valid: true,
        pageCount,
        expectedPageCount,
        byteLength: exportedBytes.byteLength,
        textSample,
      };
    } finally {
      await destroyPdfDocument(verifyDoc);
    }
  } catch (err) {
    return {
      valid: false,
      pageCount: 0,
      expectedPageCount,
      byteLength: exportedBytes.byteLength,
      textSample: '',
      error: err instanceof Error ? err.message : 'Unable to verify exported PDF structure.',
    };
  }
}

export async function mergePdfFiles(files: Array<{ bytes: Uint8Array }>): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const item of files) {
    const src = await PDFDocument.load(item.bytes, { ignoreEncryption: true });
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    copied.forEach((page) => merged.addPage(page));
  }
  return merged.save({ useObjectStreams: true });
}

export function parsePageRanges(input: string, maxPages: number): number[] {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Enter at least one page number or range (for example: 1-3, 5).');
  }
  const result: number[] = [];
  const seen = new Set<number>();
  const parts = trimmed.split(',');

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > maxPages || end > maxPages) {
        throw new Error(`Range "${part}" is outside the document (1–${maxPages}).`);
      }
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        if (!seen.has(p)) {
          seen.add(p);
          result.push(p);
        }
      }
    } else if (/^\d+$/.test(part)) {
      const p = Number(part);
      if (p < 1 || p > maxPages) {
        throw new Error(`Page ${p} is outside the document (1–${maxPages}).`);
      }
      if (!seen.has(p)) {
        seen.add(p);
        result.push(p);
      }
    } else {
      throw new Error(`Invalid page entry "${part}". Use numbers and ranges like 1-3, 5.`);
    }
  }

  if (result.length === 0) {
    throw new Error('No valid pages were selected.');
  }
  return result;
}

export async function extractPdfPages(
  sourceBytes: Uint8Array,
  pageNumbers: number[]
): Promise<Uint8Array> {
  const src = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const indices = pageNumbers.map((n) => n - 1).filter((idx) => idx >= 0 && idx < src.getPageCount());
  const copied = await out.copyPages(src, indices);
  copied.forEach((p) => out.addPage(p));
  return out.save({ useObjectStreams: true });
}

export async function splitPdfToAllPagesZip(
  sourceBytes: Uint8Array,
  originalName: string
): Promise<Blob> {
  const src = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const zip = new JSZip();
  const baseName = getBaseFileName(originalName);
  const total = src.getPageCount();

  for (let i = 0; i < total; i += 1) {
    const single = await PDFDocument.create();
    const [page] = await single.copyPages(src, [i]);
    single.addPage(page);
    const bytes = await single.save({ useObjectStreams: true });
    const padded = String(i + 1).padStart(String(total).length, '0');
    zip.file(`${baseName}-page-${padded}.pdf`, bytes);
  }

  return zip.generateAsync({ type: 'blob' });
}

export type CompressionProfile = 'structural' | 'balanced' | 'strong';

export interface CompressionResult {
  bytes: Uint8Array;
  originalSize: number;
  outputSize: number;
  savingsPercent: number;
  usedFallbackOriginal: boolean;
  note: string;
}

export async function compressPdfBytes(
  sourceBytes: Uint8Array,
  profile: CompressionProfile
): Promise<CompressionResult> {
  const originalSize = sourceBytes.byteLength;

  if (profile === 'structural') {
    const doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
    const optimized = await doc.save({ useObjectStreams: true });
    const outputSize = optimized.byteLength;
    const saved = originalSize - outputSize;
    if (saved <= 0) {
      return {
        bytes: sourceBytes.slice(),
        originalSize,
        outputSize: originalSize,
        savingsPercent: 0,
        usedFallbackOriginal: true,
        note: 'This PDF is already structurally compact. Try Balanced or Strong mode to downscale heavy embedded images.',
      };
    }
    return {
      bytes: optimized,
      originalSize,
      outputSize,
      savingsPercent: Math.round((saved / originalSize) * 100),
      usedFallbackOriginal: false,
      note: 'Structural optimization preserved selectable vector text and reduced object stream overhead.',
    };
  }

  const scale = profile === 'balanced' ? 1.35 : 1.0;
  const quality = profile === 'balanced' ? 0.68 : 0.46;
  const pdfJsDoc = await loadPdfDocument(sourceBytes);
  const outDoc = await PDFDocument.create();

  try {
    for (let p = 1; p <= pdfJsDoc.numPages; p += 1) {
      const page = await pdfJsDoc.getPage(p);
      const baseViewport = page.getViewport({ scale: 1 });
      const { blob } = await renderPdfPageToBlob(pdfJsDoc, p, scale, 'image/jpeg', quality);
      const jpgBytes = new Uint8Array(await blob.arrayBuffer());
      const embedded = await outDoc.embedJpg(jpgBytes);
      const newPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
      newPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
    }
  } finally {
    await destroyPdfDocument(pdfJsDoc);
  }

  const outBytes = await outDoc.save({ useObjectStreams: true });
  const outputSize = outBytes.byteLength;
  const saved = originalSize - outputSize;

  if (saved <= 0) {
    return {
      bytes: sourceBytes.slice(),
      originalSize,
      outputSize: originalSize,
      savingsPercent: 0,
      usedFallbackOriginal: true,
      note: 'The original vector PDF was already smaller than the rasterized copy, so the original file was kept.',
    };
  }

  return {
    bytes: outBytes,
    originalSize,
    outputSize,
    savingsPercent: Math.round((saved / originalSize) * 100),
    usedFallbackOriginal: false,
    note: `Re-encoded ${profile === 'balanced' ? 'at balanced quality' : 'for smallest size'} using real JPEG page compression.`,
  };
}

export async function rotatePdfDocument(
  sourceBytes: Uint8Array,
  extraRotations: number[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const pages = doc.getPages();
  pages.forEach((page, idx) => {
    const extra = extraRotations[idx] ?? 0;
    const current = page.getRotation().angle || 0;
    page.setRotation(degrees((current + extra + 360) % 360));
  });
  return doc.save({ useObjectStreams: true });
}

async function renderImageToCanvasBytes(
  item: ImageUploadItem,
  options: { applyScanFilter?: boolean; format: 'image/jpeg' | 'image/png'; quality?: number }
): Promise<{ bytes: Uint8Array; width: number; height: number; isPng: boolean }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Unable to read image "${item.name}".`));
    el.src = item.previewUrl;
  });

  const rot = ((item.rotation % 360) + 360) % 360;
  const swap = rot === 90 || rot === 270;
  const targetW = swap ? img.naturalHeight : img.naturalWidth;
  const targetH = swap ? img.naturalWidth : img.naturalHeight;

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable.');

  if (options.format === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
  }

  ctx.save();
  ctx.translate(targetW / 2, targetH / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();

  if (options.applyScanFilter) {
    applyScanFilterToCanvas(ctx, targetW, targetH, item.filter, item.brightness, item.contrast);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (res) => (res ? resolve(res) : reject(new Error('Failed to encode image.'))),
      options.format,
      options.format === 'image/jpeg' ? options.quality ?? 0.9 : undefined
    );
  });

  canvas.width = 0;
  canvas.height = 0;

  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    width: targetW,
    height: targetH,
    isPng: options.format === 'image/png',
  };
}

function applyScanFilterToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  filter: ScanFilterMode,
  brightnessPct: number,
  contrastPct: number
): void {
  if (filter === 'original' && brightnessPct === 100 && contrastPct === 100) return;

  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;
  const bFactor = brightnessPct / 100;
  const cFactor = contrastPct / 100;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (filter === 'brighten') {
      r = Math.min(255, r * 1.12 + 12);
      g = Math.min(255, g * 1.12 + 12);
      b = Math.min(255, b * 1.12 + 12);
    }

    r = (r - 128) * cFactor + 128 * bFactor;
    g = (g - 128) * cFactor + 128 * bFactor;
    b = (b - 128) * cFactor + 128 * bFactor;

    if (filter === 'grayscale' || filter === 'bw') {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (filter === 'bw') {
        const val = lum > 160 ? 255 : 24;
        r = val;
        g = val;
        b = val;
      } else {
        const clean = Math.max(0, Math.min(255, lum));
        r = clean;
        g = clean;
        b = clean;
      }
    }

    d[i] = Math.max(0, Math.min(255, r));
    d[i + 1] = Math.max(0, Math.min(255, g));
    d[i + 2] = Math.max(0, Math.min(255, b));
  }

  ctx.putImageData(imageData, 0, 0);
}

export async function buildPdfFromImages(
  items: ImageUploadItem[],
  options: {
    pageSize: 'a4' | 'letter' | 'fit';
    orientation: 'portrait' | 'landscape';
    marginPt: number;
    applyScanFilter?: boolean;
  }
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();

  for (const item of items) {
    const isPngInput = item.mimeType === 'image/png' && !options.applyScanFilter;
    const processed = await renderImageToCanvasBytes(item, {
      applyScanFilter: options.applyScanFilter,
      format: isPngInput ? 'image/png' : 'image/jpeg',
      quality: 0.9,
    });

    const embedded = processed.isPng
      ? await outDoc.embedPng(processed.bytes)
      : await outDoc.embedJpg(processed.bytes);

    if (options.pageSize === 'fit') {
      const page = outDoc.addPage([
        processed.width + options.marginPt * 2,
        processed.height + options.marginPt * 2,
      ]);
      page.drawImage(embedded, {
        x: options.marginPt,
        y: options.marginPt,
        width: processed.width,
        height: processed.height,
      });
    } else {
      const baseW = options.pageSize === 'a4' ? 595.28 : 612;
      const baseH = options.pageSize === 'a4' ? 841.89 : 792;
      const pageW = options.orientation === 'landscape' ? baseH : baseW;
      const pageH = options.orientation === 'landscape' ? baseW : baseH;
      const maxW = Math.max(10, pageW - options.marginPt * 2);
      const maxH = Math.max(10, pageH - options.marginPt * 2);
      const scale = Math.min(maxW / processed.width, maxH / processed.height);
      const drawW = processed.width * scale;
      const drawH = processed.height * scale;

      const page = outDoc.addPage([pageW, pageH]);
      page.drawImage(embedded, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }

  return outDoc.save({ useObjectStreams: true });
}

export async function exportPdfPagesAsImages(
  sourceBytes: Uint8Array,
  pageNumbers: number[],
  format: 'image/png' | 'image/jpeg',
  scale: number,
  originalName: string
): Promise<{ blob: Blob; filename: string }> {
  const pdfJsDoc = await loadPdfDocument(sourceBytes);
  const ext = format === 'image/png' ? 'png' : 'jpg';
  const baseName = getBaseFileName(originalName);

  try {
    if (pageNumbers.length === 1) {
      const { blob } = await renderPdfPageToBlob(pdfJsDoc, pageNumbers[0], scale, format, 0.92);
      return { blob, filename: `${baseName}-page-${pageNumbers[0]}.${ext}` };
    }

    const zip = new JSZip();
    for (const p of pageNumbers) {
      const { blob } = await renderPdfPageToBlob(pdfJsDoc, p, scale, format, 0.92);
      zip.file(
        `${baseName}-page-${String(p).padStart(String(pdfJsDoc.numPages).length, '0')}.${ext}`,
        blob
      );
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return { blob: zipBlob, filename: `${baseName}-images.zip` };
  } finally {
    await destroyPdfDocument(pdfJsDoc);
  }
}

export async function readAcroFormFields(
  sourceBytes: Uint8Array
): Promise<AcroFormFieldDescriptor[]> {
  const doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const fields = form.getFields();

  return fields.map((field) => {
    const name = field.getName();
    const readOnly = field.isReadOnly();
    if (field instanceof PDFTextField) {
      return { name, kind: 'text', value: field.getText() ?? '', readOnly };
    }
    if (field instanceof PDFCheckBox) {
      return { name, kind: 'checkbox', value: field.isChecked(), readOnly };
    }
    if (field instanceof PDFDropdown) {
      const selected = field.getSelected();
      return {
        name,
        kind: 'dropdown',
        value: selected[0] ?? '',
        options: field.getOptions(),
        readOnly,
      };
    }
    if (field instanceof PDFRadioGroup) {
      return {
        name,
        kind: 'radio',
        value: field.getSelected() ?? '',
        options: field.getOptions(),
        readOnly,
      };
    }
    return { name, kind: 'unknown', value: '', readOnly };
  });
}

export function matchSmartProfileToField(fieldName: string, profile: SmartProfile): string | null {
  const normalized = fieldName.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (
    /fullname|yourname|^name$|recipientname|applicantname/.test(normalized) &&
    profile.fullName
  ) {
    return profile.fullName;
  }
  if (/firstname|givenname|fname/.test(normalized) && profile.firstName) {
    return profile.firstName;
  }
  if (/lastname|surname|familyname|lname/.test(normalized) && profile.lastName) {
    return profile.lastName;
  }
  if (/email|mail/.test(normalized) && profile.email) {
    return profile.email;
  }
  if (/phone|mobile|tel|contactnumber/.test(normalized) && profile.phone) {
    return profile.phone;
  }
  if (/company|organization|org|business|employer/.test(normalized) && profile.company) {
    return profile.company;
  }
  if (/address|street/.test(normalized) && profile.address) {
    return profile.address;
  }
  if (/city|town/.test(normalized) && profile.city) {
    return profile.city;
  }
  if (/country|nation/.test(normalized) && profile.country) {
    return profile.country;
  }
  if (/date|signedon|today/.test(normalized) && profile.date) {
    return profile.date;
  }
  return null;
}

export async function fillAcroFormFields(
  sourceBytes: Uint8Array,
  values: Record<string, string | boolean>,
  flatten = false
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const fields = form.getFields();

  for (const field of fields) {
    const name = field.getName();
    if (!(name in values)) continue;
    const val = values[name];

    try {
      if (field instanceof PDFTextField && typeof val === 'string') {
        field.setText(val);
      } else if (field instanceof PDFCheckBox && typeof val === 'boolean') {
        if (val) field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown && typeof val === 'string' && val) {
        field.select(val);
      } else if (field instanceof PDFRadioGroup && typeof val === 'string' && val) {
        field.select(val);
      }
    } catch {
      // Skip incompatible field values without corrupting remaining fields
    }
  }

  if (flatten) {
    form.flatten();
  }
  return doc.save({ useObjectStreams: true });
}
