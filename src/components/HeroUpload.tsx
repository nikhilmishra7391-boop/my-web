import { type ChangeEvent, type DragEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  FileText,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import type { LocalDocumentItem } from '../types/documents';
import { inspectSelectedFiles } from '../services/documentService';

interface HeroUploadProps {
  documents: LocalDocumentItem[];
  onAddDocuments: (items: LocalDocumentItem[]) => void;
  onRemoveDocument: (id: string) => void;
  onClearDocuments: () => void;
  onPreviewDocument: (item: LocalDocumentItem) => void;
  onOpenEditorWithFile: (item: LocalDocumentItem) => void;
  onOpenToolPicker: (item: LocalDocumentItem) => void;
  onTrySamplePdf: () => Promise<void>;
}

export function HeroUpload({
  documents,
  onAddDocuments,
  onRemoveDocument,
  onClearDocuments,
  onPreviewDocument,
  onOpenEditorWithFile,
  onOpenToolPicker,
  onTrySamplePdf,
}: HeroUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIsInspecting(true);
    setUploadErrors([]);

    try {
      const result = await inspectSelectedFiles(fileList, {
        acceptedMimeTypes: ['application/pdf'],
        acceptedExtensions: ['.pdf'],
      });
      if (result.items.length > 0) {
        onAddDocuments(result.items);
      }
      if (result.errors.length > 0) {
        setUploadErrors(result.errors);
      }
    } finally {
      setIsInspecting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFiles(event.target.files);
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget === event.target) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    void handleFiles(event.dataTransfer.files);
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  return (
    <section
      id="top"
      className="relative bg-white border-b border-[#E2E8F0] pt-14 pb-16 sm:pt-20 sm:pb-24"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        <div className="max-w-3xl mx-auto text-center">
          <h1
            className="font-display font-bold tracking-[-0.03em] leading-[1.12] text-[#172554]"
            style={{
              fontSize: 'clamp(2.25rem, 4.4vw, 3.65rem)',
              textWrap: 'balance',
            }}
          >
            Everything You Need to Work with PDFs
          </h1>
          <p className="mt-5 text-[16px] sm:text-[18px] leading-[1.65] text-[#475569] max-w-2xl mx-auto">
            Edit, convert, fill and manage your PDF documents with powerful tools.
          </p>
        </div>

        {/* Main Working Upload Area */}
        <div className="mt-10 sm:mt-12 max-w-3xl mx-auto">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Choose PDF file"
          />

          <div
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all duration-150 ${
              isDragging
                ? 'border-[#1E40AF] bg-[#EFF6FF]'
                : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8]'
            }`}
          >
            <div className="w-14 h-14 mx-auto rounded-xl bg-white border border-[#E2E8F0] shadow-soft flex items-center justify-center text-[#1E40AF]">
              <Upload className="w-6 h-6" strokeWidth={1.8} />
            </div>

            <h2 className="mt-5 font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.015em] text-[#172554]">
              {isDragging ? 'Release to inspect your PDF' : 'Drop your PDF file here'}
            </h2>
            <p className="mt-2 text-[14px] sm:text-[15px] text-[#475569]">
              Drag and drop one or more PDF files, or select them from your device.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={openFilePicker}
                disabled={isInspecting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 text-[15px] font-semibold text-white bg-[#1E40AF] hover:bg-[#172554] disabled:opacity-60 rounded-xl transition-colors duration-150 shadow-soft cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] focus-visible:ring-offset-2"
              >
                <FileText className="w-4 h-4" />
                {isInspecting ? 'Reading file...' : 'Choose PDF File'}
              </button>
              <a
                href="#tools"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-[15px] font-medium text-[#172554] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF]"
              >
                Explore All 12 Tools
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <p className="mt-5 text-[13px] text-[#64748B]">
              PDF format · Up to {BRAND.uploadLimitMB} MB per file · Preview & editing run locally in your browser
            </p>
            <button
              type="button"
              onClick={() => void onTrySamplePdf()}
              className="mt-2.5 text-[13px] font-semibold text-[#1E40AF] hover:underline cursor-pointer"
            >
              No PDF handy? Open a generated 2-page sample PDF in the editor
            </button>
          </div>

          {/* Validation Errors */}
          {uploadErrors.length > 0 ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 flex items-start justify-between gap-3 text-left"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
                <div className="space-y-1 text-[13px] text-red-900">
                  {uploadErrors.map((err, idx) => (
                    <p key={`${err}-${idx}`}>{err}</p>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUploadErrors([])}
                aria-label="Dismiss upload errors"
                className="p-1 text-red-700 hover:text-red-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : null}

          {/* Real Queued Files Panel */}
          {documents.length > 0 ? (
            <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white shadow-soft overflow-hidden text-left">
              <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-4">
                <p className="text-[13px] font-semibold text-[#172554] tabular-nums">
                  Selected files ({documents.length})
                </p>
                <button
                  type="button"
                  onClick={onClearDocuments}
                  className="text-[13px] font-medium text-[#475569] hover:text-[#172554] transition-colors cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <ul className="divide-y divide-[#E2E8F0]">
                {documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#1E40AF] shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#172554] truncate">
                          {doc.name}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#64748B] font-mono tabular-nums">
                          <span>{doc.sizeFormatted}</span>
                          {doc.pdfVersion ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>PDF {doc.pdfVersion}</span>
                            </>
                          ) : null}
                          {doc.estimatedPageCount ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>~{doc.estimatedPageCount} {doc.estimatedPageCount === 1 ? 'page' : 'pages'}</span>
                            </>
                          ) : null}
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{doc.lastModifiedFormatted}</span>
                        </div>
                        {doc.validationWarning ? (
                          <p className="mt-1.5 text-[12px] text-amber-800">
                            {doc.validationWarning}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0 sm:pl-2">
                      <button
                        type="button"
                        onClick={() => onOpenEditorWithFile(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-semibold text-white bg-[#1E40AF] hover:bg-[#172554] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Edit PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreviewDocument(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[#172554] bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenToolPicker(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[#172554] bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        More Tools
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveDocument(doc.id)}
                        aria-label={`Remove ${doc.name}`}
                        className="p-2 text-[#64748B] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
