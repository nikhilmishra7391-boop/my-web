export interface LocalDocumentItem {
  id: string;
  file: File;
  name: string;
  sizeBytes: number;
  sizeFormatted: string;
  mimeType: string;
  extension: string;
  lastModifiedFormatted: string;
  isPdf: boolean;
  isImage: boolean;
  pdfVersion: string | null;
  estimatedPageCount: number | null;
  previewUrl: string;
  validationWarning: string | null;
}

export interface ContactSubmissionPayload {
  name: string;
  email: string;
  topic: string;
  message: string;
}

export interface ContactSubmissionResponse {
  ok: boolean;
  referenceId?: string;
  message: string;
  error?: string;
}

/**
 * Auth readiness contract (for future Firebase Authentication milestone).
 */
export interface AuthUserProfile {
  uid: string;
  email: string;
  displayName: string | null;
  planId: 'free' | 'pro' | 'business';
}

export interface AuthServiceContract {
  isConfigured: boolean;
  getCurrentUser: () => AuthUserProfile | null;
  signInWithEmail: (email: string, password: string) => Promise<AuthUserProfile>;
  signOut: () => Promise<void>;
}

/**
 * Storage readiness contract (for future Firestore milestone).
 */
export interface DocumentHistoryRecord {
  id: string;
  ownerUid: string;
  fileName: string;
  toolId: string;
  sizeBytes: number;
  createdAtIso: string;
}

export interface StorageServiceContract {
  isConfigured: boolean;
  listRecentDocuments: (ownerUid: string) => Promise<DocumentHistoryRecord[]>;
}
