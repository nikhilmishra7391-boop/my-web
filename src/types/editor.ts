export type EditorToolMode = 'select' | 'edit-text' | 'add-text' | 'move' | 'add-image' | 'hand';

export type PdfFontFamily = 'helvetica' | 'times' | 'courier';

export type PdfTextAlign = 'left' | 'center' | 'right';

export interface EditorPageState {
  id: string;
  /** Identifies which loaded source PDF bytes buffer this page comes from ('primary' or imported id) */
  sourceId: string;
  /** 1-based page index inside that source PDF */
  sourcePageNumber: number;
  /** Additional clockwise rotation applied by the user */
  rotation: 0 | 90 | 180 | 270;
}

export interface PdfTextElement {
  kind: 'text';
  id: string;
  pageId: string;
  /** Links replacement directly to an extracted PDF text item so re-clicking edits in place instead of duplicating */
  sourceItemId?: string;
  text: string;
  /** Position in displayed top-left viewport coordinate space (PDF points at scale 1) */
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: PdfFontFamily;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: PdfTextAlign;
  color: string;
  /** When true, draws an opaque rectangle behind the text to replace original PDF text */
  coverOriginal: boolean;
  coverColor: string;
  originalText?: string;
  unsupportedWarning?: string;
}

export interface PdfImageElement {
  kind: 'image';
  id: string;
  pageId: string;
  name: string;
  dataUrl: string;
  mimeType: string;
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatio: number;
}

export type EditorOverlayElement = PdfTextElement | PdfImageElement;

export interface EditorSnapshot {
  pages: EditorPageState[];
  elements: EditorOverlayElement[];
}

export interface DetectedPdfTextItem {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: PdfFontFamily;
  bold: boolean;
  italic: boolean;
  hasUnsupportedChars: boolean;
  rawFontName?: string;
}

export interface ExportVerificationResult {
  valid: boolean;
  pageCount: number;
  expectedPageCount: number;
  byteLength: number;
  textSample: string;
  error?: string;
}

export interface AcroFormFieldDescriptor {
  name: string;
  kind: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'unknown';
  value: string | boolean;
  options?: string[];
  readOnly: boolean;
}

export interface SmartProfile {
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  address: string;
  city: string;
  country: string;
  date: string;
}

export interface ImageUploadItem {
  id: string;
  file: File;
  name: string;
  sizeFormatted: string;
  previewUrl: string;
  mimeType: string;
  rotation: 0 | 90 | 180 | 270;
  filter: ScanFilterMode;
  brightness: number;
  contrast: number;
}

export type ScanFilterMode = 'original' | 'grayscale' | 'bw' | 'brighten';
