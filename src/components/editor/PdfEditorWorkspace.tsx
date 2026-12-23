import {
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  CopyPlus,
  Download,
  Eye,
  FilePlus2,
  Hand,
  ImagePlus,
  Loader2,
  Maximize2,
  MousePointer2,
  Move,
  PanelLeft,
  Pencil,
  Redo2,
  RotateCw,
  Save,
  SlidersHorizontal,
  TextCursorInput,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  DetectedPdfTextItem,
  EditorOverlayElement,
  EditorPageState,
  EditorSnapshot,
  EditorToolMode,
  ExportVerificationResult,
  PdfImageElement,
  PdfTextElement,
} from '../../types/editor';
import {
  destroyPdfDocument,
  extractPageTextItems,
  loadPdfDocument,
  renderPdfPageToCanvas,
  sampleTextColorsFromCanvas,
} from '../../services/pdf/pdfjsClient';
import {
  downloadBytes,
  exportEditedPdf,
  verifyExportedPdf,
} from '../../services/pdf/pdfOperations';
import { formatBytes } from '../../services/documentService';
import { useAuth } from '../../context/AuthContext';
import {
  createDocumentFingerprint,
  createVersionFingerprint,
} from '../../utils/versionHash';
import { PdfPageThumbnail } from './PdfPageThumbnail';
import { EditorInspector } from './EditorInspector';
import { ImportPagesModal } from './ImportPagesModal';

interface PdfEditorWorkspaceProps {
  file: File;
  initialMode?: EditorToolMode;
  onClose: () => void;
  onInspectExported?: (bytes: Uint8Array, fileName: string) => void;
  onOpenAuth?: () => void;
}

type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

interface DragInteraction {
  kind: 'move' | 'resize';
  corner?: ResizeCorner;
  elementId: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origWidth: number;
  origHeight: number;
  aspectRatio?: number;
  hasMoved: boolean;
}

interface PanInteraction {
  startClientX: number;
  startClientY: number;
  startScrollLeft: number;
  startScrollTop: number;
}

function makeId(prefix: string): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `${prefix}-${crypto.randomUUID()}`
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneSnapshot(snapshot: EditorSnapshot): EditorSnapshot {
  return {
    pages: snapshot.pages.map((p) => ({ ...p })),
    elements: snapshot.elements.map((el) => ({ ...el })),
  };
}

const FONT_CSS_MAP = {
  helvetica: 'Helvetica, Arial, sans-serif',
  times: '"Times New Roman", Times, Georgia, serif',
  courier: '"Courier New", Courier, monospace',
} as const;

