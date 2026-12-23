export type ToolCategory = 'Edit & AI' | 'Convert & Create' | 'Organize & Security';

export type ToolStatus = 'preview_ready' | 'planned';

export type ToolIconKey =
  | 'file-pen'
  | 'sparkles'
  | 'minimize-2'
  | 'scan-line'
  | 'type'
  | 'image-plus'
  | 'file-image'
  | 'merge'
  | 'scissors'
  | 'archive'
  | 'rotate-cw'
  | 'shield-lock';

export interface PdfToolDefinition {
  id: string;
  index: string;
  name: string;
  shortDescription: string;
  description: string;
  category: ToolCategory;
  icon: ToolIconKey;
  acceptedMimeTypes: string[];
  acceptedExtensions: string[];
  acceptLabel: string;
  multipleFiles: boolean;
  status: ToolStatus;
  plannedCapabilities: string[];
  engineNote: string;
}

export const TOOL_CATEGORIES: ReadonlyArray<'All Tools' | ToolCategory> = [
  'All Tools',
  'Edit & AI',
  'Convert & Create',
  'Organize & Security',
];

export const PDF_TOOLS_CATALOG: PdfToolDefinition[] = [
  {
    id: 'pdf-editor',
    index: '01',
    name: 'PDF Editor',
    shortDescription: 'Annotate, sign, highlight, and modify PDF pages in one workspace.',
    description:
      'Open documents on a clean page canvas to add text notes, signatures, shapes, and layout adjustments without desktop software.',
    category: 'Edit & AI',
    icon: 'file-pen',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF documents',
    multipleFiles: false,
    status: 'preview_ready',
    plannedCapabilities: [
      'Add text boxes, highlights, and freehand annotations',
      'Place typed or drawn signatures onto any page',
      'Undo and redo edits before exporting a clean PDF',
    ],
    engineNote:
      'Active locally using PDF.js and pdf-lib with zero watermarks and original filename export.',
  },
  {
    id: 'ai-pdf-filler',
    index: '02',
    name: 'AI PDF Filler',
    shortDescription: 'Detect fillable form fields and draft accurate entries quickly.',
    description:
      'Analyze structured forms, applications, and agreements to map field labels clearly and populate recurring details with human review before saving.',
    category: 'Edit & AI',
    icon: 'sparkles',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF forms',
    multipleFiles: false,
    status: 'planned',
    plannedCapabilities: [
      'Automatic detection of form fields and checkboxes',
      'Reusable profile snippets for names, addresses, and dates',
      'Full field-by-field review before generating the final file',
    ],
    engineNote:
      'AI-assisted field extraction and server-side processing will be connected after the base PDF Engine milestone.',
  },
  {
    id: 'small-pdf',
    index: '03',
    name: 'Small PDF',
    shortDescription: 'Quickly prepare lightweight documents ready for email and web portals.',
    description:
      'Balance readability and smaller output weight for everyday document sharing, visa portals, and attachment size limits.',
    category: 'Organize & Security',
    icon: 'minimize-2',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF documents',
    multipleFiles: false,
    status: 'planned',
    plannedCapabilities: [
      'Preset targets for email attachments and upload portals',
      'Clear before-and-after byte comparison before download',
      'Preserve crisp text legibility on standard office documents',
    ],
    engineNote:
      'Target-size reduction will run securely on the server when the PDF optimization engine is added.',
  },
  {
    id: 'scan-document',
    index: '04',
    name: 'Scan Document',
    shortDescription: 'Turn camera captures and paper photos into crisp, aligned PDF pages.',
    description:
      'Upload photographs of receipts, IDs, or printed pages to straighten borders, normalize lighting, and compile clean multi-page PDFs.',
    category: 'Convert & Create',
    icon: 'scan-line',
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
    acceptLabel: 'JPG, PNG, or WebP images',
    multipleFiles: true,
    status: 'planned',
    plannedCapabilities: [
      'Automatic edge alignment and perspective straightening',
      'Clean grayscale or high-contrast document enhancement',
      'Combine multiple captured pages into one PDF file',
    ],
    engineNote:
      'Image upload and preview are active. Perspective correction and PDF compilation are scheduled for the next milestone.',
  },
  {
    id: 'edit-any-text',
    index: '05',
    name: 'Edit Any Text',
    shortDescription: 'Update existing sentences, dates, and figures directly inside a PDF.',
    description:
      'Select text blocks on supported PDFs to fix typos, replace dates, or revise copy while respecting original alignment and typography.',
    category: 'Edit & AI',
    icon: 'type',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF documents',
    multipleFiles: false,
    status: 'planned',
    plannedCapabilities: [
      'Inline text replacement on selectable PDF content',
      'Font weight and color matching controls',
      'Clean content stream rewriting without flattening other pages',
    ],
    engineNote:
      'Direct content-stream text editing will be implemented with the core PDF Engine in the upcoming phase.',
  },
  {
    id: 'image-to-pdf',
    index: '06',
    name: 'Image to PDF',
    shortDescription: 'Convert JPG, PNG, and WebP images into structured PDF documents.',
    description:
      'Arrange one or more image files with consistent page size, orientation, and margins to produce a print-ready PDF package.',
    category: 'Convert & Create',
    icon: 'image-plus',
    acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
    acceptLabel: 'JPG, PNG, or WebP images',
    multipleFiles: true,
    status: 'planned',
    plannedCapabilities: [
      'Drag-and-drop page ordering across multiple images',
      'Choose A4, Letter, or original image page dimensions',
      'Margin and portrait/landscape orientation controls',
    ],
    engineNote:
      'Multiple image previews are ready now. Exporting combined images into a PDF will be enabled with the PDF Engine.',
  },
  {
    id: 'pdf-to-image',
    index: '07',
    name: 'PDF to Image',
    shortDescription: 'Export individual PDF pages as sharp PNG or JPG image files.',
    description:
      'Render selected pages or an entire document into clean high-resolution images suitable for slides, previews, and web publishing.',
    category: 'Convert & Create',
    icon: 'file-image',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF documents',
    multipleFiles: false,
    status: 'planned',
    plannedCapabilities: [
      'Select all pages or custom page ranges to render',
      'Choose PNG (crisp text) or JPG (smaller file size)',
      'Download individual images or a bundled ZIP archive',
    ],
    engineNote:
      'Page rasterization and image bundle downloads will be added in the PDF Engine milestone.',
  },
  {
    id: 'merge-pdf',
    index: '08',
    name: 'Merge PDF',
    shortDescription: 'Combine multiple PDF files into a single neatly ordered document.',
    description:
      'Bring together contracts, invoices, appendices, and reports in the exact sequence you need with clear file ordering before merge.',
    category: 'Organize & Security',
    icon: 'merge',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'Multiple PDF documents',
    multipleFiles: true,
    status: 'planned',
    plannedCapabilities: [
      'Add multiple PDF files and reorder them visually',
      'Inspect total page counts and combined file weight',
      'Generate one unified PDF with intact vector quality',
    ],
    engineNote:
      'Multi-file queueing and metadata inspection work now. Server-side merging is scheduled for the PDF Engine milestone.',
  },
  {
    id: 'split-pdf',
    index: '09',
    name: 'Split PDF',
    shortDescription: 'Extract specific pages or divide large documents into smaller parts.',
    description:
      'Pull out chapters, invoice pages, or signed signature sheets by specifying exact page ranges or fixed page intervals.',
    category: 'Organize & Security',
    icon: 'scissors',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF documents',
    multipleFiles: false,
    status: 'planned',
    plannedCapabilities: [
      'Extract custom ranges such as 1–3, 5, and 8–10',
      'Split every single page into its own standalone PDF',
      'Verify exact output file counts before downloading',
    ],
    engineNote:
      'Page splitting and extraction will be activated once the backend PDF Engine is connected.',
  },
  {
    id: 'compress-pdf',
    index: '10',
    name: 'Compress PDF',
    shortDescription: 'Reduce heavy PDF file size while keeping text and graphics sharp.',
    description:
      'Optimize embedded images and remove redundant object streams so large presentations and scans upload smoothly.',
    category: 'Organize & Security',
    icon: 'archive',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF documents',
    multipleFiles: false,
    status: 'planned',
    plannedCapabilities: [
      'Standard, balanced, and high-compression profiles',
      'Transparent byte savings readout after processing',
      'Keep searchable text layers intact throughout compression',
    ],
    engineNote:
      'Actual byte-level PDF compression will be performed on the Node.js server in the upcoming engine phase.',
  },
  {
    id: 'rotate-pdf',
    index: '11',
    name: 'Rotate PDF',
    shortDescription: 'Fix sideways or upside-down pages permanently in seconds.',
    description:
      'Rotate individual pages or entire multi-page scans by 90°, 180°, or 270° and save the corrected orientation permanently.',
    category: 'Organize & Security',
    icon: 'rotate-cw',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF documents',
    multipleFiles: false,
    status: 'planned',
    plannedCapabilities: [
      'Rotate all pages together or adjust single pages',
      'Instant visual orientation confirmation before saving',
      'Save permanent rotation metadata for all PDF viewers',
    ],
    engineNote:
      'Permanent page rotation writing will be enabled with the PDF Engine milestone.',
  },
  {
    id: 'protect-pdf',
    index: '12',
    name: 'Protect PDF',
    shortDescription: 'Add password encryption and document permissions to sensitive files.',
    description:
      'Secure confidential contracts, statements, and personal records with strong password protection and configurable printing controls.',
    category: 'Organize & Security',
    icon: 'shield-lock',
    acceptedMimeTypes: ['application/pdf'],
    acceptedExtensions: ['.pdf'],
    acceptLabel: 'PDF documents',
    multipleFiles: false,
    status: 'planned',
    plannedCapabilities: [
      'AES password encryption for opening sensitive documents',
      'Optional restrictions on printing and text copying',
      'Zero persistent plaintext retention after processing',
    ],
    engineNote:
      'Password encryption will run strictly inside secure server-side processing when enabled.',
  },
];
