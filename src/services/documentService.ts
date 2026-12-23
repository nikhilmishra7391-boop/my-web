import { BRAND } from '../config/brand';
import type { LocalDocumentItem } from '../types/documents';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  return `${value >= 10 || exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`;
}

export function formatFileDate(timestampMs: number): string {
  if (!timestampMs) return 'Unknown date';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestampMs));
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx === -1) return '';
  return name.slice(idx).toLowerCase();
}

async function inspectPdfMetadata(
  file: File
): Promise<{ pdfVersion: string | null; estimatedPageCount: number | null; warning: string | null }> {
  try {
    // Inspect the header first to confirm a genuine PDF signature
    const headerSlice = await file.slice(0, 64).text();
    const versionMatch = headerSlice.match(/%PDF-(\d+\.\d+)/);
    const pdfVersion = versionMatch ? versionMatch[1] : null;

    if (!pdfVersion) {
      return {
        pdfVersion: null,
        estimatedPageCount: null,
        warning: 'File uses a .pdf extension, but a standard PDF header (%PDF-) was not detected.',
      };
    }

    // For reasonable file sizes (<= 15 MB), scan bytes locally for an approximate /Type /Page count.
    if (file.size <= 15 * 1024 * 1024) {
      const buffer = await file.arrayBuffer();
      const latinDecoder = new TextDecoder('latin1');
      const content = latinDecoder.decode(buffer);
      const matches = content.match(/\/Type\s*\/Page(?![a-zA-Z])/g);
      const estimatedPageCount = matches && matches.length > 0 ? matches.length : null;
      return { pdfVersion, estimatedPageCount, warning: null };
    }

    return { pdfVersion, estimatedPageCount: null, warning: null };
  } catch {
    return {
      pdfVersion: null,
      estimatedPageCount: null,
      warning: 'Could not read document header in the browser.',
    };
  }
}

export interface ProcessFileResult {
  items: LocalDocumentItem[];
  errors: string[];
}

export async function inspectSelectedFiles(
  fileList: FileList | File[],
  options: {
    acceptedMimeTypes?: string[];
    acceptedExtensions?: string[];
    maxFiles?: number;
  } = {}
): Promise<ProcessFileResult> {
  const acceptedMimeTypes = options.acceptedMimeTypes ?? ['application/pdf'];
  const acceptedExtensions = options.acceptedExtensions ?? ['.pdf'];
  const maxBytes = BRAND.uploadLimitMB * 1024 * 1024;
  const files = Array.from(fileList);

  const limitedFiles = options.maxFiles ? files.slice(0, options.maxFiles) : files;
  const items: LocalDocumentItem[] = [];
  const errors: string[] = [];

  if (options.maxFiles && files.length > options.maxFiles) {
    errors.push(`Only ${options.maxFiles} file${options.maxFiles === 1 ? '' : 's'} can be queued at a time.`);
  }

  for (const file of limitedFiles) {
    const ext = getFileExtension(file.name);
    const mimeMatches = file.type ? acceptedMimeTypes.includes(file.type) : false;
    const extMatches = acceptedExtensions.includes(ext);

    if (!mimeMatches && !extMatches) {
      errors.push(`"${file.name}" is not a supported format (${acceptedExtensions.join(', ')}).`);
      continue;
    }

    if (file.size === 0) {
      errors.push(`"${file.name}" is empty and cannot be previewed.`);
      continue;
    }

    if (file.size > maxBytes) {
      errors.push(`"${file.name}" exceeds the ${BRAND.uploadLimitMB} MB local upload limit.`);
      continue;
    }

    const isPdf = file.type === 'application/pdf' || ext === '.pdf';
    const isImage = file.type.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);

    let pdfVersion: string | null = null;
    let estimatedPageCount: number | null = null;
    let validationWarning: string | null = null;

    if (isPdf) {
      const inspection = await inspectPdfMetadata(file);
      pdfVersion = inspection.pdfVersion;
      estimatedPageCount = inspection.estimatedPageCount;
      validationWarning = inspection.warning;
    }

    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    items.push({
      id,
      file,
      name: file.name,
      sizeBytes: file.size,
      sizeFormatted: formatBytes(file.size),
      mimeType: file.type || (isPdf ? 'application/pdf' : 'application/octet-stream'),
      extension: ext || (isPdf ? '.pdf' : ''),
      lastModifiedFormatted: formatFileDate(file.lastModified),
      isPdf,
      isImage,
      pdfVersion,
      estimatedPageCount,
      previewUrl: URL.createObjectURL(file),
      validationWarning,
    });
  }

  return { items, errors };
}

export function releaseDocumentPreview(item: LocalDocumentItem): void {
  if (item.previewUrl) {
    URL.revokeObjectURL(item.previewUrl);
  }
}
