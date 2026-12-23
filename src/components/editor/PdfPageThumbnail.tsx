import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ArrowDown, ArrowUp, RotateCw, Trash2 } from 'lucide-react';
import type { EditorPageState } from '../../types/editor';
import { renderPdfPageToCanvas } from '../../services/pdf/pdfjsClient';

interface PdfPageThumbnailProps {
  page: EditorPageState;
  index: number;
  totalPages: number;
  pdfDoc: PDFDocumentProxy | null;
  isActive: boolean;
  isChecked: boolean;
  isDragging: boolean;
  isDragTarget: boolean;
  onSelect: () => void;
  onToggleCheck: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRotate: () => void;
  onDelete: () => void;
  onDragStart: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
}

export function PdfPageThumbnail({
  page,
  index,
  totalPages,
  pdfDoc,
  isActive,
  isChecked,
  isDragging,
  isDragTarget,
  onSelect,
  onToggleCheck,
  onMoveUp,
  onMoveDown,
  onRotate,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: PdfPageThumbnailProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(index < 6);
  const [renderFailed, setRenderFailed] = useState(false);

  // Lazy-render thumbnails with IntersectionObserver so large PDFs stay responsive.
  useEffect(() => {
    if (isVisible) return;
    const node = containerRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible || !pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    setRenderFailed(false);

    (async () => {
      try {
        const pdfPage = await pdfDoc.getPage(page.sourcePageNumber);
        const vp = pdfPage.getViewport({ scale: 1 });
        const thumbScale = 128 / Math.max(vp.width, vp.height, 1);
        if (cancelled || !canvasRef.current) return;
        await renderPdfPageToCanvas(
          pdfDoc,
          page.sourcePageNumber,
          canvasRef.current,
          thumbScale,
          page.rotation
        );
      } catch {
        if (!cancelled) setRenderFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isVisible, pdfDoc, page.sourcePageNumber, page.rotation]);

  return (
    <div
      ref={containerRef}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', page.id);
        onDragStart();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragOver();
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop();
      }}
      onDragEnd={onDragEnd}
      className={`group relative rounded-xl border p-2.5 transition-all select-none cursor-grab active:cursor-grabbing ${
        isActive
          ? 'border-[#1E40AF] bg-[#EFF6FF] shadow-soft'
          : isDragTarget
          ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-2 ring-[#93C5FD]'
          : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <label
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#172554] cursor-pointer"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            type="checkbox"
            checked={isChecked}
            onChange={onToggleCheck}
            aria-label={`Select page ${index + 1}`}
            className="w-3.5 h-3.5 accent-[#1E40AF] rounded cursor-pointer"
          />
          <span className="font-mono tabular-nums">Page {index + 1}</span>
        </label>
        {page.rotation !== 0 ? (
          <span className="font-mono text-[10px] text-[#1E40AF] tabular-nums">
            {page.rotation}°
          </span>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onSelect}
        className="w-full min-h-[110px] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-center overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF]"
        aria-label={`Go to page ${index + 1}`}
      >
        {renderFailed ? (
          <span className="text-[11px] text-[#64748B] px-2">Preview unavailable</span>
        ) : (
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-[148px] object-contain shadow-xs bg-white"
          />
        )}
      </button>

      <div className="mt-2 flex items-center justify-between gap-1">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              onMoveUp();
            }}
            title="Move page up"
            aria-label={`Move page ${index + 1} up`}
            className="p-1.5 rounded-md text-[#475569] hover:bg-[#E2E8F0]/70 hover:text-[#172554] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={index === totalPages - 1}
            onClick={(e) => {
              e.stopPropagation();
              onMoveDown();
            }}
            title="Move page down"
            aria-label={`Move page ${index + 1} down`}
            className="p-1.5 rounded-md text-[#475569] hover:bg-[#E2E8F0]/70 hover:text-[#172554] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRotate();
            }}
            title="Rotate page 90° clockwise"
            aria-label={`Rotate page ${index + 1}`}
            className="p-1.5 rounded-md text-[#475569] hover:bg-[#DBEAFE] hover:text-[#1E40AF] cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={totalPages <= 1}
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title={totalPages <= 1 ? 'Cannot delete the last page' : 'Delete page'}
            aria-label={`Delete page ${index + 1}`}
            className="p-1.5 rounded-md text-[#475569] hover:bg-red-50 hover:text-red-700 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
