import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { DetectedPdfTextItem } from '../../types/editor';

let workerConfigured = false;

export function ensurePdfJsWorker(): void {
  if (workerConfigured) return;
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
  workerConfigured = true;
}

const loadingTaskDestroyers = new WeakMap<PDFDocumentProxy, () => Promise<void>>();

/**
 * Always pass a cloned Uint8Array to pdfjs so the caller's bytes are never detached
 * when transferred to the Web Worker.
 */
export async function loadPdfDocument(sourceBytes: Uint8Array): Promise<PDFDocumentProxy> {
  ensurePdfJsWorker();
  const loadingTask = pdfjsLib.getDocument({
    data: sourceBytes.slice(),
    useSystemFonts: true,
  });
  const doc = await loadingTask.promise;
  loadingTaskDestroyers.set(doc, () => loadingTask.destroy());
  return doc;
}

export async function destroyPdfDocument(doc: PDFDocumentProxy | null | undefined): Promise<void> {
  if (!doc) return;
  const destroyer = loadingTaskDestroyers.get(doc);
  if (destroyer) {
    loadingTaskDestroyers.delete(doc);
    await destroyer();
    return;
  }
  await doc.cleanup();
}

export async function renderPdfPageToCanvas(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number,
  extraRotation = 0
): Promise<{ width: number; height: number; baseWidth: number; baseHeight: number }> {
  const page = await pdfDoc.getPage(pageNumber);
  const effectiveRotation = (page.rotate + extraRotation + 360) % 360;
  const baseViewport = page.getViewport({ scale: 1, rotation: effectiveRotation });
  const cssViewport = page.getViewport({ scale, rotation: effectiveRotation });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const renderViewport = page.getViewport({ scale: scale * dpr, rotation: effectiveRotation });

  canvas.width = Math.max(1, Math.floor(renderViewport.width));
  canvas.height = Math.max(1, Math.floor(renderViewport.height));
  canvas.style.width = `${Math.floor(cssViewport.width)}px`;
  canvas.style.height = `${Math.floor(cssViewport.height)}px`;

  const renderTask = page.render({
    canvas,
    viewport: renderViewport,
  });
  await renderTask.promise;

  return {
    width: cssViewport.width,
    height: cssViewport.height,
    baseWidth: baseViewport.width,
    baseHeight: baseViewport.height,
  };
}

export async function renderPdfPageToBlob(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  format: 'image/png' | 'image/jpeg',
  quality = 0.88,
  extraRotation = 0
): Promise<{ blob: Blob; width: number; height: number }> {
  const page = await pdfDoc.getPage(pageNumber);
  const effectiveRotation = (page.rotate + extraRotation + 360) % 360;
  const viewport = page.getViewport({ scale, rotation: effectiveRotation });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const ctx = canvas.getContext('2d');
  if (ctx && format === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  await page.render({
    canvas,
    viewport,
  }).promise;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to render PDF page to image.'));
      },
      format,
      format === 'image/jpeg' ? quality : undefined
    );
  });

  canvas.width = 0;
  canvas.height = 0;

  return { blob, width: Math.floor(viewport.width), height: Math.floor(viewport.height) };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Samples the real rendered PDF canvas around and inside a text item bounding box
 * to detect the true background color and true foreground ink color.
 */
