import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FilePenLine,
  FileText,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { LocalDocumentItem } from '../types/documents';
import { destroyPdfDocument, loadPdfDocument, renderPdfPageToCanvas } from '../services/pdf/pdfjsClient';

interface FilePreviewModalProps {
  document: LocalDocumentItem | null;
  onClose: () => void;
  onOpenInEditor?: (file: File) => void;
}

export function FilePreviewModal({ document, onClose, onOpenInEditor }: FilePreviewModalProps) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [zoom, setZoom] = useState(1.1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!document) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [document, onClose]);

  useEffect(() => {
    if (!document || !document.isPdf) {
      setPdfDoc(null);
      setTotalPages(0);
      setPageNumber(1);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const bytes = new Uint8Array(await document.file.arrayBuffer());
        const doc = await loadPdfDocument(bytes);
        if (cancelled) {
          await destroyPdfDocument(doc);
          return;
        }
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setPageNumber(1);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to render this PDF.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [document]);

  useEffect(() => {
    return () => {
      if (pdfDoc) {
        void destroyPdfDocument(pdfDoc);
      }
    };
  }, [pdfDoc]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        await renderPdfPageToCanvas(pdfDoc, pageNumber, canvasRef.current!, zoom, 0);
      } catch {
        if (!cancelled) setError('Unable to render this page.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, zoom]);

  if (!document) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-[#172554]/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[88vh] rounded-2xl bg-white border border-[#E2E8F0] shadow-panel flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#1E40AF] shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="preview-modal-title"
                className="font-display text-[15px] font-semibold text-[#172554] truncate"
              >
                {document.name}
              </h2>
              <p className="text-[12px] text-[#64748B] font-mono tabular-nums truncate">
                {document.sizeFormatted}
                {totalPages > 0 ? ` · ${totalPages} ${totalPages === 1 ? 'page' : 'pages'}` : ''}
                {document.pdfVersion ? ` · PDF ${document.pdfVersion}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {document.isPdf && totalPages > 0 ? (
              <>
                <div className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-1 py-0.5">
                  <button
                    type="button"
                    disabled={pageNumber <= 1}
                    onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="p-1 text-[#172554] disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono text-[12px] text-[#172554] tabular-nums px-1">
                    {pageNumber} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={pageNumber >= totalPages}
                    onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="p-1 text-[#172554] disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-1 py-0.5">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
                    aria-label="Zoom out"
                    className="p-1 text-[#172554] cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="font-mono text-[12px] text-[#172554] tabular-nums w-10 text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                    aria-label="Zoom in"
                    className="p-1 text-[#172554] cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : null}

            {document.isPdf && onOpenInEditor ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInEditor(document.file);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#172554] text-white text-[13px] font-semibold cursor-pointer whitespace-nowrap"
              >
                <FilePenLine className="w-3.5 h-3.5" />
                Open in Editor
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="w-9 h-9 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#475569] hover:text-[#172554] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#F1F5F9] overflow-auto p-6 flex items-start justify-center">
          {document.isPdf ? (
            loading ? (
              <div className="my-auto flex flex-col items-center gap-2 text-[#475569]">
                <Loader2 className="w-6 h-6 animate-spin text-[#1E40AF]" />
                <span className="text-[13px]">Rendering PDF preview...</span>
              </div>
            ) : error ? (
              <div className="my-auto rounded-xl border border-red-200 bg-red-50 px-5 py-4 flex items-start gap-2.5 text-[13px] text-red-900">
                <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                className="bg-white border border-[#CBD5E1] shadow-panel block"
              />
            )
          ) : document.isImage ? (
            <img
              src={document.previewUrl}
              alt={document.name}
              className="my-auto max-w-full max-h-full rounded-lg border border-[#E2E8F0] bg-white shadow-soft object-contain"
            />
          ) : (
            <p className="my-auto text-[14px] text-[#475569] px-6 text-center">
              Preview is not available for this file format.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
