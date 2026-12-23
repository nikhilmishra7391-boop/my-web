import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  CopyPlus,
  Italic,
  Trash2,
  Underline,
} from 'lucide-react';
import type {
  EditorOverlayElement,
  PdfFontFamily,
  PdfImageElement,
  PdfTextElement,
} from '../../types/editor';

interface EditorInspectorProps {
  selectedElement: EditorOverlayElement | null;
  hasClipboard: boolean;
  onUpdateElement: (id: string, patch: Partial<EditorOverlayElement>, recordHistory?: boolean) => void;
  onStartInlineEdit: () => void;
  onActivateMove: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const COLOR_SWATCHES = ['#172554', '#0F172A', '#1E40AF', '#334155', '#B91C1C', '#047857'];

export function EditorInspector({
  selectedElement,
  hasClipboard,
  onUpdateElement,
  onStartInlineEdit,
  onActivateMove,
  onCopy,
  onPaste,
  onDuplicate,
  onDelete,
}: EditorInspectorProps) {
  if (!selectedElement) {
    return (
      <div className="p-5 space-y-4">
        <h3 className="font-display text-[14px] font-semibold text-[#172554]">Properties</h3>
        <p className="text-[13px] leading-[1.6] text-[#64748B]">
          Select any text or image box on the page to edit formatting, position, size, or duplicate it.
        </p>
        {hasClipboard ? (
          <button
            type="button"
            onClick={onPaste}
            className="w-full py-2 px-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[13px] font-semibold text-[#1E40AF] transition-colors cursor-pointer"
          >
            Paste copied object
          </button>
        ) : null}
        <div className="pt-4 border-t border-[#E2E8F0] space-y-2 text-[12px] text-[#64748B]">
          <p className="font-semibold text-[#172554]">Keyboard shortcuts</p>
          <p className="flex justify-between">
            <span>Undo</span>
            <span className="font-mono">Ctrl / ⌘ + Z</span>
          </p>
          <p className="flex justify-between">
            <span>Redo</span>
            <span className="font-mono">Ctrl / ⌘ + Shift + Z</span>
          </p>
          <p className="flex justify-between">
            <span>Copy / Paste</span>
            <span className="font-mono">Ctrl / ⌘ + C / V</span>
          </p>
          <p className="flex justify-between">
            <span>Duplicate</span>
            <span className="font-mono">Ctrl / ⌘ + D</span>
          </p>
          <p className="flex justify-between">
            <span>Delete object</span>
            <span className="font-mono">Delete</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 space-y-5">
      <div className="space-y-3 pb-4 border-b border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-[14px] font-semibold text-[#172554]">
            {selectedElement.kind === 'text' ? 'Text properties' : 'Image properties'}
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {selectedElement.kind === 'text' ? (
            <button
              type="button"
              onClick={onStartInlineEdit}
              className="py-1.5 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#93C5FD] text-[12px] font-medium text-[#172554] cursor-pointer"
            >
              Edit Text
            </button>
          ) : null}
          <button
            type="button"
            onClick={onActivateMove}
            className="py-1.5 px-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#93C5FD] text-[12px] font-medium text-[#172554] cursor-pointer"
          >
            Move
          </button>
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[12px] font-medium text-[#172554] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[12px] font-medium text-[#172554] cursor-pointer"
          >
            <CopyPlus className="w-3.5 h-3.5" />
            Duplicate
          </button>
          <button
            type="button"
            onClick={onDelete}
            className={`${
              selectedElement.kind === 'text' ? 'col-span-2' : 'col-span-1'
            } inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[12px] font-semibold text-red-700 cursor-pointer`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Object
          </button>
        </div>
      </div>

      {selectedElement.kind === 'text' ? (
        <TextInspectorFields
          element={selectedElement}
          onUpdate={(patch, record) => onUpdateElement(selectedElement.id, patch, record)}
        />
      ) : (
        <ImageInspectorFields
          element={selectedElement}
          onUpdate={(patch, record) => onUpdateElement(selectedElement.id, patch, record)}
        />
      )}

      {/* Position & Dimensions */}
      <div className="pt-4 border-t border-[#E2E8F0]">
        <p className="text-[12px] font-semibold text-[#172554] mb-2.5">Position & size (pt)</p>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="text-[11px] text-[#64748B]">
            X
            <input
              type="number"
              value={Math.round(selectedElement.x)}
              onChange={(e) =>
                onUpdateElement(selectedElement.id, { x: Number(e.target.value) || 0 }, true)
              }
              className="mt-1 w-full h-8 px-2 rounded-lg border border-[#E2E8F0] bg-white font-mono text-[12px] text-[#172554] tabular-nums"
            />
          </label>
          <label className="text-[11px] text-[#64748B]">
            Y
            <input
              type="number"
              value={Math.round(selectedElement.y)}
              onChange={(e) =>
                onUpdateElement(selectedElement.id, { y: Number(e.target.value) || 0 }, true)
              }
              className="mt-1 w-full h-8 px-2 rounded-lg border border-[#E2E8F0] bg-white font-mono text-[12px] text-[#172554] tabular-nums"
            />
          </label>
          <label className="text-[11px] text-[#64748B]">
            Width
            <input
              type="number"
              min={20}
              value={Math.round(selectedElement.width)}
              onChange={(e) => {
                const nextW = Math.max(20, Number(e.target.value) || 20);
                if (selectedElement.kind === 'image') {
                  onUpdateElement(
                    selectedElement.id,
                    { width: nextW, height: Math.max(20, nextW / selectedElement.aspectRatio) },
                    true
                  );
                } else {
                  onUpdateElement(selectedElement.id, { width: nextW }, true);
                }
              }}
              className="mt-1 w-full h-8 px-2 rounded-lg border border-[#E2E8F0] bg-white font-mono text-[12px] text-[#172554] tabular-nums"
            />
          </label>
          <label className="text-[11px] text-[#64748B]">
            Height
            <input
              type="number"
              min={14}
              value={Math.round(selectedElement.height)}
              onChange={(e) => {
                const nextH = Math.max(14, Number(e.target.value) || 14);
                if (selectedElement.kind === 'image') {
                  onUpdateElement(
                    selectedElement.id,
                    { height: nextH, width: Math.max(20, nextH * selectedElement.aspectRatio) },
                    true
                  );
                } else {
                  onUpdateElement(selectedElement.id, { height: nextH }, true);
                }
              }}
              className="mt-1 w-full h-8 px-2 rounded-lg border border-[#E2E8F0] bg-white font-mono text-[12px] text-[#172554] tabular-nums"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

function TextInspectorFields({
  element,
  onUpdate,
}: {
  element: PdfTextElement;
  onUpdate: (patch: Partial<PdfTextElement>, recordHistory?: boolean) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[12px] font-semibold text-[#172554] mb-1.5">Text</label>
        <textarea
          rows={3}
          value={element.text}
          onChange={(e) => onUpdate({ text: e.target.value }, false)}
          onBlur={(e) => onUpdate({ text: e.target.value }, true)}
          className="w-full p-2.5 rounded-lg border border-[#E2E8F0] bg-white text-[13px] text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#1E40AF] resize-y"
        />
        {element.originalText ? (
          <p className="mt-1 text-[11px] text-[#64748B] truncate">
            Original: "{element.originalText}"
          </p>
        ) : null}
        {element.unsupportedWarning ? (
          <p className="mt-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
            {element.unsupportedWarning}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <label className="col-span-2 text-[12px] font-semibold text-[#172554]">
          Font
          <select
            value={element.fontFamily}
            onChange={(e) =>
              onUpdate({ fontFamily: e.target.value as PdfFontFamily }, true)
            }
            className="mt-1 w-full h-9 px-2 rounded-lg border border-[#E2E8F0] bg-white text-[13px] text-[#172554] font-normal"
          >
            <option value="helvetica">Helvetica</option>
            <option value="times">Times Roman</option>
            <option value="courier">Courier</option>
          </select>
        </label>
        <label className="text-[12px] font-semibold text-[#172554]">
          Size
          <input
            type="number"
            min={6}
            max={96}
            value={element.fontSize}
            onChange={(e) =>
              onUpdate(
                { fontSize: Math.min(96, Math.max(6, Number(e.target.value) || 12)) },
                true
              )
            }
            className="mt-1 w-full h-9 px-2 rounded-lg border border-[#E2E8F0] bg-white font-mono text-[13px] text-[#172554] font-normal tabular-nums"
          />
        </label>
      </div>

      {/* Style & Alignment */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
          <button
            type="button"
            onClick={() => onUpdate({ bold: !element.bold }, true)}
            title="Bold"
            aria-pressed={element.bold}
            className={`p-2 rounded-md cursor-pointer ${
              element.bold ? 'bg-[#172554] text-white' : 'text-[#475569] hover:text-[#172554]'
            }`}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdate({ italic: !element.italic }, true)}
            title="Italic"
            aria-pressed={element.italic}
            className={`p-2 rounded-md cursor-pointer ${
              element.italic ? 'bg-[#172554] text-white' : 'text-[#475569] hover:text-[#172554]'
            }`}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdate({ underline: !element.underline }, true)}
            title="Underline"
            aria-pressed={element.underline}
            className={`p-2 rounded-md cursor-pointer ${
              element.underline ? 'bg-[#172554] text-white' : 'text-[#475569] hover:text-[#172554]'
            }`}
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
          {(
            [
              { value: 'left', icon: AlignLeft, label: 'Align left' },
              { value: 'center', icon: AlignCenter, label: 'Align center' },
              { value: 'right', icon: AlignRight, label: 'Align right' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = element.align === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onUpdate({ align: item.value }, true)}
                title={item.label}
                aria-label={item.label}
                aria-pressed={active}
                className={`p-2 rounded-md cursor-pointer ${
                  active ? 'bg-[#172554] text-white' : 'text-[#475569] hover:text-[#172554]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Text color */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[12px] font-semibold text-[#172554]">Text color</p>
          <span className="font-mono text-[11px] text-[#475569] uppercase">
            {element.color}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {COLOR_SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => onUpdate({ color: swatch }, true)}
              aria-label={`Color ${swatch}`}
              className={`w-6 h-6 rounded-full border cursor-pointer ${
                element.color.toLowerCase() === swatch.toLowerCase()
                  ? 'ring-2 ring-offset-2 ring-[#1E40AF] border-white'
                  : 'border-[#CBD5E1]'
              }`}
              style={{ backgroundColor: swatch }}
            />
          ))}
          <input
            type="color"
            value={element.color}
            onChange={(e) => onUpdate({ color: e.target.value.toUpperCase() }, true)}
            aria-label="Custom text color"
            className="w-7 h-7 rounded border border-[#E2E8F0] cursor-pointer bg-white p-0.5 ml-auto"
          />
        </div>
      </div>

      {/* Mask background toggle for replacing existing PDF text */}
      <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
        <label className="flex items-center justify-between gap-2 text-[12px] font-medium text-[#172554] cursor-pointer">
          <span>Cover original background</span>
          <input
            type="checkbox"
            checked={element.coverOriginal}
            onChange={(e) => onUpdate({ coverOriginal: e.target.checked }, true)}
            className="w-4 h-4 accent-[#1E40AF] cursor-pointer"
          />
        </label>
        {element.coverOriginal ? (
          <label className="flex items-center justify-between gap-2 text-[12px] text-[#64748B]">
            <span>Mask color</span>
            <input
              type="color"
              value={element.coverColor}
              onChange={(e) => onUpdate({ coverColor: e.target.value }, true)}
              className="w-7 h-7 rounded border border-[#E2E8F0] cursor-pointer bg-white p-0.5"
            />
          </label>
        ) : null}
      </div>
    </div>
  );
}

function ImageInspectorFields({
  element,
  onUpdate,
}: {
  element: PdfImageElement;
  onUpdate: (patch: Partial<PdfImageElement>, recordHistory?: boolean) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-center">
        <img
          src={element.dataUrl}
          alt={element.name}
          className="max-h-28 max-w-full object-contain rounded"
        />
      </div>
      <p className="text-[12px] font-medium text-[#172554] truncate">{element.name}</p>
      <button
        type="button"
        onClick={() => onUpdate({ width: 160, height: 160 / element.aspectRatio }, true)}
        className="w-full py-2 px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[12px] font-medium text-[#172554] cursor-pointer"
      >
        Reset to default width (160 pt)
      </button>
    </div>
  );
}