export function sampleTextColorsFromCanvas(
  canvas: HTMLCanvasElement,
  box: { x: number; y: number; width: number; height: number },
  zoom: number
): { textColor: string; backgroundColor: string } {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width === 0 || canvas.height === 0) {
    return { textColor: '#172554', backgroundColor: '#FFFFFF' };
  }

  const ratioX = canvas.width / Math.max(1, parseFloat(canvas.style.width) || canvas.width);
  const ratioY = canvas.height / Math.max(1, parseFloat(canvas.style.height) || canvas.height);

  const sx = Math.max(0, Math.floor(box.x * zoom * ratioX) - 2);
  const sy = Math.max(0, Math.floor(box.y * zoom * ratioY) - 2);
  const sw = Math.max(1, Math.min(canvas.width - sx, Math.ceil(box.width * zoom * ratioX) + 4));
  const sh = Math.max(1, Math.min(canvas.height - sy, Math.ceil(box.height * zoom * ratioY) + 4));

  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(sx, sy, sw, sh).data;
  } catch {
    return { textColor: '#172554', backgroundColor: '#FFFFFF' };
  }

  // 1. Sample perimeter pixels to determine the true background color behind the text
  const bgBuckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  const recordBg = (px: number, py: number) => {
    const idx = (py * sw + px) * 4;
    if (data[idx + 3] < 200) return;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const key = `${r >> 3}-${g >> 3}-${b >> 3}`;
    const existing = bgBuckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += r;
      existing.g += g;
      existing.b += b;
    } else {
      bgBuckets.set(key, { count: 1, r, g, b });
    }
  };

  for (let x = 0; x < sw; x += 1) {
    recordBg(x, 0);
    recordBg(x, sh - 1);
  }
  for (let y = 1; y < sh - 1; y += 1) {
    recordBg(0, y);
    recordBg(sw - 1, y);
  }

  let bgR = 255;
  let bgG = 255;
  let bgB = 255;
  let bestBgCount = 0;
  for (const bucket of bgBuckets.values()) {
    if (bucket.count > bestBgCount) {
      bestBgCount = bucket.count;
      bgR = bucket.r / bucket.count;
      bgG = bucket.g / bucket.count;
      bgB = bucket.b / bucket.count;
    }
  }

  // 2. Collect interior pixels with significant color distance from background
  //    Pick the dominant ink bucket among the strongest-contrast pixels (avoids anti-aliased edge tinting).
  interface InkCandidate {
    dist: number;
    r: number;
    g: number;
    b: number;
  }
  const strongPixels: InkCandidate[] = [];
  let maxDist = 0;
  const step = sw * sh > 6000 ? 2 : 1;

  for (let y = 1; y < sh - 1; y += step) {
    for (let x = 1; x < sw - 1; x += step) {
      const idx = (y * sw + x) * 4;
      if (data[idx + 3] < 200) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      if (dist > maxDist) maxDist = dist;
      if (dist > 36) {
        strongPixels.push({ dist, r, g, b });
      }
    }
  }

  if (strongPixels.length === 0 || maxDist < 36) {
    return {
      textColor: '#172554',
      backgroundColor: rgbToHex(bgR, bgG, bgB),
    };
  }

  // Filter to the top 72% most saturated/contrasting ink pixels to avoid halo/AA blends
  const threshold = Math.max(40, maxDist * 0.72);
  const inkBuckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  for (const px of strongPixels) {
    if (px.dist < threshold) continue;
    const key = `${px.r >> 3}-${px.g >> 3}-${px.b >> 3}`;
    const existing = inkBuckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += px.r;
      existing.g += px.g;
      existing.b += px.b;
    } else {
      inkBuckets.set(key, { count: 1, r: px.r, g: px.g, b: px.b });
    }
  }

  let inkR = bgR > 128 ? 23 : 255;
  let inkG = bgG > 128 ? 37 : 255;
  let inkB = bgB > 128 ? 84 : 255;
  let bestInkCount = 0;

  for (const bucket of inkBuckets.values()) {
    if (bucket.count > bestInkCount) {
      bestInkCount = bucket.count;
      inkR = bucket.r / bucket.count;
      inkG = bucket.g / bucket.count;
      inkB = bucket.b / bucket.count;
    }
  }

  return {
    textColor: rgbToHex(inkR, inkG, inkB),
    backgroundColor: rgbToHex(bgR, bgG, bgB),
  };
}

function classifyFontStyle(
  fontName: string | undefined,
  fontStyleFamily: string | undefined
): { family: 'helvetica' | 'times' | 'courier'; bold: boolean; italic: boolean } {
  const combined = `${fontName ?? ''} ${fontStyleFamily ?? ''}`.toLowerCase();
  let family: 'helvetica' | 'times' | 'courier' = 'helvetica';
  if (/courier|mono|consolas|menlo/.test(combined)) {
    family = 'courier';
  } else if (/times|serif|georgia|garamond|cambria|palatino/.test(combined) && !/sans/.test(combined)) {
    family = 'times';
  }
  const bold = /bold|black|heavy|semibold|demi/.test(combined);
  const italic = /italic|oblique/.test(combined);
  return { family, bold, italic };
}

/**
 * Extracts real positioned text runs from the PDF page in top-left PDF point coordinates
 * aligned with the displayed viewport rotation, plus font classification & encoding checks.
 */
export async function extractPageTextItems(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  extraRotation = 0
): Promise<DetectedPdfTextItem[]> {
  const page = await pdfDoc.getPage(pageNumber);
  const effectiveRotation = (page.rotate + extraRotation + 360) % 360;
  const viewport = page.getViewport({ scale: 1, rotation: effectiveRotation });
  const textContent = await page.getTextContent();
  const styles = (textContent.styles ?? {}) as Record<
    string,
    { fontFamily?: string; ascent?: number; descent?: number }
  >;

  const items: DetectedPdfTextItem[] = [];

  for (let i = 0; i < textContent.items.length; i += 1) {
    const raw = textContent.items[i] as {
      str?: string;
      transform?: number[];
      width?: number;
      height?: number;
      fontName?: string;
    };
    const str = raw.str?.trim();
    if (!str || !raw.transform || raw.transform.length < 6) continue;

    const tx = pdfjsLib.Util.transform(viewport.transform, raw.transform);
    const fontHeight = Math.max(
      7,
      Math.hypot(tx[2], tx[3]) || Math.abs(raw.height || 0) || 12
    );
    const x = tx[4];
    const baselineY = tx[5];
    const width = Math.max(
      14,
      Math.abs(raw.width || 0) * viewport.scale || str.length * fontHeight * 0.52
    );
    const height = Math.max(fontHeight * 1.24, 13);
    const y = baselineY - fontHeight * 0.92;

    if (x + width < 0 || y + height < 0 || x > viewport.width || y > viewport.height) {
      continue;
    }

    const styleObj = raw.fontName ? styles[raw.fontName] : undefined;
    const { family, bold, italic } = classifyFontStyle(raw.fontName, styleObj?.fontFamily);
    // Flag characters outside WinAnsi / replacement glyphs honestly
    const hasUnsupportedChars = /[\uFFFD]|[^\x09\x0A\x0D\x20-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u00A0]/.test(
      str
    );

    items.push({
      id: `txt-${pageNumber}-${i}`,
      text: raw.str ?? str,
      x,
      y,
      width,
      height,
      fontSize: Math.round(Math.min(72, Math.max(7, fontHeight))),
      fontFamily: family,
      bold,
      italic,
      hasUnsupportedChars,
      rawFontName: raw.fontName,
    });
  }

  return items;
}
