import { FileText, X } from 'lucide-react';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import type { DocumentEntry } from '../../hooks/useCaseDocuments';
import { fillTemplate, formatNumber } from '../map/format';
import { FileUpload, IconButton, Spinner, StatusPill, type StatusTone } from '../ui';
import section from './section.module.css';
import styles from './DocumentsPane.module.css';

const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * BYTES_PER_KB;
const SIZE_DECIMALS_FACTOR = 10;

const STATUS_TONES: Record<DocumentEntry['status'], StatusTone> = {
  uploading: 'neutral',
  uploaded: 'success',
  failed: 'danger',
};

const formatSize = (bytes: number) =>
  bytes >= BYTES_PER_MB
    ? `${formatNumber(Math.round((bytes / BYTES_PER_MB) * SIZE_DECIMALS_FACTOR) / SIZE_DECIMALS_FACTOR)} MB`
    : `${formatNumber(Math.max(1, Math.round(bytes / BYTES_PER_KB)))} KB`;

type DocumentsPaneProps = {
  documents: DocumentEntry[];
  onFiles: (files: FileList) => void;
  onRemove: (id: string) => void;
};

const DocumentRow = ({ doc, onRemove }: { doc: DocumentEntry; onRemove: (id: string) => void }) => (
  <li className={styles.row}>
    {doc.status === 'uploading' ? (
      <Spinner size="sm" />
    ) : (
      <FileText aria-hidden className={styles.icon} />
    )}
    <div className={styles.info}>
      <span className={styles.name}>{doc.name}</span>
      <span className={section.meta}>
        {formatSize(doc.sizeBytes)}
        {doc.error === 'tooLarge' && ` · ${TEXTS.caseFile.documentTooLarge}`}
        {doc.error === 'failed' && ` · ${TEXTS.caseFile.documentFailed}`}
      </span>
    </div>
    <StatusPill tone={STATUS_TONES[doc.status]} label={TEXTS.caseFile.documentStatus[doc.status]} />
    <IconButton
      label={fillTemplate(TEXTS.caseFile.removeDocument, { name: doc.name })}
      icon={<X aria-hidden />}
      onClick={() => onRemove(doc.id)}
    />
  </li>
);

export const DocumentsPane = ({ documents, onFiles, onRemove }: DocumentsPaneProps) => (
  <div className={section.section}>
    <h3 className={section.heading}>{TEXTS.caseFile.documentsTitle}</h3>
    <p className={section.hint}>{TEXTS.caseFile.documentsHint}</p>
    <FileUpload
      title={TEXTS.caseFile.dropTitle}
      description={fillTemplate(TEXTS.caseFile.dropBody, {
        size: DOCUMENT_UPLOAD.maxSizeBytes / BYTES_PER_MB,
      })}
      buttonLabel={TEXTS.caseFile.chooseFiles}
      accept={DOCUMENT_UPLOAD.accept}
      onFiles={onFiles}
    />
    <p className={section.hint}>{TEXTS.caseFile.personalDataNotice}</p>
    {documents.length === 0 ? (
      <p className={section.hint}>{TEXTS.caseFile.documentsEmpty}</p>
    ) : (
      <ul className={section.list}>
        {documents.map((doc) => (
          <DocumentRow key={doc.id} doc={doc} onRemove={onRemove} />
        ))}
      </ul>
    )}
  </div>
);
