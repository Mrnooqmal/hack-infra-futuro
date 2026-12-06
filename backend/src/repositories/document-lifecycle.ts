import type { CaseDocument } from '@hif/contracts';

export const isActiveDocument = (document: CaseDocument): boolean => !document.retired_at;
