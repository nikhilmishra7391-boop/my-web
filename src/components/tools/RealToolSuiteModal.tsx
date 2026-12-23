import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FilePenLine,
  FileText,
  Info,
  Loader2,
  RotateCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { PdfToolDefinition } from '../../../shared/toolsCatalog';
import type { AcroFormFieldDescriptor, ImageUploadItem, ScanFilterMode, SmartProfile } from '../../types/editor';
import type { LocalDocumentItem } from '../../types/documents';
import { formatBytes } from '../../services/documentService';
import { destroyPdfDocument, loadPdfDocument } from '../../services/pdf/pdfjsClient';
import {
  buildPdfFromImages,
  compressPdfBytes,
  downloadBlob,
  downloadBytes,
  exportPdfPagesAsImages,
  extractPdfPages,
  fillAcroFormFields,
  getBaseFileName,
  matchSmartProfileToField,
  mergePdfFiles,
  parsePageRanges,
  readAcroFormFields,
  rotatePdfDocument,
  splitPdfToAllPagesZip,
  type CompressionProfile,
  type CompressionResult,
} from '../../services/pdf/pdfOperations';
import { useTrackedDownload } from '../../hooks/useTrackedDownload';
import { ToolIcon } from '../ToolIcon';

interface RealToolSuiteModalProps {
  tool: PdfToolDefinition | null;
  initialFile?: LocalDocumentItem | null;
  onClose: () => void;
  onOpenInEditor: (file: File) => void;
}

