import type { CaseDocument } from '@hif/contracts';
import { DOCUMENT_STATUS } from '../../constants/document-uploads';
import { MILLISECONDS_PER_SECOND } from '../../constants/reports';

export const hasUploadExpired = (
  document: CaseDocument,
  now: Date,
  pendingUploadExpirySeconds: number,
): boolean =>
  document.status === DOCUMENT_STATUS.pendingUpload &&
  now.getTime() - new Date(document.created_at).getTime() >
    pendingUploadExpirySeconds * MILLISECONDS_PER_SECOND;
