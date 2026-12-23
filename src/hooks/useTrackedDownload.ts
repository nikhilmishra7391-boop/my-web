import type { AdminOperationType } from '../../shared/plansAndRoles';
import { useAuth } from '../context/AuthContext';
import { sha256ShortHex } from '../utils/versionHash';

export interface TrackedDownloadResult {
  allowed: boolean;
  deducted?: boolean;
  error?: string;
}

export function useTrackedDownload() {
  const { user, authorizeDownload, confirmDownload, failDownload, recordAdminActivity } = useAuth();

  async function runTrackedDownload(params: {
    toolId: string;
    adminOperation: AdminOperationType;
    fileName: string;
    fingerprintInput: string;
    performDownload: () => void | Promise<void>;
    note?: string;
  }): Promise<TrackedDownloadResult> {
    if (!user) {
      return {
        allowed: false,
        error: 'Please sign in before downloading. Normal accounts require an active subscription; the verified Owner/Admin has lifetime unlimited access.',
      };
    }

    const docHex = await sha256ShortHex(`${params.toolId}|${params.fileName}`, 20);
    const verHex = await sha256ShortHex(`${params.toolId}|${params.fingerprintInput}`, 24);
    const documentId = `doc_${docHex}`;
    const versionId = `ver_${verHex}`;

    const authRes = await authorizeDownload({
      documentId,
      versionId,
      fileName: params.fileName,
      toolId: params.toolId,
    });
    if (!authRes.allowed) {
      return {
        allowed: false,
        error: authRes.error || 'Download blocked by your account subscription quota.',
      };
    }

    try {
      await params.performDownload();
      const confirmed = await confirmDownload({
        reservationId: authRes.reservationId,
        documentId,
        versionId,
        fileName: params.fileName,
        toolId: params.toolId,
      });
      void recordAdminActivity({
        operationType: params.adminOperation,
        documentRef: params.fileName,
        status: 'completed',
        note: params.note || `Exported via ${params.toolId}`,
      });
      return { allowed: true, deducted: confirmed.deducted };
    } catch (err) {
      await failDownload({
        reservationId: authRes.reservationId,
        documentId,
        versionId,
      });
      return {
        allowed: false,
        error:
          (err instanceof Error ? err.message : 'Download failed.') +
          ' No download was deducted.',
      };
    }
  }

  return { runTrackedDownload };
}
