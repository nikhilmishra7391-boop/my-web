import { useEffect } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { PDF_TOOLS_CATALOG, type PdfToolDefinition } from '../../shared/toolsCatalog';
import type { LocalDocumentItem } from '../types/documents';
import { ToolIcon } from './ToolIcon';

interface ToolPickerModalProps {
  document: LocalDocumentItem | null;
  onSelectTool: (tool: PdfToolDefinition, doc: LocalDocumentItem) => void;
  onClose: () => void;
}

export function ToolPickerModal({ document, onSelectTool, onClose }: ToolPickerModalProps) {
  useEffect(() => {
    if (!document) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [document, onClose]);

  if (!document) return null;

  const compatibleTools = PDF_TOOLS_CATALOG.filter(
    (tool) =>
      tool.acceptedMimeTypes.includes(document.mimeType) ||
      tool.acceptedExtensions.includes(document.extension)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172554]/30 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tool-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[82vh] rounded-2xl bg-white border border-[#E2E8F0] shadow-panel flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="tool-picker-title"
              className="font-display text-[17px] font-bold text-[#172554]"
            >
              Choose a tool for this document
            </h2>
            <p className="text-[13px] text-[#64748B] truncate mt-0.5">{document.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tool picker"
            className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F1F5F9] text-[#475569] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {compatibleTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool, document)}
              className="group text-left p-4 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#1E40AF] hover:bg-[#F8FAFC] transition-colors flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#1E40AF] shrink-0">
                  <ToolIcon icon={tool.icon} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[14px] font-semibold text-[#172554] truncate">
                    {tool.name}
                  </p>
                  <p className="text-[12px] text-[#64748B] truncate">{tool.category}</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1E40AF] shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
