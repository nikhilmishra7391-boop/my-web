import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { AlertCircle, FilePlus2, Upload, X } from 'lucide-react';
import { destroyPdfDocument, loadPdfDocument, renderPdfPageToCanvas } from '../../services/pdf/pdfjsClient';

interface ImportPagesModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (sourceBytes: Uint8Array, fileName: string, selectedPageNumbers: number[]) => void;
}

function ImportPagePreviewCard({
  pdfDoc,
  pageNumber,
  selected,
  onToggle,
}: {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  selected: boolean;
  onToggle: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!canvasRef.current) return;
      try {
        const page = await pdfDoc.getPage(pageNumber);
        const vp = page.getViewport({ scale: 1 });
        const scale = 110 / Math.max(vp.width, vp.height, 1);
        if (!cancelled && canvasRef.current) {
          await renderPdfPageToCanvas(pdfDoc, pageNumber, canvasRef.current, scale, 0);
        }
      } catch {
        // Leave blank softly on rare corrupt preview
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber]);

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`rounded-xl border p-2 text-left transition-colors cursor-pointer ${
        selected
          ? 'border-[#1E40AF] bg-[#EFF6FF]'
          : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
      }`}
    >
      <div className="flex items-center justify-between gap-1 mb-1.5">
        <span className="font-mono text-[11px] font-semibold text-[#172554] tabular-nums">
          Page {pageNumber}
        </span>
        <input
          type="checkbox"
          checked={selected}
          readOnly
          className="w-3.5 h-3.5 accent-[#1E40AF] pointer-events-none"
        />
      </div>
      <div className="h-[116px] rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center overflow-hidden">
        <canvas ref={canvasRef} className="max-w-full max-h-[110px] object-contain bg-white" />
      </div>
    </button>
  );
}

export function ImportPagesModal({ open, onClose, onImport }: ImportPagesModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('');
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (pdfDoc) {
        void destroyPdfDocument(pdfDoc);
      }
    };
  }, [pdfDoc]);

  useEffect(() => {
    if (!open) {
      setSourceBytes(null);
      setFileName('');
      setSelectedPages([]);
      setError(null);
      if (pdfDoc) {
        void destroyPdfDocument(pdfDoc);
        setPdfDoc(null);
      }
    }
  }, [open, pdfDoc]);

  if (!open) return null;

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);

    try {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        throw new Error('Please choose a valid PDF file.');
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const loaded = await loadPdfDocument(bytes);
      if (pdfDoc) {
        await destroyPdfDocument(pdfDoc);
      }
      setSourceBytes(bytes);
      setFileName(file.name);
      setPdfDoc(loaded);
      setSelectedPages(Array.from({ length: loaded.numPages }, (_, i) => i + 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open PDF file.');
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const togglePage = (p: number) => {
    setSelectedPages((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p].sort((a, b) => a - b)
    );
  };

  const handleConfirm = () => {
    if (!sourceBytes || selectedPages.length === 0) return;
    onImport(sourceBytes, fileName, selectedPages);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#172554]/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-pages-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-white border border-[#E2E8F0] shadow-panel flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#1E40AF]">
              <FilePlus2 className="w-4 h-4" />
            </div>
            <div>
              <h2 id="import-pages-title" className="font-display text-[16px] font-bold text-[#172554]">
                Import pages from another PDF
              </h2>
              <p className="text-[12px] text-[#64748B]">
                Choose a PDF and select which pages to append to your document
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#475569] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => void handleFile(e)}
            className="sr-only"
          />

          {!pdfDoc ? (
            <div className="rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-10 text-center">
              <Upload className="w-6 h-6 mx-auto text-[#1E40AF]" />
              <p className="mt-3 text-[15px] font-semibold text-[#172554]">
                Select a PDF to import pages from
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={() => inputRef.current?.click()}
                className="mt-4 px-5 py-2.5 text-[14px] font-semibold text-white bg-[#1E40AF] hover:bg-[#172554] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Loading PDF...' : 'Choose PDF File'}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#172554] truncate">{fileName}</p>
                  <p className="text-[12px] text-[#64748B] font-mono tabular-nums">
                    {selectedPages.length} of {pdfDoc.numPages} pages selected
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[12px]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPages(Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1))
                    }
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#172554] font-medium cursor-pointer"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPages([])}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#475569] font-medium cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF] font-medium cursor-pointer"
                  >
                    Change file
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1).map((pageNum) => (
                  <ImportPagePreviewCard
                    key={pageNum}
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    selected={selectedPages.includes(pageNum)}
                    onToggle={() => togglePage(pageNum)}
                  />
                ))}
              </div>
            </>
          )}

          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-[13px] text-red-900">
              <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-[14px] font-medium text-[#172554] bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] rounded-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!pdfDoc || selectedPages.length === 0}
            onClick={handleConfirm}
            className="px-5 py-2 text-[14px] font-semibold text-white bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-40 rounded-lg cursor-pointer"
          >
            Import {selectedPages.length > 0 ? `${selectedPages.length} ` : ''}
            {selectedPages.length === 1 ? 'Page' : 'Pages'}
          </button>
        </div>
      </div>
    </div>
  );
}