export function RealToolSuiteModal({
  tool,
  initialFile,
  onClose,
  onOpenInEditor,
}: RealToolSuiteModalProps) {
  useEffect(() => {
    if (!tool) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool, onClose]);

  if (!tool) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#172554]/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="real-tool-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-white border border-[#E2E8F0] shadow-panel flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#1E40AF] shrink-0">
              <ToolIcon icon={tool.icon} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="real-tool-title"
                className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#172554] truncate"
              >
                {tool.name}
              </h2>
              <p className="text-[12px] text-[#64748B]">{tool.category}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${tool.name}`}
            className="w-9 h-9 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#475569] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {tool.id === 'merge-pdf' ? <MergePdfTool initialFile={initialFile} /> : null}
          {tool.id === 'split-pdf' ? <SplitPdfTool initialFile={initialFile} /> : null}
          {tool.id === 'compress-pdf' || tool.id === 'small-pdf' ? (
            <CompressPdfTool initialFile={initialFile} />
          ) : null}
          {tool.id === 'rotate-pdf' ? <RotatePdfTool initialFile={initialFile} /> : null}
          {tool.id === 'image-to-pdf' ? <ImageToPdfTool mode="image" /> : null}
          {tool.id === 'scan-document' ? <ImageToPdfTool mode="scan" /> : null}
          {tool.id === 'pdf-to-image' ? <PdfToImageTool initialFile={initialFile} /> : null}
          {tool.id === 'ai-pdf-filler' ? (
            <AiPdfFillerTool
              initialFile={initialFile}
              onOpenInEditor={(f) => {
                onClose();
                onOpenInEditor(f);
              }}
            />
          ) : null}
          {tool.id === 'protect-pdf' ? (
            <ProtectPdfNotice
              initialFile={initialFile}
              onOpenInEditor={(f) => {
                onClose();
                onOpenInEditor(f);
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared file picker + status banners                                 */
/* ------------------------------------------------------------------ */

function StatusBanner({ error, success }: { error?: string | null; success?: string | null }) {
  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-[13px] text-red-900"
      >
        <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
        <p>{error}</p>
      </div>
    );
  }
  if (success) {
    return (
      <div
        role="status"
        className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 flex items-start gap-2.5 text-[13px] text-[#172554]"
      >
        <CheckCircle2 className="w-4 h-4 text-[#1E40AF] mt-0.5 shrink-0" />
        <p>{success}</p>
      </div>
    );
  }
  return null;
}

function SinglePdfDropPicker({
  file,
  pageCount,
  onSelect,
  label = 'Choose a PDF file',
}: {
  file: File | null;
  pageCount: number | null;
  onSelect: (file: File) => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onSelect(picked);
          if (inputRef.current) inputRef.current.value = '';
        }}
        className="sr-only"
      />
      {!file ? (
        <div className="rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
          <Upload className="w-6 h-6 mx-auto text-[#1E40AF]" />
          <p className="mt-2.5 text-[14px] font-semibold text-[#172554]">{label}</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-4 px-5 py-2.5 rounded-lg bg-[#1E40AF] hover:bg-[#172554] text-white text-[13px] font-semibold cursor-pointer"
          >
            Select PDF
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="w-5 h-5 text-[#1E40AF] shrink-0" />
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#172554] truncate">{file.name}</p>
              <p className="text-[12px] text-[#64748B] font-mono tabular-nums">
                {formatBytes(file.size)}
                {pageCount ? ` · ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#EFF6FF] text-[12px] font-medium text-[#172554] cursor-pointer shrink-0"
          >
            Replace
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. MERGE PDF                                                        */
/* ------------------------------------------------------------------ */

function MergePdfTool({ initialFile }: { initialFile?: LocalDocumentItem | null }) {
  const { runTrackedDownload } = useTrackedDownload();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [items, setItems] = useState<Array<{ id: string; file: File; bytes: Uint8Array; pages: number }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const addPdfFiles = async (fileList: FileList | File[]) => {
    setError(null);
    setSuccess(null);
    const next: Array<{ id: string; file: File; bytes: Uint8Array; pages: number }> = [];
    for (const file of Array.from(fileList)) {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        setError(`"${file.name}" is not a PDF file.`);
        continue;
      }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await loadPdfDocument(bytes);
        const pages = doc.numPages;
        await destroyPdfDocument(doc);
        next.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          bytes,
          pages,
        });
      } catch {
        setError(`Could not read "${file.name}". It may be corrupted or encrypted.`);
      }
    }
    if (next.length > 0) setItems((prev) => [...prev, ...next]);
  };

  useEffect(() => {
    if (initialFile?.isPdf) {
      void addPdfFiles([initialFile.file]);
    }
  }, [initialFile?.id]);

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [el] = copy.splice(idx, 1);
    copy.splice(target, 0, el);
    setItems(copy);
  };

  const handleMerge = async () => {
    if (items.length < 2) {
      setError('Add at least 2 PDF files to merge.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const merged = await mergePdfFiles(items);
      const outputName = items[0].file.name;
      const fp = items.map((i) => `${i.file.name}:${i.file.size}:${i.pages}`).join('|');
      const tracked = await runTrackedDownload({
        toolId: 'merge-pdf',
        adminOperation: 'pdf_merge',
        fileName: outputName,
        fingerprintInput: fp,
        performDownload: () => downloadBytes(merged, outputName),
        note: `Merged ${items.length} PDF files`,
      });
      if (!tracked.allowed) {
        setError(tracked.error || 'Download blocked.');
        return;
      }
      const totalPages = items.reduce((sum, i) => sum + i.pages, 0);
      setSuccess(
        `Merged ${items.length} PDFs (${totalPages} pages, ${formatBytes(merged.byteLength)}) into ${outputName} with no watermarks.${tracked.deducted ? ' (1 download deducted)' : ' (0 downloads deducted)'}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to merge PDFs.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-[#475569]">
        Combine multiple PDFs in the exact order you choose. Export preserves the first file's name and adds zero watermarks.
      </p>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (e.target.files) void addPdfFiles(e.target.files);
          if (inputRef.current) inputRef.current.value = '';
        }}
        className="sr-only"
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full py-6 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#1E40AF] text-center cursor-pointer transition-colors"
      >
        <Upload className="w-5 h-5 mx-auto text-[#1E40AF]" />
        <p className="mt-2 text-[14px] font-semibold text-[#172554]">Add PDF files to merge</p>
      </button>

      {items.length > 0 ? (
        <ul className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] overflow-hidden">
          {items.map((item, idx) => (
            <li key={item.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-white">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#172554] truncate">
                  {idx + 1}. {item.file.name}
                </p>
                <p className="text-[12px] text-[#64748B] font-mono tabular-nums">
                  {formatBytes(item.file.size)} · {item.pages} {item.pages === 1 ? 'page' : 'pages'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  className="p-1.5 rounded hover:bg-[#F1F5F9] disabled:opacity-30 cursor-pointer"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => move(idx, 1)}
                  className="p-1.5 rounded hover:bg-[#F1F5F9] disabled:opacity-30 cursor-pointer"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                  className="p-1.5 rounded hover:bg-red-50 text-[#64748B] hover:text-red-700 cursor-pointer"
                  aria-label="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <StatusBanner error={error} success={success} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={items.length < 2 || busy}
          onClick={() => void handleMerge()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {busy ? 'Merging...' : 'Merge & Download PDF'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. SPLIT PDF                                                        */
/* ------------------------------------------------------------------ */

function SplitPdfTool({ initialFile }: { initialFile?: LocalDocumentItem | null }) {
  const { runTrackedDownload } = useTrackedDownload();
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [mode, setMode] = useState<'range' | 'all'>('range');
  const [rangeText, setRangeText] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadFile = async (picked: File) => {
    setError(null);
    setSuccess(null);
    try {
      const data = new Uint8Array(await picked.arrayBuffer());
      const doc = await loadPdfDocument(data);
      setPageCount(doc.numPages);
      setRangeText(doc.numPages > 1 ? `1-${Math.min(2, doc.numPages)}` : '1');
      await destroyPdfDocument(doc);
      setFile(picked);
      setBytes(data);
    } catch {
      setError('Unable to read this PDF file.');
    }
  };

  useEffect(() => {
    if (initialFile?.isPdf) void loadFile(initialFile.file);
  }, [initialFile?.id]);

  const handleSplit = async () => {
    if (!file || !bytes || !pageCount) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (mode === 'all') {
        const zipBlob = await splitPdfToAllPagesZip(bytes, file.name);
        const zipName = `${getBaseFileName(file.name)}-pages.zip`;
        const tracked = await runTrackedDownload({
          toolId: 'split-pdf',
          adminOperation: 'pdf_split',
          fileName: zipName,
          fingerprintInput: `${file.name}:${file.size}:all:${pageCount}`,
          performDownload: () => downloadBlob(zipBlob, zipName),
          note: `Split all ${pageCount} pages`,
        });
        if (!tracked.allowed) {
          setError(tracked.error || 'Download blocked.');
          return;
        }
        setSuccess(
          `Split all ${pageCount} pages into ${zipName}.${tracked.deducted ? ' (1 download deducted)' : ' (0 downloads deducted)'}`
        );
      } else {
        const pages = parsePageRanges(rangeText, pageCount);
        const out = await extractPdfPages(bytes, pages);
        const tracked = await runTrackedDownload({
          toolId: 'split-pdf',
          adminOperation: 'pdf_split',
          fileName: file.name,
          fingerprintInput: `${file.name}:${file.size}:range:${pages.join(',')}`,
          performDownload: () => downloadBytes(out, file.name),
          note: `Extracted ${pages.length} pages`,
        });
        if (!tracked.allowed) {
          setError(tracked.error || 'Download blocked.');
          return;
        }
        setSuccess(
          `Extracted ${pages.length} ${pages.length === 1 ? 'page' : 'pages'} into ${file.name} (${formatBytes(out.byteLength)}).${tracked.deducted ? ' (1 download deducted)' : ' (0 downloads deducted)'}`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to split PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-[#475569]">
        Extract a custom range of pages into one PDF, or split every single page into a ZIP archive.
      </p>

      <SinglePdfDropPicker file={file} pageCount={pageCount} onSelect={(f) => void loadFile(f)} />

      {file && pageCount ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('range')}
              className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                mode === 'range'
                  ? 'border-[#1E40AF] bg-[#EFF6FF]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <p className="text-[13px] font-semibold text-[#172554]">Extract custom pages</p>
              <p className="text-[12px] text-[#64748B] mt-0.5">Preserves original filename</p>
            </button>
            <button
              type="button"
              onClick={() => setMode('all')}
              className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                mode === 'all'
                  ? 'border-[#1E40AF] bg-[#EFF6FF]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <p className="text-[13px] font-semibold text-[#172554]">Split every page</p>
              <p className="text-[12px] text-[#64748B] mt-0.5">Downloads as a ZIP archive</p>
            </button>
          </div>

          {mode === 'range' ? (
            <label className="block text-[13px] font-semibold text-[#172554]">
              Page ranges (1–{pageCount})
              <input
                type="text"
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                placeholder="e.g. 1-3, 5"
                className="mt-1.5 w-full h-10 px-3 rounded-lg border border-[#E2E8F0] bg-white font-mono text-[13px] text-[#172554]"
              />
            </label>
          ) : null}
        </div>
      ) : null}

      <StatusBanner error={error} success={success} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => void handleSplit()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {busy ? 'Processing...' : mode === 'all' ? 'Split & Download ZIP' : 'Extract & Download PDF'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. COMPRESS PDF / SMALL PDF                                         */
/* ------------------------------------------------------------------ */

function CompressPdfTool({ initialFile }: { initialFile?: LocalDocumentItem | null }) {
  const { runTrackedDownload } = useTrackedDownload();
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [profile, setProfile] = useState<CompressionProfile>('balanced');
  const [result, setResult] = useState<CompressionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFile = async (picked: File) => {
    setError(null);
    setResult(null);
    try {
      const data = new Uint8Array(await picked.arrayBuffer());
      const doc = await loadPdfDocument(data);
      setPageCount(doc.numPages);
      await destroyPdfDocument(doc);
      setFile(picked);
      setBytes(data);
    } catch {
      setError('Unable to read this PDF file.');
    }
  };

  useEffect(() => {
    if (initialFile?.isPdf) void loadFile(initialFile.file);
  }, [initialFile?.id]);

  const handleCompress = async () => {
    if (!file || !bytes) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await compressPdfBytes(bytes, profile);
      const tracked = await runTrackedDownload({
        toolId: 'compress-pdf',
        adminOperation: 'pdf_compress',
        fileName: file.name,
        fingerprintInput: `${file.name}:${file.size}:compress:${profile}`,
        performDownload: () => downloadBytes(res.bytes, file.name),
        note: `Compressed with ${profile} profile`,
      });
      if (!tracked.allowed) {
        setError(tracked.error || 'Download blocked.');
        return;
      }
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Compression failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-[#475569]">
        Choose real structural optimization (keeps vector text selectable) or image re-encoding for heavy scanned PDFs.
      </p>

      <SinglePdfDropPicker file={file} pageCount={pageCount} onSelect={(f) => void loadFile(f)} />

      {file ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                id: 'structural',
                title: 'Structural',
                desc: 'Keeps crisp selectable text & vectors',
              },
              {
                id: 'balanced',
                title: 'Balanced',
                desc: 'Re-encodes pages at clear JPEG quality',
              },
              {
                id: 'strong',
                title: 'Smallest Size',
                desc: 'Aggressive compression for upload limits',
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setProfile(opt.id)}
              className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                profile === opt.id
                  ? 'border-[#1E40AF] bg-[#EFF6FF]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <p className="text-[13px] font-semibold text-[#172554]">{opt.title}</p>
              <p className="text-[12px] text-[#64748B] mt-1">{opt.desc}</p>
            </button>
          ))}
        </div>
      ) : null}

      {result ? (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-2 text-[13px] text-[#172554]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums font-semibold">
            <span>Before: {formatBytes(result.originalSize)}</span>
            <span>After: {formatBytes(result.outputSize)}</span>
            <span className="text-[#1E40AF]">Saved: {result.savingsPercent}%</span>
          </div>
          <p className="text-[#1E3A8A]">{result.note}</p>
        </div>
      ) : null}

      <StatusBanner error={error} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => void handleCompress()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {busy ? 'Optimizing...' : 'Compress & Download PDF'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. ROTATE PDF                                                       */
/* ------------------------------------------------------------------ */

function RotatePdfTool({ initialFile }: { initialFile?: LocalDocumentItem | null }) {
  const { runTrackedDownload } = useTrackedDownload();
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [rotations, setRotations] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadFile = async (picked: File) => {
    setError(null);
    setSuccess(null);
    try {
      const data = new Uint8Array(await picked.arrayBuffer());
      const doc = await loadPdfDocument(data);
      setRotations(Array(doc.numPages).fill(0));
      await destroyPdfDocument(doc);
      setFile(picked);
      setBytes(data);
    } catch {
      setError('Unable to read this PDF file.');
    }
  };

  useEffect(() => {
    if (initialFile?.isPdf) void loadFile(initialFile.file);
  }, [initialFile?.id]);

  const rotateAll = () => setRotations((prev) => prev.map((r) => (r + 90) % 360));

  const handleSave = async () => {
    if (!file || !bytes) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const out = await rotatePdfDocument(bytes, rotations);
      const tracked = await runTrackedDownload({
        toolId: 'rotate-pdf',
        adminOperation: 'pdf_rotate',
        fileName: file.name,
        fingerprintInput: `${file.name}:${file.size}:rot:${rotations.join(',')}`,
        performDownload: () => downloadBytes(out, file.name),
        note: 'Rotated PDF pages permanently',
      });
      if (!tracked.allowed) {
        setError(tracked.error || 'Download blocked.');
        return;
      }
      setSuccess(
        `Saved permanent page rotations into ${file.name}.${tracked.deducted ? ' (1 download deducted)' : ' (0 downloads deducted)'}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rotate PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-[#475569]">
        Permanently rotate individual pages or the entire document and save with the original filename.
      </p>

      <SinglePdfDropPicker file={file} pageCount={rotations.length || null} onSelect={(f) => void loadFile(f)} />

      {rotations.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold text-[#172554]">Page rotation angles</p>
            <button
              type="button"
              onClick={rotateAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF] text-[12px] font-semibold cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Rotate all +90°
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
            {rotations.map((deg, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setRotations((prev) =>
                    prev.map((val, i) => (i === idx ? (val + 90) % 360 : val))
                  )
                }
                className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#1E40AF] text-center cursor-pointer"
              >
                <p className="text-[12px] font-medium text-[#64748B]">Page {idx + 1}</p>
                <p className="mt-1 font-mono text-[15px] font-bold text-[#172554] tabular-nums">
                  +{deg}°
                </p>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <StatusBanner error={error} success={success} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {busy ? 'Saving...' : 'Save Rotated PDF'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. IMAGE TO PDF & SCAN DOCUMENT                                     */
/* ------------------------------------------------------------------ */

function ImageToPdfTool({ mode }: { mode: 'image' | 'scan' }) {
  const { runTrackedDownload } = useTrackedDownload();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [images, setImages] = useState<ImageUploadItem[]>([]);
  const [pageSize, setPageSize] = useState<'a4' | 'letter' | 'fit'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
  }, []);

  const addImages = (fileList: FileList | null) => {
    if (!fileList) return;
    setError(null);
    setSuccess(null);
    const added: ImageUploadItem[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) {
        setError(`"${file.name}" is not a supported image.`);
        continue;
      }
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name,
        sizeFormatted: formatBytes(file.size),
        previewUrl: URL.createObjectURL(file),
        mimeType: file.type,
        rotation: 0,
        filter: mode === 'scan' ? 'brighten' : 'original',
        brightness: mode === 'scan' ? 105 : 100,
        contrast: mode === 'scan' ? 115 : 100,
      });
    }
    setImages((prev) => [...prev, ...added]);
  };

  const updateImage = (id: string, patch: Partial<ImageUploadItem>) => {
    setImages((prev) => prev.map((img) => (img.id === id ? { ...img, ...patch } : img)));
  };

  const handleBuild = async () => {
    if (images.length === 0) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const pdfBytes = await buildPdfFromImages(images, {
        pageSize,
        orientation,
        marginPt: mode === 'scan' ? 16 : 24,
        applyScanFilter: mode === 'scan',
      });
      const outName = `${getBaseFileName(images[0].name)}.pdf`;
      const imgFp = images.map((i) => `${i.name}:${i.rotation}:${i.filter}`).join('|');
      const tracked = await runTrackedDownload({
        toolId: mode === 'scan' ? 'scan-document' : 'image-to-pdf',
        adminOperation: mode === 'scan' ? 'scan_document' : 'image_to_pdf',
        fileName: outName,
        fingerprintInput: `${pageSize}:${orientation}:${mode}:${imgFp}`,
        performDownload: () => downloadBytes(pdfBytes, outName),
        note: `Created PDF from ${images.length} images`,
      });
      if (!tracked.allowed) {
        setError(tracked.error || 'Download blocked.');
        return;
      }
      setSuccess(
        `Created ${outName} (${images.length} ${images.length === 1 ? 'page' : 'pages'}, ${formatBytes(pdfBytes.byteLength)}) with no watermarks.${tracked.deducted ? ' (1 download deducted)' : ' (0 downloads deducted)'}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate PDF from images.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-[#475569]">
        {mode === 'scan'
          ? 'Upload paper photos or capture from your camera. Enhance readability with real grayscale, high-contrast B&W, or brighten filters before exporting a PDF.'
          : 'Combine JPG, PNG, or WebP images into a clean multi-page PDF document.'}
      </p>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        capture={mode === 'scan' ? 'environment' : undefined}
        onChange={(e) => {
          addImages(e.target.files);
          if (inputRef.current) inputRef.current.value = '';
        }}
        className="sr-only"
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full py-6 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#1E40AF] text-center cursor-pointer"
      >
        <Upload className="w-5 h-5 mx-auto text-[#1E40AF]" />
        <p className="mt-2 text-[14px] font-semibold text-[#172554]">
          {mode === 'scan' ? 'Capture or choose document photos' : 'Select JPG, PNG, or WebP images'}
        </p>
      </button>

      <div className="grid grid-cols-2 gap-3">
        <label className="text-[12px] font-semibold text-[#172554]">
          Page size
          <select
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter' | 'fit')}
            className="mt-1 w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[13px] font-normal"
          >
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
            <option value="fit">Fit to Image</option>
          </select>
        </label>
        <label className="text-[12px] font-semibold text-[#172554]">
          Orientation
          <select
            value={orientation}
            disabled={pageSize === 'fit'}
            onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
            className="mt-1 w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[13px] font-normal disabled:opacity-50"
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </label>
      </div>

      {images.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {images.map((item) => (
            <div key={item.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
              <div className="h-36 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center overflow-hidden">
                <img
                  src={item.previewUrl}
                  alt={item.name}
                  style={{
                    transform: `rotate(${item.rotation}deg)`,
                    filter:
                      item.filter === 'grayscale'
                        ? `grayscale(1) brightness(${item.brightness}%) contrast(${item.contrast}%)`
                        : item.filter === 'bw'
                        ? `grayscale(1) contrast(220%) brightness(${item.brightness}%)`
                        : item.filter === 'brighten'
                        ? `brightness(${item.brightness}%) contrast(${item.contrast}%)`
                        : 'none',
                  }}
                  className="max-h-32 max-w-full object-contain transition-transform"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[#172554] truncate">{item.name}</p>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateImage(item.id, { rotation: ((item.rotation + 90) % 360) as 0 | 90 | 180 | 270 })
                    }
                    className="p-1 rounded hover:bg-white cursor-pointer"
                    aria-label="Rotate image"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(item.previewUrl);
                      setImages((prev) => prev.filter((x) => x.id !== item.id));
                    }}
                    className="p-1 rounded hover:bg-red-50 text-red-700 cursor-pointer"
                    aria-label="Remove image"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {mode === 'scan' ? (
                <select
                  value={item.filter}
                  onChange={(e) => updateImage(item.id, { filter: e.target.value as ScanFilterMode })}
                  className="w-full h-8 px-2 rounded-lg border border-[#E2E8F0] bg-white text-[12px]"
                >
                  <option value="brighten">Brighten & Crisp</option>
                  <option value="grayscale">Document Grayscale</option>
                  <option value="bw">High-Contrast B&W</option>
                  <option value="original">Original Photo</option>
                </select>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <StatusBanner error={error} success={success} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={images.length === 0 || busy}
          onClick={() => void handleBuild()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {busy ? 'Creating PDF...' : 'Export PDF'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. PDF TO IMAGE                                                     */
/* ------------------------------------------------------------------ */

function PdfToImageTool({ initialFile }: { initialFile?: LocalDocumentItem | null }) {
  const { runTrackedDownload } = useTrackedDownload();
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [rangeText, setRangeText] = useState('1');
  const [format, setFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [scale, setScale] = useState(1.5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadFile = async (picked: File) => {
    setError(null);
    setSuccess(null);
    try {
      const data = new Uint8Array(await picked.arrayBuffer());
      const doc = await loadPdfDocument(data);
      setPageCount(doc.numPages);
      setRangeText(doc.numPages > 1 ? `1-${doc.numPages}` : '1');
      await destroyPdfDocument(doc);
      setFile(picked);
      setBytes(data);
    } catch {
      setError('Unable to read this PDF file.');
    }
  };

  useEffect(() => {
    if (initialFile?.isPdf) void loadFile(initialFile.file);
  }, [initialFile?.id]);

  const handleExport = async () => {
    if (!file || !bytes || !pageCount) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const pages = parsePageRanges(rangeText, pageCount);
      const { blob, filename } = await exportPdfPagesAsImages(bytes, pages, format, scale, file.name);
      const tracked = await runTrackedDownload({
        toolId: 'pdf-to-image',
        adminOperation: 'pdf_to_image',
        fileName: filename,
        fingerprintInput: `${file.name}:${file.size}:${format}:${scale}:${pages.join(',')}`,
        performDownload: () => downloadBlob(blob, filename),
        note: `Exported ${pages.length} pages as ${format}`,
      });
      if (!tracked.allowed) {
        setError(tracked.error || 'Download blocked.');
        return;
      }
      setSuccess(
        `Exported ${pages.length} ${pages.length === 1 ? 'image' : 'images'} as ${filename}.${tracked.deducted ? ' (1 download deducted)' : ' (0 downloads deducted)'}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to convert PDF to images.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-[#475569]">
        Render selected PDF pages as crisp PNG or JPG images. Multiple pages are bundled automatically into a ZIP archive.
      </p>
      <SinglePdfDropPicker file={file} pageCount={pageCount} onSelect={(f) => void loadFile(f)} />
      {file && pageCount ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-[12px] font-semibold text-[#172554]">
            Pages (1–{pageCount})
            <input
              type="text"
              value={rangeText}
              onChange={(e) => setRangeText(e.target.value)}
              className="mt-1 w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] font-mono text-[13px] font-normal"
            />
          </label>
          <label className="text-[12px] font-semibold text-[#172554]">
            Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'image/png' | 'image/jpeg')}
              className="mt-1 w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[13px] font-normal"
            >
              <option value="image/png">PNG (Crisp text)</option>
              <option value="image/jpeg">JPG (Smaller size)</option>
            </select>
          </label>
          <label className="text-[12px] font-semibold text-[#172554]">
            Resolution
            <select
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="mt-1 w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[13px] font-normal"
            >
              <option value={1}>Standard (1x)</option>
              <option value={1.5}>High (1.5x)</option>
              <option value={2}>Sharp (2x)</option>
            </select>
          </label>
        </div>
      ) : null}

      <StatusBanner error={error} success={success} />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => void handleExport()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {busy ? 'Rendering...' : 'Convert & Download'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. AI PDF FILLER (Real AcroForm Reader + Smart Profile Auto-Fill)   */
/* ------------------------------------------------------------------ */

function AiPdfFillerTool({
  initialFile,
  onOpenInEditor,
}: {
  initialFile?: LocalDocumentItem | null;
  onOpenInEditor: (file: File) => void;
}) {
  const { runTrackedDownload } = useTrackedDownload();
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [fields, setFields] = useState<AcroFormFieldDescriptor[]>([]);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [flatten, setFlatten] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [profile, setProfile] = useState<SmartProfile>({
    fullName: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
    address: '',
    city: '',
    country: '',
    date: new Date().toISOString().slice(0, 10),
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadFile = async (picked: File) => {
    setError(null);
    setSuccess(null);
    try {
      const data = new Uint8Array(await picked.arrayBuffer());
      const detected = await readAcroFormFields(data);
      const map: Record<string, string | boolean> = {};
      detected.forEach((f) => {
        map[f.name] = f.value;
      });
      setFile(picked);
      setBytes(data);
      setFields(detected);
      setValues(map);
    } catch {
      setError('Unable to inspect form fields in this PDF.');
    }
  };

  useEffect(() => {
    if (initialFile?.isPdf) void loadFile(initialFile.file);
  }, [initialFile?.id]);

  const applySmartFill = () => {
    let matchedCount = 0;
    const next = { ...values };
    for (const f of fields) {
      if (f.kind !== 'text' || f.readOnly) continue;
      const match = matchSmartProfileToField(f.name, profile);
      if (match) {
        next[f.name] = match;
        matchedCount += 1;
      }
    }
    setValues(next);
    setSuccess(
      matchedCount > 0
        ? `Matched and filled ${matchedCount} ${matchedCount === 1 ? 'field' : 'fields'} from your local profile. Review before exporting.`
        : 'No matching profile fields were found. Fill values below manually or update your profile.'
    );
  };

  const handleSave = async () => {
    if (!file || !bytes) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const out = await fillAcroFormFields(bytes, values, flatten);
      const tracked = await runTrackedDownload({
        toolId: 'ai-pdf-filler',
        adminOperation: 'form_fill',
        fileName: file.name,
        fingerprintInput: `${file.name}:${file.size}:${flatten}:${JSON.stringify(values)}`,
        performDownload: () => downloadBytes(out, file.name),
        note: `Saved filled form (flatten=${flatten})`,
      });
      if (!tracked.allowed) {
        setError(tracked.error || 'Download blocked.');
        return;
      }
      setSuccess(
        `Saved filled form to ${file.name} with zero watermarks.${tracked.deducted ? ' (1 download deducted)' : ' (0 downloads deducted)'}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save filled PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-[#475569]">
        Detects real fillable PDF form fields locally and supports smart profile auto-fill with zero external paid API calls.
      </p>

      <SinglePdfDropPicker
        file={file}
        pageCount={null}
        onSelect={(f) => void loadFile(f)}
        label="Choose a fillable PDF form"
      />

      {file && fields.length === 0 ? (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-3">
          <div className="flex items-start gap-2.5 text-[13px] text-[#172554]">
            <Info className="w-4 h-4 text-[#1E40AF] mt-0.5 shrink-0" />
            <p>
              This PDF does not contain embedded fillable form fields (AcroForm). You can still fill it by placing text boxes anywhere inside the PDF Editor.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenInEditor(file)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#172554] text-white text-[13px] font-semibold cursor-pointer"
          >
            <FilePenLine className="w-4 h-4" />
            Open in PDF Editor
          </button>
        </div>
      ) : null}

      {fields.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-[#172554]">
              Detected fields ({fields.length})
            </p>
            <button
              type="button"
              onClick={() => setShowProfile((v) => !v)}
              className="text-[12px] font-semibold text-[#1E40AF] hover:underline cursor-pointer"
            >
              {showProfile ? 'Hide smart auto-fill profile' : 'Use smart auto-fill profile'}
            </button>
          </div>

          {showProfile ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ['fullName', 'Full name'],
                    ['email', 'Email'],
                    ['phone', 'Phone'],
                    ['company', 'Company'],
                    ['address', 'Address'],
                    ['date', 'Date'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-[12px] font-medium text-[#475569]">
                    {label}
                    <input
                      type="text"
                      value={profile[key]}
                      onChange={(e) => setProfile((p) => ({ ...p, [key]: e.target.value }))}
                      className="mt-1 w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[13px] text-[#172554]"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={applySmartFill}
                className="px-4 py-2 rounded-lg bg-[#172554] hover:bg-[#1E40AF] text-white text-[12px] font-semibold cursor-pointer"
              >
                Auto-fill matching fields
              </button>
            </div>
          ) : null}

          <div className="space-y-3">
            {fields.map((field) => (
              <div key={field.name} className="p-3 rounded-xl border border-[#E2E8F0] bg-white">
                {field.kind === 'checkbox' ? (
                  <label className="flex items-center gap-2.5 text-[13px] font-medium text-[#172554] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(values[field.name])}
                      disabled={field.readOnly}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, [field.name]: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#1E40AF]"
                    />
                    <span>{field.name}</span>
                  </label>
                ) : field.kind === 'dropdown' || field.kind === 'radio' ? (
                  <label className="block text-[12px] font-semibold text-[#172554]">
                    {field.name}
                    <select
                      value={String(values[field.name] ?? '')}
                      disabled={field.readOnly}
                      onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                      className="mt-1 w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[13px] font-normal"
                    >
                      <option value="">Select...</option>
                      {(field.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="block text-[12px] font-semibold text-[#172554]">
                    {field.name}
                    <input
                      type="text"
                      value={String(values[field.name] ?? '')}
                      disabled={field.readOnly}
                      onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
                      className="mt-1 w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[13px] font-normal"
                    />
                  </label>
                )}
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-[13px] text-[#475569] cursor-pointer">
            <input
              type="checkbox"
              checked={flatten}
              onChange={(e) => setFlatten(e.target.checked)}
              className="w-4 h-4 accent-[#1E40AF]"
            />
            Flatten form fields on export (make filled entries permanent)
          </label>
        </div>
      ) : null}

      <StatusBanner error={error} success={success} />

      {fields.length > 0 ? (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'Saving...' : 'Export Filled PDF'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. PROTECT PDF (Honest Notice — No Fake Encryption)                 */
/* ------------------------------------------------------------------ */

function ProtectPdfNotice({
  initialFile,
  onOpenInEditor,
}: {
  initialFile?: LocalDocumentItem | null;
  onOpenInEditor: (file: File) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-5 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#1E40AF] mt-0.5 shrink-0" />
        <div className="space-y-1.5 text-[14px] text-[#172554]">
          <p className="font-semibold">AES password encryption requires server-side processing</p>
          <p className="text-[#1E3A8A] leading-[1.6]">
            The client-side PDF library (<span className="font-mono">pdf-lib</span>) does not natively apply AES password encryption to exported files. Rather than simulating protection, password locking is deferred until secure server-side encryption is enabled.
          </p>
        </div>
      </div>

      {initialFile?.isPdf ? (
        <button
          type="button"
          onClick={() => onOpenInEditor(initialFile.file)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#172554] hover:bg-[#1E40AF] text-white text-[14px] font-semibold cursor-pointer"
        >
          <FilePenLine className="w-4 h-4" />
          Open {initialFile.name} in PDF Editor
        </button>
      ) : null}
    </div>
  );
}
