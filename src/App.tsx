import { useEffect, useRef, useState } from 'react';
import type { PdfToolDefinition } from '../shared/toolsCatalog';
import type { SubscriptionPlan } from './data/content';
import type { EditorToolMode } from './types/editor';
import type { LocalDocumentItem } from './types/documents';
import { inspectSelectedFiles, releaseDocumentPreview } from './services/documentService';
import { createSampleEditablePdf } from './services/pdf/pdfOperations';
import { useAuth } from './context/AuthContext';
import { Header } from './components/Header';
import { HeroUpload } from './components/HeroUpload';
import { ToolsSection } from './components/ToolsSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { WhyChooseUsSection } from './components/WhyChooseUsSection';
import { PricingSection } from './components/PricingSection';
import { FaqSection } from './components/FaqSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { PdfEditorWorkspace } from './components/editor/PdfEditorWorkspace';
import { RealToolSuiteModal } from './components/tools/RealToolSuiteModal';
import { FilePreviewModal } from './components/FilePreviewModal';
import { ToolPickerModal } from './components/ToolPickerModal';
import {
  AccountAuthModal,
  type AccountModalPayload,
} from './components/AccountAuthModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';

export default function App() {
  const { recordAdminActivity } = useAuth();
  const [documents, setDocuments] = useState<LocalDocumentItem[]>([]);
  const [previewDoc, setPreviewDoc] = useState<LocalDocumentItem | null>(null);
  const [pickerDoc, setPickerDoc] = useState<LocalDocumentItem | null>(null);

  // Full-screen real PDF Editor state
  const [editorSession, setEditorSession] = useState<{
    file: File;
    initialMode: EditorToolMode;
  } | null>(null);

  // Real PDF Tool Suite modal
  const [activeTool, setActiveTool] = useState<PdfToolDefinition | null>(null);
  const [activeToolInitialFile, setActiveToolInitialFile] = useState<LocalDocumentItem | null>(
    null
  );

  // Hidden quick file picker when launching PDF Editor / Edit Any Text from a tool card with no PDF uploaded yet
  const editorPickerRef = useRef<HTMLInputElement | null>(null);
  const pendingEditorModeRef = useRef<EditorToolMode>('select');

  const [accountModal, setAccountModal] = useState<AccountModalPayload | null>(null);
  const [adminDashboardOpen, setAdminDashboardOpen] = useState(false);

  const documentsRef = useRef<LocalDocumentItem[]>([]);
  documentsRef.current = documents;

  useEffect(() => {
    return () => {
      documentsRef.current.forEach(releaseDocumentPreview);
    };
  }, []);

  const handleAddDocuments = (items: LocalDocumentItem[]) => {
    setDocuments((prev) => [...items, ...prev]);
  };

  const handleRemoveDocument = (id: string) => {
    setDocuments((prev) => {
      const target = prev.find((doc) => doc.id === id);
      if (target) releaseDocumentPreview(target);
      return prev.filter((doc) => doc.id !== id);
    });
    if (previewDoc?.id === id) setPreviewDoc(null);
    if (pickerDoc?.id === id) setPickerDoc(null);
    if (activeToolInitialFile?.id === id) setActiveToolInitialFile(null);
  };

  const handleClearDocuments = () => {
    documents.forEach(releaseDocumentPreview);
    setDocuments([]);
    setPreviewDoc(null);
    setPickerDoc(null);
    setActiveToolInitialFile(null);
  };

  const openFileInEditor = (file: File, initialMode: EditorToolMode = 'select') => {
    setEditorSession({ file, initialMode });
    void recordAdminActivity({
      operationType: 'pdf_open',
      documentRef: file.name,
      status: 'completed',
      note: `Opened in PDF Editor (${initialMode} mode)`,
    });
  };

  const handleTrySamplePdf = async () => {
    const sampleFile = await createSampleEditablePdf();
    const inspected = await inspectSelectedFiles([sampleFile], {
      acceptedMimeTypes: ['application/pdf'],
      acceptedExtensions: ['.pdf'],
    });
    if (inspected.items.length > 0) {
      setDocuments((prev) => [...inspected.items, ...prev]);
      openFileInEditor(sampleFile, 'select');
    }
  };

  const handleSelectTool = (tool: PdfToolDefinition) => {
    if (tool.id === 'pdf-editor' || tool.id === 'edit-any-text') {
      const mode: EditorToolMode = tool.id === 'edit-any-text' ? 'edit-text' : 'select';
      const firstPdf = documents.find((doc) => doc.isPdf);
      if (firstPdf) {
        openFileInEditor(firstPdf.file, mode);
      } else {
        pendingEditorModeRef.current = mode;
        editorPickerRef.current?.click();
      }
      return;
    }

    const firstCompatible =
      documents.find(
        (doc) =>
          tool.acceptedMimeTypes.includes(doc.mimeType) ||
          tool.acceptedExtensions.includes(doc.extension)
      ) ?? null;
    setActiveToolInitialFile(firstCompatible);
    setActiveTool(tool);
  };

  const handlePickToolForDoc = (tool: PdfToolDefinition, doc: LocalDocumentItem) => {
    setPickerDoc(null);
    if (tool.id === 'pdf-editor' || tool.id === 'edit-any-text') {
      openFileInEditor(doc.file, tool.id === 'edit-any-text' ? 'edit-text' : 'select');
      return;
    }
    setActiveToolInitialFile(doc);
    setActiveTool(tool);
  };

  const handleInspectExported = async (bytes: Uint8Array, fileName: string) => {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const exportedFile = new File([copy], fileName, { type: 'application/pdf' });
    const inspected = await inspectSelectedFiles([exportedFile], {
      acceptedMimeTypes: ['application/pdf'],
      acceptedExtensions: ['.pdf'],
    });
    if (inspected.items[0]) {
      setPreviewDoc(inspected.items[0]);
    }
  };

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    setAccountModal({
      kind: 'plan',
      planName: `${plan.name} (${plan.priceLabel} / ${plan.validityDays} days / ${plan.downloadLimit} downloads)`,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#475569]">
      <input
        ref={editorPickerRef}
        type="file"
        accept=".pdf,application/pdf"
        className="sr-only"
        onChange={async (e) => {
          const picked = e.target.files?.[0];
          if (e.target) e.target.value = '';
          if (!picked) return;
          const inspected = await inspectSelectedFiles([picked], {
            acceptedMimeTypes: ['application/pdf'],
            acceptedExtensions: ['.pdf'],
          });
          if (inspected.items.length > 0) {
            setDocuments((prev) => [...inspected.items, ...prev]);
          }
          openFileInEditor(picked, pendingEditorModeRef.current);
        }}
      />

      <Header
        onOpenAuth={(mode) => setAccountModal({ kind: mode })}
        onOpenAdminDashboard={() => setAdminDashboardOpen(true)}
      />

      <main className="flex-1">
        <HeroUpload
          documents={documents}
          onAddDocuments={handleAddDocuments}
          onRemoveDocument={handleRemoveDocument}
          onClearDocuments={handleClearDocuments}
          onPreviewDocument={setPreviewDoc}
          onOpenEditorWithFile={(doc) => openFileInEditor(doc.file, 'select')}
          onOpenToolPicker={setPickerDoc}
          onTrySamplePdf={handleTrySamplePdf}
        />

        <ToolsSection onSelectTool={handleSelectTool} />

        <HowItWorksSection />

        <WhyChooseUsSection />

        <PricingSection onSelectPlan={handleSelectPlan} />

        <FaqSection />

        <ContactSection />
      </main>

      <Footer onSelectTool={handleSelectTool} />

      {editorSession ? (
        <PdfEditorWorkspace
          file={editorSession.file}
          initialMode={editorSession.initialMode}
          onClose={() => setEditorSession(null)}
          onInspectExported={(bytes, name) => void handleInspectExported(bytes, name)}
          onOpenAuth={() => setAccountModal({ kind: 'login' })}
        />
      ) : null}

      <RealToolSuiteModal
        tool={activeTool}
        initialFile={activeToolInitialFile}
        onClose={() => {
          setActiveTool(null);
          setActiveToolInitialFile(null);
        }}
        onOpenInEditor={(f) => openFileInEditor(f, 'select')}
      />

      <FilePreviewModal
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onOpenInEditor={(f) => openFileInEditor(f, 'select')}
      />

      <ToolPickerModal
        document={pickerDoc}
        onSelectTool={handlePickToolForDoc}
        onClose={() => setPickerDoc(null)}
      />

      <AccountAuthModal
        payload={accountModal}
        onClose={() => setAccountModal(null)}
        onOpenAdminDashboard={() => setAdminDashboardOpen(true)}
      />

      <AdminDashboardModal
        open={adminDashboardOpen}
        onClose={() => setAdminDashboardOpen(false)}
      />
    </div>
  );
}