export function PdfEditorWorkspace({
  file,
  initialMode = 'select',
  onClose,
  onInspectExported,
  onOpenAuth,
}: PdfEditorWorkspaceProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Source PDF buffers and PDF.js proxies (supports primary + imported PDFs)
  const sourcesRef = useRef<Record<string, Uint8Array>>({});
  const pdfDocsRef = useRef<Record<string, PDFDocumentProxy>>({});
  const [pdfDocsVersion, setPdfDocsVersion] = useState(0);

  // Editor document state + full Undo/Redo history
  const [pages, setPages] = useState<EditorPageState[]>([]);
  const [elements, setElements] = useState<EditorOverlayElement[]>([]);
  const [historyPast, setHistoryPast] = useState<EditorSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<EditorSnapshot[]>([]);

  const [activePageIndex, setActivePageIndex] = useState(0);
  const [pageInput, setPageInput] = useState('1');
  const [checkedPageIds, setCheckedPageIds] = useState<string[]>([]);
  const [toolMode, setToolMode] = useState<EditorToolMode>(initialMode);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [clipboard, setClipboard] = useState<EditorOverlayElement | null>(null);
  const [defaultTextColor, setDefaultTextColor] = useState('#172554');

  // Viewport & Zoom — strictly changed ONLY via dedicated zoom controls or Ctrl+/-/0
  const [zoom, setZoom] = useState(1.0);
  const hasAutoFittedFileRef = useRef<File | null>(null);
  const [basePageSize, setBasePageSize] = useState<{ width: number; height: number }>({
    width: 595,
    height: 842,
  });

  const [detectedTextItems, setDetectedTextItems] = useState<DetectedPdfTextItem[]>([]);
  const [editorWarning, setEditorWarning] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const {
    user,
    saveDocumentVersion,
    authorizeDownload,
    confirmDownload,
    failDownload,
  } = useAuth();
  const documentIdRef = useRef<string | null>(null);
  const [isSavingVersion, setIsSavingVersion] = useState(false);
  const [quotaNotice, setQuotaNotice] = useState<string | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<{
    bytes: Uint8Array;
    verification: ExportVerificationResult;
  } | null>(null);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [showMobilePages, setShowMobilePages] = useState(false);
  const [showMobileInspector, setShowMobileInspector] = useState(false);

  // Thumbnail drag reorder state
  const [draggingPageId, setDraggingPageId] = useState<string | null>(null);
  const [dragTargetPageId, setDragTargetPageId] = useState<string | null>(null);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportScrollRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<DragInteraction | null>(null);
  const panRef = useRef<PanInteraction | null>(null);
  const snapshotBeforeDragRef = useRef<EditorSnapshot | null>(null);
  const snapshotBeforeTextEditRef = useRef<EditorSnapshot | null>(null);

  const activePage = pages[activePageIndex] ?? pages[0] ?? null;
  const activePdfDoc = activePage ? pdfDocsRef.current[activePage.sourceId] ?? null : null;
  const activePageElements = activePage
    ? elements.filter((el) => el.pageId === activePage.id)
    : [];
  const selectedElement = elements.find((el) => el.id === selectedElementId) ?? null;

  // Sync ref for event listeners / keyboard shortcuts
  const stateRef = useRef({
    pages,
    elements,
    activePage,
    selectedElementId,
    editingTextId,
    clipboard,
    historyPast,
    historyFuture,
    toolMode,
  });
  stateRef.current = {
    pages,
    elements,
    activePage,
    selectedElementId,
    editingTextId,
    clipboard,
    historyPast,
    historyFuture,
    toolMode,
  };

  // Load primary PDF file once per file prop
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setEditorWarning(null);
    hasAutoFittedFileRef.current = null;
    documentIdRef.current = null;
    setQuotaNotice(null);

    (async () => {
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const doc = await loadPdfDocument(bytes);
        if (cancelled) {
          await destroyPdfDocument(doc);
          return;
        }
        sourcesRef.current = { primary: bytes };
        pdfDocsRef.current = { primary: doc };
        const initialPages: EditorPageState[] = Array.from({ length: doc.numPages }, (_, idx) => ({
          id: makeId('pg'),
          sourceId: 'primary',
          sourcePageNumber: idx + 1,
          rotation: 0,
        }));
        setPages(initialPages);
        setElements([]);
        setHistoryPast([]);
        setHistoryFuture([]);
        setActivePageIndex(0);
        setPageInput('1');
        setSelectedElementId(null);
        setEditingTextId(null);
        setPdfDocsVersion((v) => v + 1);
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Unable to open this PDF.';
          setLoadError(
            message.toLowerCase().includes('password')
              ? 'This PDF is password-protected. Unlock it before editing in the browser.'
              : `Failed to load PDF: ${message}`
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      Object.values(pdfDocsRef.current).forEach((doc) => {
        void destroyPdfDocument(doc);
      });
      pdfDocsRef.current = {};
    };
  }, [file]);

  useEffect(() => {
    setPageInput(String(activePageIndex + 1));
  }, [activePageIndex]);

  // History helpers
  const pushHistory = useCallback((snapshot: EditorSnapshot) => {
    setHistoryPast((prev) => [...prev.slice(-49), cloneSnapshot(snapshot)]);
    setHistoryFuture([]);
    setExportResult(null);
    setExportError(null);
  }, []);

  const commitMutation = useCallback(
    (nextPages: EditorPageState[], nextElements: EditorOverlayElement[]) => {
      pushHistory({ pages: stateRef.current.pages, elements: stateRef.current.elements });
      setPages(nextPages);
      setElements(nextElements);
    },
    [pushHistory]
  );

  const handleUndo = useCallback(() => {
    const { historyPast: past, pages: curP, elements: curE } = stateRef.current;
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setHistoryPast(past.slice(0, -1));
    setHistoryFuture((f) => [cloneSnapshot({ pages: curP, elements: curE }), ...f]);
    setPages(previous.pages);
    setElements(previous.elements);
    setActivePageIndex((idx) => Math.min(idx, Math.max(0, previous.pages.length - 1)));
    setEditingTextId(null);
    setExportResult(null);
  }, []);

  const handleRedo = useCallback(() => {
    const { historyFuture: future, pages: curP, elements: curE } = stateRef.current;
    if (future.length === 0) return;
    const next = future[0];
    setHistoryFuture(future.slice(1));
    setHistoryPast((p) => [...p, cloneSnapshot({ pages: curP, elements: curE })]);
    setPages(next.pages);
    setElements(next.elements);
    setActivePageIndex((idx) => Math.min(idx, Math.max(0, next.pages.length - 1)));
    setEditingTextId(null);
    setExportResult(null);
  }, []);

  // Render active page to HiDPI canvas
  useEffect(() => {
    if (!activePdfDoc || !activePage || !canvasRef.current) return;
    let cancelled = false;

    (async () => {
      try {
        const dims = await renderPdfPageToCanvas(
          activePdfDoc,
          activePage.sourcePageNumber,
          canvasRef.current!,
          zoom,
          activePage.rotation
        );
        if (!cancelled) {
          setBasePageSize({ width: dims.baseWidth, height: dims.baseHeight });
        }
      } catch (err) {
        if (!cancelled) {
          setExportError(err instanceof Error ? err.message : 'Unable to render page.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activePdfDoc, activePage?.id, activePage?.sourcePageNumber, activePage?.rotation, zoom, pdfDocsVersion]);

  // Fit-width / Fit-page triggered ONLY explicitly by buttons or once on initial file load
  const handleFitWidth = useCallback(() => {
    const container = viewportScrollRef.current;
    if (!container || basePageSize.width <= 0) return;
    const availW = Math.max(240, container.clientWidth - 64);
    setZoom(Math.min(2.5, Math.max(0.35, Number((availW / basePageSize.width).toFixed(2)))));
  }, [basePageSize.width]);

  const handleFitPage = useCallback(() => {
    const container = viewportScrollRef.current;
    if (!container || basePageSize.width <= 0 || basePageSize.height <= 0) return;
    const availW = Math.max(240, container.clientWidth - 64);
    const availH = Math.max(240, container.clientHeight - 64);
    const scale = Math.min(availW / basePageSize.width, availH / basePageSize.height);
    setZoom(Math.min(2.5, Math.max(0.35, Number(scale.toFixed(2)))));
  }, [basePageSize.width, basePageSize.height]);

  // Auto-fit strictly ONCE when a brand new PDF finishes loading (never on clicks or edits)
  useEffect(() => {
    if (!loading && pages.length > 0 && hasAutoFittedFileRef.current !== file) {
      hasAutoFittedFileRef.current = file;
      const container = viewportScrollRef.current;
      if (container && basePageSize.width > 0) {
        const availW = Math.max(240, container.clientWidth - 64);
        const target = Math.min(1.35, Math.max(0.45, Number((availW / basePageSize.width).toFixed(2))));
        setZoom(target);
      }
    }
  }, [loading, pages.length, file, basePageSize.width]);

  // Extract real positioned PDF text runs whenever in Edit Text mode
  useEffect(() => {
    if (toolMode !== 'edit-text' || !activePdfDoc || !activePage) {
      setDetectedTextItems([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const items = await extractPageTextItems(
          activePdfDoc,
          activePage.sourcePageNumber,
          activePage.rotation
        );
        if (!cancelled) {
          setDetectedTextItems(items);
          if (items.length === 0) {
            setEditorWarning(
              'No selectable text was detected on this page. It may be a scanned image PDF — use Add Text to place new text over it.'
            );
          } else {
            setEditorWarning(null);
          }
        }
      } catch {
        if (!cancelled) setDetectedTextItems([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toolMode, activePdfDoc, activePage?.id, activePage?.sourcePageNumber, activePage?.rotation]);

  // Element update helpers
  const handleUpdateElement = useCallback(
    (id: string, patch: Partial<EditorOverlayElement>, recordHistory = false) => {
      if (recordHistory) {
        const next = stateRef.current.elements.map((el) =>
          el.id === id ? ({ ...el, ...patch } as EditorOverlayElement) : el
        );
        commitMutation(stateRef.current.pages, next);
      } else {
        setElements((prev) =>
          prev.map((el) => (el.id === id ? ({ ...el, ...patch } as EditorOverlayElement) : el))
        );
        setExportResult(null);
      }
    },
    [commitMutation]
  );

  const handleCopy = useCallback(() => {
    const { elements: els, selectedElementId: selId } = stateRef.current;
    const target = els.find((el) => el.id === selId);
    if (target) setClipboard({ ...target });
  }, []);

  const handlePaste = useCallback(() => {
    const { clipboard: clip, activePage: page, elements: els, pages: pgs } = stateRef.current;
    if (!clip || !page) return;
    const pasted: EditorOverlayElement =
      clip.kind === 'text'
        ? {
            ...clip,
            id: makeId('txt'),
            pageId: page.id,
            sourceItemId: undefined,
            coverOriginal: false,
            x: Math.min(Math.max(12, clip.x + 18), Math.max(12, basePageSize.width - clip.width)),
            y: Math.min(Math.max(12, clip.y + 18), Math.max(12, basePageSize.height - clip.height)),
          }
        : {
            ...clip,
            id: makeId('img'),
            pageId: page.id,
            x: Math.min(Math.max(12, clip.x + 18), Math.max(12, basePageSize.width - clip.width)),
            y: Math.min(Math.max(12, clip.y + 18), Math.max(12, basePageSize.height - clip.height)),
          };
    commitMutation(pgs, [...els, pasted]);
    setSelectedElementId(pasted.id);
    setToolMode('select');
  }, [basePageSize.width, basePageSize.height, commitMutation]);

  const handleDuplicate = useCallback(() => {
    const { elements: els, selectedElementId: selId, pages: pgs } = stateRef.current;
    const target = els.find((el) => el.id === selId);
    if (!target) return;
    const copy: EditorOverlayElement =
      target.kind === 'text'
        ? {
            ...target,
            id: makeId('txt'),
            sourceItemId: undefined,
            coverOriginal: false,
            x: target.x + 18,
            y: target.y + 18,
          }
        : {
            ...target,
            id: makeId('img'),
            x: target.x + 18,
            y: target.y + 18,
          };
    commitMutation(pgs, [...els, copy]);
    setSelectedElementId(copy.id);
  }, [commitMutation]);

  const handleDeleteSelected = useCallback(() => {
    const { elements: els, selectedElementId: selId, pages: pgs } = stateRef.current;
    if (!selId) return;
    commitMutation(
      pgs,
      els.filter((el) => el.id !== selId)
    );
    setSelectedElementId(null);
    setEditingTextId(null);
  }, [commitMutation]);

  const beginInlineTextEdit = useCallback((el: PdfTextElement) => {
    snapshotBeforeTextEditRef.current = cloneSnapshot({
      pages: stateRef.current.pages,
      elements: stateRef.current.elements,
    });
    setSelectedElementId(el.id);
    setEditingTextId(el.id);
  }, []);

  const finishInlineTextEdit = useCallback(() => {
    const before = snapshotBeforeTextEditRef.current;
    snapshotBeforeTextEditRef.current = null;
    setEditingTextId(null);
    if (!before) return;
    // Record an Undo entry only if the text actually changed.
    const changed = JSON.stringify(before.elements) !== JSON.stringify(stateRef.current.elements);
    if (changed) {
      pushHistory(before);
    }
  }, [pushHistory]);

  // Global keyboard shortcuts (including dedicated zoom shortcuts Ctrl+/-/0 ONLY)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const meta = event.ctrlKey || event.metaKey;

      // Dedicated zoom shortcuts (only via Ctrl/Cmd + = / - / 0)
      if (meta && (event.key === '=' || event.key === '+')) {
        event.preventDefault();
        setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))));
        return;
      }
      if (meta && event.key === '-') {
        event.preventDefault();
        setZoom((z) => Math.max(0.35, Number((z - 0.15).toFixed(2))));
        return;
      }
      if (meta && event.key === '0') {
        event.preventDefault();
        handleFitWidth();
        return;
      }

      if (meta && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        if (!isTyping) {
          event.preventDefault();
          handleUndo();
        }
        return;
      }
      if (
        (meta && event.key.toLowerCase() === 'z' && event.shiftKey) ||
        (meta && event.key.toLowerCase() === 'y')
      ) {
        if (!isTyping) {
          event.preventDefault();
          handleRedo();
        }
        return;
      }
      if (isTyping) return;

      if (meta && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        handleCopy();
      } else if (meta && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        handlePaste();
      } else if (meta && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        handleDuplicate();
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        if (stateRef.current.selectedElementId) {
          event.preventDefault();
          handleDeleteSelected();
        }
      } else if (event.key === 'Escape') {
        if (stateRef.current.editingTextId) {
          finishInlineTextEdit();
        } else {
          setSelectedElementId(null);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleFitWidth,
    handleUndo,
    handleRedo,
    handleCopy,
    handlePaste,
    handleDuplicate,
    handleDeleteSelected,
    finishInlineTextEdit,
  ]);

  // Hand / Pan mode scroll-dragging (pans ONLY the page viewport, never objects or zoom)
  const handleViewportPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (toolMode !== 'hand') return;
    const container = viewportScrollRef.current;
    if (!container) return;
    event.preventDefault();
    setIsPanning(true);
    panRef.current = {
      startClientX: event.clientX,
      startClientY: event.clientY,
      startScrollLeft: container.scrollLeft,
      startScrollTop: container.scrollTop,
    };

    const onMove = (moveEvent: PointerEvent) => {
      const pan = panRef.current;
      if (!pan || !viewportScrollRef.current) return;
      viewportScrollRef.current.scrollLeft = pan.startScrollLeft - (moveEvent.clientX - pan.startClientX);
      viewportScrollRef.current.scrollTop = pan.startScrollTop - (moveEvent.clientY - pan.startClientY);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      panRef.current = null;
      setIsPanning(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Drag / Resize existing overlay object (NEVER creates a copy, NEVER zooms)
  const startPointerInteraction = (
    event: ReactPointerEvent,
    el: EditorOverlayElement,
    kind: 'move' | 'resize',
    corner?: ResizeCorner
  ) => {
    if (toolMode === 'hand' || toolMode === 'add-text' || toolMode === 'edit-text') return;
    event.stopPropagation();
    event.preventDefault();
    setSelectedElementId(el.id);

    snapshotBeforeDragRef.current = cloneSnapshot({ pages, elements });
    dragRef.current = {
      kind,
      corner,
      elementId: el.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origX: el.x,
      origY: el.y,
      origWidth: el.width,
      origHeight: el.height,
      aspectRatio: el.kind === 'image' ? el.aspectRatio : undefined,
      hasMoved: false,
    };

    const onMove = (moveEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const rawDx = moveEvent.clientX - drag.startClientX;
      const rawDy = moveEvent.clientY - drag.startClientY;
      if (!drag.hasMoved && Math.hypot(rawDx, rawDy) < 3) return;
      drag.hasMoved = true;

      const dx = rawDx / zoom;
      const dy = rawDy / zoom;

      setElements((prev) =>
        prev.map((item) => {
          if (item.id !== drag.elementId) return item;
          if (drag.kind === 'move') {
            return {
              ...item,
              x: Math.max(0, drag.origX + dx),
              y: Math.max(0, drag.origY + dy),
            };
          }

          let nextX = drag.origX;
          let nextY = drag.origY;
          let nextW = drag.origWidth;
          let nextH = drag.origHeight;
          const cornerKey = drag.corner ?? 'se';

          if (cornerKey.includes('e')) {
            nextW = Math.max(24, drag.origWidth + dx);
          }
          if (cornerKey.includes('w')) {
            const proposed = drag.origWidth - dx;
            if (proposed >= 24) {
              nextW = proposed;
              nextX = drag.origX + dx;
            }
          }
          if (cornerKey.includes('s')) {
            nextH = Math.max(16, drag.origHeight + dy);
          }
          if (cornerKey.includes('n')) {
            const proposed = drag.origHeight - dy;
            if (proposed >= 16) {
              nextH = proposed;
              nextY = drag.origY + dy;
            }
          }

          if (drag.aspectRatio) {
            nextH = Math.max(20, nextW / drag.aspectRatio);
            if (cornerKey.includes('n')) {
              nextY = drag.origY + (drag.origHeight - nextH);
            }
          }

          return {
            ...item,
            x: Math.max(0, nextX),
            y: Math.max(0, nextY),
            width: nextW,
            height: nextH,
          };
        })
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const before = snapshotBeforeDragRef.current;
      const drag = dragRef.current;
      dragRef.current = null;
      snapshotBeforeDragRef.current = null;

      // Only push to Undo stack if the user actually moved/resized the object
      if (before && drag && drag.hasMoved) {
        pushHistory(before);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Overlay surface click handler strictly scoped by active toolMode
  const handleOverlaySurfaceClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (!activePage) return;

    if (toolMode === 'add-text') {
      const rect = event.currentTarget.getBoundingClientRect();
      const x = Math.max(8, (event.clientX - rect.left) / zoom);
      const y = Math.max(8, (event.clientY - rect.top) / zoom);
      const newEl: PdfTextElement = {
        kind: 'text',
        id: makeId('txt'),
        pageId: activePage.id,
        text: 'New text',
        x,
        y,
        width: 170,
        height: 26,
        fontSize: 14,
        fontFamily: 'helvetica',
        bold: false,
        italic: false,
        underline: false,
        align: 'left',
        color: defaultTextColor,
        coverOriginal: false,
        coverColor: '#FFFFFF',
      };
      snapshotBeforeTextEditRef.current = cloneSnapshot({ pages, elements });
      setElements((prev) => [...prev, newEl]);
      setSelectedElementId(newEl.id);
      setEditingTextId(newEl.id);
      setToolMode('select');
      return;
    }

    if (toolMode === 'select' || toolMode === 'move') {
      if (event.target === event.currentTarget) {
        if (editingTextId) finishInlineTextEdit();
        setSelectedElementId(null);
      }
    }
  };

  // Edit existing PDF text in place (NEVER creates duplicates, preserves sampled true color & background!)
  const handlePickExistingText = (item: DetectedPdfTextItem) => {
    if (!activePage) return;

    // If this exact PDF text item already has an active replacement, reopen it instead of duplicating!
    const existing = elements.find(
      (el): el is PdfTextElement =>
        el.kind === 'text' && el.pageId === activePage.id && el.sourceItemId === item.id
    );
    if (existing) {
      beginInlineTextEdit(existing);
      return;
    }

    // Sample REAL foreground ink color and background color from the rendered PDF canvas
    const sampled = canvasRef.current
      ? sampleTextColorsFromCanvas(canvasRef.current, item, zoom)
      : { textColor: '#172554', backgroundColor: '#FFFFFF' };

    if (item.hasUnsupportedChars) {
      setEditorWarning(
        `This text line (${item.rawFontName || 'encoded font'}) contains characters outside standard PDF fonts. Standard font replacement may not render those glyphs identically.`
      );
    } else {
      setEditorWarning(null);
    }

    const replacement: PdfTextElement = {
      kind: 'text',
      id: makeId('txt'),
      pageId: activePage.id,
      sourceItemId: item.id,
      text: item.text,
      originalText: item.text,
      x: item.x,
      y: item.y,
      width: Math.max(item.width + 12, 80),
      height: Math.max(item.height, item.fontSize * 1.26),
      fontSize: item.fontSize,
      fontFamily: item.fontFamily,
      bold: item.bold,
      italic: item.italic,
      underline: false,
      align: 'left',
      color: sampled.textColor,
      coverOriginal: true,
      coverColor: sampled.backgroundColor,
      unsupportedWarning: item.hasUnsupportedChars
        ? 'Contains characters outside standard PDF font encoding.'
        : undefined,
    };

    snapshotBeforeTextEditRef.current = cloneSnapshot({ pages, elements });
    setElements((prev) => [...prev, replacement]);
    setSelectedElementId(replacement.id);
    setEditingTextId(replacement.id);
    setDefaultTextColor(sampled.textColor);
  };

  // Add Image handler
  const handleAddImageFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const imgFile = event.target.files?.[0];
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (!imgFile || !activePage) {
      if (toolMode === 'add-image') setToolMode('select');
      return;
    }

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(imgFile);
      });
      const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 200, h: img.naturalHeight || 200 });
        img.onerror = () => reject(new Error('Unsupported image file.'));
        img.src = dataUrl;
      });
      const ratio = dims.w / Math.max(1, dims.h);
      const drawW = Math.min(200, basePageSize.width * 0.45);
      const drawH = drawW / ratio;
      const newImg: PdfImageElement = {
        kind: 'image',
        id: makeId('img'),
        pageId: activePage.id,
        name: imgFile.name,
        dataUrl,
        mimeType: imgFile.type || 'image/png',
        x: Math.max(24, (basePageSize.width - drawW) / 2),
        y: Math.max(24, (basePageSize.height - drawH) / 4),
        width: drawW,
        height: drawH,
        aspectRatio: ratio,
      };
      commitMutation(pages, [...elements, newImg]);
      setSelectedElementId(newImg.id);
      setToolMode('select');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to insert image.');
      setToolMode('select');
    }
  };

  // Page management
  const rotatePageAt = (index: number) => {
    const nextPages = pages.map((p, idx) =>
      idx === index ? { ...p, rotation: ((p.rotation + 90) % 360) as 0 | 90 | 180 | 270 } : p
    );
    commitMutation(nextPages, elements);
  };

  const movePage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= pages.length || fromIndex === toIndex) return;
    const nextPages = [...pages];
    const [moved] = nextPages.splice(fromIndex, 1);
    nextPages.splice(toIndex, 0, moved);
    commitMutation(nextPages, elements);
    setActivePageIndex(toIndex);
  };

  const deletePageIds = (idsToDelete: string[]) => {
    if (idsToDelete.length === 0) return;
    const remaining = pages.filter((p) => !idsToDelete.includes(p.id));
    if (remaining.length === 0) {
      setExportError('At least one page must remain in the document.');
      return;
    }
    const delSet = new Set(idsToDelete);
    const nextElements = elements.filter((el) => !delSet.has(el.pageId));
    commitMutation(remaining, nextElements);
    setCheckedPageIds([]);
    setActivePageIndex((idx) => Math.min(idx, remaining.length - 1));
    setSelectedElementId(null);
  };

  const handleImportPages = async (
    importedBytes: Uint8Array,
    _fileName: string,
    selectedPageNumbers: number[]
  ) => {
    try {
      const sourceId = makeId('src');
      const loadedDoc = await loadPdfDocument(importedBytes);
      sourcesRef.current = { ...sourcesRef.current, [sourceId]: importedBytes };
      pdfDocsRef.current = { ...pdfDocsRef.current, [sourceId]: loadedDoc };

      const newPages: EditorPageState[] = selectedPageNumbers.map((pageNum) => ({
        id: makeId('pg'),
        sourceId,
        sourcePageNumber: pageNum,
        rotation: 0,
      }));
      commitMutation([...pages, ...newPages], elements);
      setPdfDocsVersion((v) => v + 1);
      setActivePageIndex(pages.length);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to import selected pages.');
    }
  };

  const getCurrentDocAndVersion = async (): Promise<{ documentId: string; versionId: string }> => {
    if (!documentIdRef.current) {
      documentIdRef.current = await createDocumentFingerprint(file);
    }
    const documentId = documentIdRef.current;
    const versionId = await createVersionFingerprint(documentId, {
      pages: pages.map((p) => ({
        sourceId: p.sourceId,
        sourcePageNumber: p.sourcePageNumber,
        rotation: p.rotation,
      })),
      elements,
    });
    return { documentId, versionId };
  };

  // Saving a version records metadata without deducting a download
  const handleSaveVersion = async () => {
    if (editingTextId) finishInlineTextEdit();
    setExportError(null);
    setQuotaNotice(null);
    if (!user) {
      setQuotaNotice('Sign in to save version metadata to your account. Editing locally never deducts downloads.');
      return;
    }
    setIsSavingVersion(true);
    try {
      const { documentId, versionId } = await getCurrentDocAndVersion();
      await saveDocumentVersion({
        documentId,
        versionId,
        fileName: file.name,
        toolId: 'pdf-editor',
      });
      setQuotaNotice('Saved current version — 0 downloads deducted.');
    } catch {
      setExportError('Unable to save version metadata right now.');
    } finally {
      setIsSavingVersion(false);
    }
  };

  // Export & Verify with Backend-Enforced Version-Based Download Counting
  const handleExport = async () => {
    if (editingTextId) finishInlineTextEdit();
    setIsExporting(true);
    setExportError(null);
    setQuotaNotice(null);
    setExportResult(null);

    if (!user) {
      setExportError(
        'Please sign in before downloading. Normal accounts require an active subscription plan; the verified Owner/Admin has lifetime unlimited access.'
      );
      setIsExporting(false);
      return;
    }

    let documentId = '';
    let versionId = '';
    let reservationId: string | undefined;

    try {
      const ids = await getCurrentDocAndVersion();
      documentId = ids.documentId;
      versionId = ids.versionId;

      const authRes = await authorizeDownload({
        documentId,
        versionId,
        fileName: file.name,
        toolId: 'pdf-editor',
      });
      if (!authRes.allowed) {
        setExportError(authRes.error || 'Download blocked by subscription quota.');
        return;
      }
      reservationId = authRes.reservationId;

      const exportedBytes = await exportEditedPdf(sourcesRef.current, pages, elements);
      const verification = await verifyExportedPdf(exportedBytes, pages.length);
      if (!verification.valid) {
        await failDownload({ reservationId, documentId, versionId });
        setExportError(
          (verification.error || 'Export verification failed.') + ' No download was deducted.'
        );
        return;
      }

      downloadBytes(exportedBytes, file.name, 'application/pdf');
      const confirmed = await confirmDownload({
        reservationId,
        documentId,
        versionId,
        fileName: file.name,
        toolId: 'pdf-editor',
      });
      setExportResult({ bytes: exportedBytes, verification });
      if (confirmed.deducted) {
        setQuotaNotice('Downloaded new version — 1 download deducted.');
      } else {
        setQuotaNotice('Downloaded — 0 downloads deducted (unchanged version or Admin unlimited).');
      }
    } catch (err) {
      if (documentId && versionId) {
        await failDownload({ reservationId, documentId, versionId });
      }
      setExportError(
        (err instanceof Error ? err.message : 'Failed to export PDF.') + ' No download was deducted.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handlePageJumpSubmit = () => {
    const num = Number(pageInput);
    if (Number.isFinite(num) && num >= 1 && num <= pages.length) {
      setActivePageIndex(Math.floor(num) - 1);
    } else {
      setPageInput(String(activePageIndex + 1));
    }
  };

  const activateToolMode = (mode: EditorToolMode) => {
    if (editingTextId) finishInlineTextEdit();
    setEditorWarning(null);
    if (mode === 'add-image') {
      imageInputRef.current?.click();
      return;
    }
    setToolMode(mode);
  };

  const activeToolbarColor =
    selectedElement?.kind === 'text' ? selectedElement.color : defaultTextColor;

  const handleToolbarColorChange = (colorHex: string) => {
    setDefaultTextColor(colorHex);
    if (selectedElement?.kind === 'text') {
      handleUpdateElement(selectedElement.id, { color: colorHex }, true);
    }
  };

  const TOOL_BUTTONS: Array<{
    id: EditorToolMode;
    label: string;
    icon: typeof MousePointer2;
  }> = [
    { id: 'select', label: 'Select', icon: MousePointer2 },
    { id: 'edit-text', label: 'Edit Text', icon: TextCursorInput },
    { id: 'add-text', label: 'Add Text', icon: Type },
    { id: 'move', label: 'Move', icon: Move },
    { id: 'add-image', label: 'Add Image', icon: ImagePlus },
    { id: 'hand', label: 'Hand', icon: Hand },
  ];

  const renderContextualToolbar = (el: EditorOverlayElement) => {
    const placeBelow = el.y * zoom < 44;
    return (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        style={{
          left: `${Math.max(0, el.x * zoom)}px`,
          top: placeBelow ? `${(el.y + el.height) * zoom + 10}px` : `${el.y * zoom - 44}px`,
        }}
        className="absolute z-20 inline-flex items-center gap-0.5 px-1.5 h-9 rounded-lg bg-white border border-[#CBD5E1] shadow-panel whitespace-nowrap"
      >
        {el.kind === 'text' ? (
          <button
            type="button"
            onClick={() => beginInlineTextEdit(el)}
            title="Edit text"
            className="inline-flex items-center gap-1 px-2 h-7 rounded-md text-[12px] font-medium text-[#172554] hover:bg-[#EFF6FF] hover:text-[#1E40AF] cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setToolMode('move')}
          title="Move object"
          className={`inline-flex items-center gap-1 px-2 h-7 rounded-md text-[12px] font-medium cursor-pointer ${
            toolMode === 'move'
              ? 'bg-[#EFF6FF] text-[#1E40AF]'
              : 'text-[#172554] hover:bg-[#EFF6FF] hover:text-[#1E40AF]'
          }`}
        >
          <Move className="w-3.5 h-3.5" />
          <span>Move</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          title="Copy (Ctrl+C)"
          className="inline-flex items-center gap-1 px-2 h-7 rounded-md text-[12px] font-medium text-[#172554] hover:bg-[#EFF6FF] hover:text-[#1E40AF] cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Copy</span>
        </button>
        <button
          type="button"
          onClick={handleDuplicate}
          title="Duplicate (Ctrl+D)"
          className="inline-flex items-center gap-1 px-2 h-7 rounded-md text-[12px] font-medium text-[#172554] hover:bg-[#EFF6FF] hover:text-[#1E40AF] cursor-pointer"
        >
          <CopyPlus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Duplicate</span>
        </button>
        <div className="w-px h-4 bg-[#E2E8F0] mx-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={handleDeleteSelected}
          title="Delete (Del)"
          className="inline-flex items-center gap-1 px-2 h-7 rounded-md text-[12px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete</span>
        </button>
      </div>
    );
  };

  const renderResizeHandles = (el: EditorOverlayElement) => {
    const corners: Array<{ id: ResizeCorner; className: string }> = [
      { id: 'nw', className: '-left-1.5 -top-1.5 cursor-nwse-resize' },
      { id: 'ne', className: '-right-1.5 -top-1.5 cursor-nesw-resize' },
      { id: 'sw', className: '-left-1.5 -bottom-1.5 cursor-nesw-resize' },
      { id: 'se', className: '-right-1.5 -bottom-1.5 cursor-nwse-resize' },
    ];
    return corners.map((c) => (
      <div
        key={c.id}
        onPointerDown={(e) => startPointerInteraction(e, el, 'resize', c.id)}
        onClick={(e) => e.stopPropagation()}
        title="Drag to resize"
        className={`w-3 h-3 bg-white border-2 border-[#1E40AF] rounded-[2px] absolute ${c.className}`}
      />
    ));
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex flex-col overflow-hidden">
      <input
        ref={imageInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={(e) => void handleAddImageFile(e)}
        className="sr-only"
      />

      {/* Top Editor Header */}
      <header className="h-14 shrink-0 bg-white border-b border-[#E2E8F0] px-3 sm:px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-[13px] font-medium text-[#172554] hover:bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <div className="min-w-0">
            <p className="font-display text-[14px] font-semibold text-[#172554] truncate">
              {file.name}
            </p>
            <p className="text-[11px] text-[#64748B] font-mono tabular-nums truncate hidden sm:block">
              {pages.length} {pages.length === 1 ? 'page' : 'pages'} · No watermark · Export preserves filename
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={historyPast.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#172554] disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={historyFuture.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#172554] disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={loading || pages.length === 0 || isSavingVersion}
            onClick={() => void handleSaveVersion()}
            title="Save version (never deducts a download)"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-[13px] font-semibold text-[#172554] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isSavingVersion ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Save</span>
          </button>

          <button
            type="button"
            disabled={loading || pages.length === 0 || isExporting}
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 px-4 h-9 rounded-lg text-[13px] font-semibold text-white bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{isExporting ? 'Exporting...' : 'Export PDF'}</span>
          </button>
        </div>
      </header>

      {/* Consistent Primary Tool & View Toolbar */}
      <div className="shrink-0 bg-white border-b border-[#E2E8F0] px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Mode Switcher — 6 clearly separated modes */}
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => setShowMobilePages((v) => !v)}
            className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] text-[#172554] hover:bg-[#F8FAFC] cursor-pointer"
            aria-label="Toggle page thumbnails"
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          {TOOL_BUTTONS.map((item) => {
            const Icon = item.icon;
            const active = toolMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => activateToolMode(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1E40AF] border border-[#93C5FD]'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#172554] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="w-px h-5 bg-[#E2E8F0] mx-1 hidden sm:block" aria-hidden="true" />

          {/* Visible Text Color Picker in Toolbar */}
          <label
            title="Active text color"
            className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] cursor-pointer text-[12px] font-mono text-[#172554]"
          >
            <span
              className="w-4 h-4 rounded border border-[#CBD5E1] shrink-0"
              style={{ backgroundColor: activeToolbarColor }}
              aria-hidden="true"
            />
            <span className="hidden md:inline uppercase">{activeToolbarColor}</span>
            <input
              type="color"
              value={activeToolbarColor}
              onChange={(e) => handleToolbarColorChange(e.target.value.toUpperCase())}
              aria-label="Text color"
              className="sr-only"
            />
          </label>

          {/* Always-visible Delete button when an object is selected */}
          {selectedElement ? (
            <button
              type="button"
              onClick={handleDeleteSelected}
              title="Delete selected object (Del)"
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[13px] font-medium text-red-700 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-[13px] font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#172554] border border-transparent cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            <span className="hidden xl:inline">Import Pages</span>
          </button>
        </div>

        {/* Dedicated Page Navigation & Zoom Controls */}
        <div className="flex items-center gap-1.5 ml-auto">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-1 h-9">
            <button
              type="button"
              disabled={activePageIndex <= 0}
              onClick={() => setActivePageIndex((i) => Math.max(0, i - 1))}
              aria-label="Previous page"
              className="p-1 text-[#172554] disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={handlePageJumpSubmit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handlePageJumpSubmit();
              }}
              aria-label="Current page number"
              className="w-9 text-center bg-white border border-[#E2E8F0] rounded text-[12px] font-mono text-[#172554] tabular-nums py-0.5"
            />
            <span className="text-[12px] text-[#64748B] font-mono tabular-nums pr-1">
              / {pages.length || 1}
            </span>
            <button
              type="button"
              disabled={activePageIndex >= pages.length - 1}
              onClick={() => setActivePageIndex((i) => Math.min(pages.length - 1, i + 1))}
              aria-label="Next page"
              className="p-1 text-[#172554] disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-1 h-9">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="p-1 text-[#172554] cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="w-11 text-center font-mono text-[12px] text-[#172554] tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="p-1 text-[#172554] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleFitWidth}
            title="Fit to width (Ctrl+0)"
            className="hidden md:inline-flex items-center px-2.5 h-9 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[12px] font-medium text-[#172554] cursor-pointer whitespace-nowrap"
          >
            Fit Width
          </button>
          <button
            type="button"
            onClick={handleFitPage}
            title="Fit to page"
            aria-label="Fit to page"
            className="hidden md:inline-flex items-center gap-1 px-2.5 h-9 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[12px] font-medium text-[#172554] cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fit
          </button>
          <button
            type="button"
            onClick={() => activePage && rotatePageAt(activePageIndex)}
            title="Rotate current page 90°"
            aria-label="Rotate current page"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#EFF6FF] hover:text-[#1E40AF] text-[#172554] cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowMobileInspector((v) => !v)}
            className="xl:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] text-[#172554] hover:bg-[#F8FAFC] cursor-pointer"
            aria-label="Toggle formatting inspector"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Honest Warning / Error / Export Verification Banners */}
      {editorWarning ? (
        <div
          role="status"
          className="shrink-0 bg-amber-50 border-b border-amber-200 px-5 py-2 flex items-center justify-between gap-3 text-[13px] text-amber-950"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="truncate">{editorWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setEditorWarning(null)}
            className="text-amber-700 hover:text-amber-950 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {exportError ? (
        <div
          role="alert"
          className="shrink-0 bg-red-50 border-b border-red-200 px-5 py-2.5 flex items-center justify-between gap-3 text-[13px] text-red-900"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
            <span className="truncate">{exportError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!user && onOpenAuth ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3 py-1 rounded-lg bg-[#172554] hover:bg-[#1E40AF] text-white text-[12px] font-semibold cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="text-red-700 hover:text-red-900 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {quotaNotice ? (
        <div
          role="status"
          className="shrink-0 bg-emerald-50 border-b border-emerald-200 px-5 py-2 flex items-center justify-between gap-3 text-[13px] text-emerald-900"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="truncate">{quotaNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setQuotaNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {exportResult ? (
        <div
          role="status"
          className="shrink-0 bg-[#EFF6FF] border-b border-[#BFDBFE] px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#172554]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#1E40AF] shrink-0" />
            <span>
              Exported & verified <strong>{file.name}</strong> ({exportResult.verification.pageCount}{' '}
              {exportResult.verification.pageCount === 1 ? 'page' : 'pages'},{' '}
              <span className="font-mono tabular-nums">
                {formatBytes(exportResult.verification.byteLength)}
              </span>
              ) — zero watermarks added.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onInspectExported ? (
              <button
                type="button"
                onClick={() => onInspectExported(exportResult.bytes, file.name)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#93C5FD] text-[#1E40AF] font-semibold hover:bg-[#DBEAFE] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Inspect exported PDF
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setExportResult(null)}
              className="text-[#475569] hover:text-[#172554] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Main 3-Pane Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Sidebar: Page Thumbnails */}
        <aside
          className={`${
            showMobilePages ? 'flex absolute inset-y-0 left-0 z-30 shadow-panel' : 'hidden lg:flex'
          } w-56 shrink-0 flex-col bg-[#F8FAFC] border-r border-[#E2E8F0]`}
        >
          <div className="px-3.5 py-2.5 border-b border-[#E2E8F0] flex items-center justify-between gap-2 bg-white">
            <span className="text-[12px] font-semibold text-[#172554] font-mono tabular-nums">
              Pages ({pages.length})
            </span>
            {checkedPageIds.length > 0 ? (
              <button
                type="button"
                onClick={() => deletePageIds(checkedPageIds)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Delete ({checkedPageIds.length})
              </button>
            ) : (
              <span className="text-[11px] text-[#64748B]">Drag to reorder</span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {pages.map((page, index) => (
              <PdfPageThumbnail
                key={page.id}
                page={page}
                index={index}
                totalPages={pages.length}
                pdfDoc={pdfDocsRef.current[page.sourceId] ?? null}
                isActive={index === activePageIndex}
                isChecked={checkedPageIds.includes(page.id)}
                isDragging={draggingPageId === page.id}
                isDragTarget={dragTargetPageId === page.id && draggingPageId !== page.id}
                onSelect={() => {
                  setActivePageIndex(index);
                  setShowMobilePages(false);
                }}
                onToggleCheck={() =>
                  setCheckedPageIds((prev) =>
                    prev.includes(page.id)
                      ? prev.filter((id) => id !== page.id)
                      : [...prev, page.id]
                  )
                }
                onMoveUp={() => movePage(index, index - 1)}
                onMoveDown={() => movePage(index, index + 1)}
                onRotate={() => rotatePageAt(index)}
                onDelete={() => deletePageIds([page.id])}
                onDragStart={() => setDraggingPageId(page.id)}
                onDragOver={() => setDragTargetPageId(page.id)}
                onDrop={() => {
                  if (!draggingPageId || draggingPageId === page.id) return;
                  const fromIdx = pages.findIndex((p) => p.id === draggingPageId);
                  if (fromIdx !== -1) movePage(fromIdx, index);
                  setDraggingPageId(null);
                  setDragTargetPageId(null);
                }}
                onDragEnd={() => {
                  setDraggingPageId(null);
                  setDragTargetPageId(null);
                }}
              />
            ))}
          </div>
        </aside>

        {/* Center Document Viewport */}
        <main
          ref={viewportScrollRef}
          onPointerDown={handleViewportPointerDown}
          className={`flex-1 overflow-auto bg-[#F1F5F9] p-6 sm:p-10 flex justify-center items-start ${
            toolMode === 'hand'
              ? isPanning
                ? 'cursor-grabbing select-none'
                : 'cursor-grab select-none'
              : ''
          }`}
          style={{ touchAction: toolMode === 'hand' ? 'none' : 'manipulation' }}
        >
          {loading ? (
            <div className="my-auto flex flex-col items-center gap-3 text-[#475569]">
              <Loader2 className="w-7 h-7 animate-spin text-[#1E40AF]" />
              <p className="text-[14px] font-medium">Rendering PDF pages...</p>
            </div>
          ) : loadError ? (
            <div className="my-auto max-w-md rounded-2xl bg-white border border-red-200 p-8 text-center shadow-soft">
              <AlertCircle className="w-8 h-8 mx-auto text-red-700" />
              <h2 className="mt-3 font-display text-[17px] font-bold text-[#172554]">
                Could not open PDF
              </h2>
              <p className="mt-2 text-[14px] text-[#475569]">{loadError}</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-5 py-2.5 rounded-lg bg-[#172554] text-white text-[14px] font-semibold cursor-pointer"
              >
                Return to homepage
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 pt-6 pb-8">
              {toolMode !== 'select' ? (
                <div className="px-3.5 py-1.5 rounded-lg bg-white border border-[#BFDBFE] text-[12px] font-medium text-[#1E40AF] shadow-xs">
                  {toolMode === 'edit-text' &&
                    'Edit Text mode: Click any highlighted line on the PDF to edit it in place without creating duplicates.'}
                  {toolMode === 'add-text' &&
                    'Add Text mode: Click anywhere on the page to place a new text box.'}
                  {toolMode === 'move' &&
                    'Move mode: Drag any added or edited object to reposition it.'}
                  {toolMode === 'hand' &&
                    'Hand / Pan mode: Drag anywhere to pan around the page.'}
                </div>
              ) : null}

              <div
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                className={`relative bg-white shadow-panel border border-[#CBD5E1] ${
                  toolMode === 'add-text' ? 'cursor-crosshair' : ''
                }`}
                style={{
                  width: `${Math.max(1, Math.floor(basePageSize.width * zoom))}px`,
                  height: `${Math.max(1, Math.floor(basePageSize.height * zoom))}px`,
                  touchAction: 'manipulation',
                }}
              >
                <canvas ref={canvasRef} className="block pointer-events-none select-none" />

                {/* Interactive overlay layer (disabled completely during Hand / Pan mode) */}
                <div
                  onClick={handleOverlaySurfaceClick}
                  className={`absolute inset-0 ${
                    toolMode === 'hand' ? 'pointer-events-none' : ''
                  }`}
                >
                  {/* Existing PDF text runs — active ONLY in Edit Text mode */}
                  {toolMode === 'edit-text'
                    ? detectedTextItems.map((item) => {
                        const alreadyEdited = elements.some(
                          (el) =>
                            el.kind === 'text' &&
                            el.pageId === activePage?.id &&
                            el.sourceItemId === item.id
                        );
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePickExistingText(item);
                            }}
                            title={
                              alreadyEdited
                                ? `Re-edit replaced text: ${item.text}`
                                : `Edit text: ${item.text}`
                            }
                            className={`absolute rounded-[2px] cursor-text transition-colors ${
                              alreadyEdited
                                ? 'border border-[#1E40AF]/40'
                                : 'border border-transparent hover:border-[#1E40AF] hover:bg-[#3B82F6]/15'
                            }`}
                            style={{
                              left: `${item.x * zoom}px`,
                              top: `${item.y * zoom}px`,
                              width: `${item.width * zoom}px`,
                              height: `${item.height * zoom}px`,
                            }}
                          />
                        );
                      })
                    : null}

                  {/* Contextual Toolbar anchored to selected object */}
                  {selectedElement &&
                  selectedElement.pageId === activePage?.id &&
                  toolMode !== 'hand'
                    ? renderContextualToolbar(selectedElement)
                    : null}

                  {/* Added / Edited Text & Image Objects */}
                  {activePageElements.map((el) => {
                    const isSelected = el.id === selectedElementId;
                    const isInlineEditing = el.kind === 'text' && el.id === editingTextId;
                    const canDrag = toolMode === 'select' || toolMode === 'move';

                    if (el.kind === 'image') {
                      return (
                        <div
                          key={el.id}
                          onPointerDown={(e) => {
                            if (canDrag) startPointerInteraction(e, el, 'move');
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (toolMode === 'select' || toolMode === 'move') {
                              setSelectedElementId(el.id);
                            }
                          }}
                          style={{
                            left: `${el.x * zoom}px`,
                            top: `${el.y * zoom}px`,
                            width: `${el.width * zoom}px`,
                            height: `${el.height * zoom}px`,
                          }}
                          className={`absolute select-none ${
                            canDrag ? 'cursor-move' : 'cursor-default'
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#1E40AF]'
                              : 'hover:ring-1 hover:ring-[#60A5FA]'
                          }`}
                        >
                          <img
                            src={el.dataUrl}
                            alt={el.name}
                            draggable={false}
                            className="w-full h-full object-fill pointer-events-none"
                          />
                          {isSelected && canDrag ? renderResizeHandles(el) : null}
                        </div>
                      );
                    }

                    const textEl = el as PdfTextElement;
                    return (
                      <div
                        key={textEl.id}
                        onPointerDown={(e) => {
                          if (isInlineEditing || !canDrag) return;
                          startPointerInteraction(e, textEl, 'move');
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          if (toolMode === 'select' || toolMode === 'edit-text') {
                            beginInlineTextEdit(textEl);
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (toolMode === 'edit-text') {
                            beginInlineTextEdit(textEl);
                          } else if (toolMode === 'select' || toolMode === 'move') {
                            setSelectedElementId(textEl.id);
                          }
                        }}
                        style={{
                          left: `${textEl.x * zoom}px`,
                          top: `${textEl.y * zoom}px`,
                          width: `${textEl.width * zoom}px`,
                          minHeight: `${textEl.height * zoom}px`,
                          backgroundColor: textEl.coverOriginal ? textEl.coverColor : 'transparent',
                          color: textEl.color,
                          fontFamily: FONT_CSS_MAP[textEl.fontFamily],
                          fontSize: `${textEl.fontSize * zoom}px`,
                          fontWeight: textEl.bold ? 700 : 400,
                          fontStyle: textEl.italic ? 'italic' : 'normal',
                          textDecoration: textEl.underline ? 'underline' : 'none',
                          textAlign: textEl.align,
                          lineHeight: 1.24,
                        }}
                        className={`absolute rounded-[2px] ${
                          isSelected
                            ? 'ring-2 ring-[#1E40AF]'
                            : 'hover:ring-1 hover:ring-[#93C5FD]'
                        } ${
                          isInlineEditing
                            ? 'cursor-text'
                            : toolMode === 'move'
                            ? 'cursor-grab active:cursor-grabbing select-none'
                            : canDrag
                            ? 'cursor-move select-none'
                            : 'cursor-text select-none'
                        }`}
                      >
                        {isInlineEditing ? (
                          <textarea
                            autoFocus
                            value={textEl.text}
                            onPointerDown={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              handleUpdateElement(textEl.id, { text: e.target.value }, false)
                            }
                            onBlur={finishInlineTextEdit}
                            style={{
                              fontFamily: 'inherit',
                              fontSize: 'inherit',
                              fontWeight: 'inherit',
                              fontStyle: 'inherit',
                              textDecoration: 'inherit',
                              textAlign: 'inherit',
                              color: 'inherit',
                              lineHeight: 'inherit',
                            }}
                            className="w-full h-full min-h-[1.3em] bg-transparent outline-none resize-none p-0 m-0 block overflow-hidden"
                          />
                        ) : (
                          <div className="whitespace-pre-wrap break-words pointer-events-none">
                            {textEl.text || ' '}
                          </div>
                        )}
                        {isSelected && !isInlineEditing && canDrag
                          ? renderResizeHandles(textEl)
                          : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Right Formatting Inspector */}
        <aside
          className={`${
            showMobileInspector
              ? 'flex absolute inset-y-0 right-0 z-30 shadow-panel'
              : 'hidden xl:flex'
          } w-72 shrink-0 flex-col bg-white border-l border-[#E2E8F0] overflow-y-auto`}
        >
          <EditorInspector
            selectedElement={selectedElement}
            hasClipboard={Boolean(clipboard)}
            onUpdateElement={handleUpdateElement}
            onStartInlineEdit={() => {
              if (selectedElement?.kind === 'text') {
                beginInlineTextEdit(selectedElement);
              }
            }}
            onActivateMove={() => setToolMode('move')}
            onCopy={handleCopy}
            onPaste={handlePaste}
            onDuplicate={handleDuplicate}
            onDelete={handleDeleteSelected}
          />
        </aside>
      </div>

      <ImportPagesModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImport={(bytes, name, selected) => void handleImportPages(bytes, name, selected)}
      />
    </div>
  );
}
