import { FileText, RotateCw, X } from 'lucide-react';
import { isFocusLayout } from '../../config';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import { fillTemplate, formatNumber } from '../map/format';
import { Button, FileUpload, IconButton, Spinner, StatusPill, type StatusTone } from '../ui';
import { isInProgress, type DocumentEntry, type DocumentStatus } from './documentModel';
import { DocumentVerdict, type StepLabel } from './DocumentVerdict';
import section from './section.module.css';
import styles from './DocumentsPane.module.css';

const T = TEXTS.caseFile;
const BYTES_PER_KB = 1024;
const BYTES_PER_MB = BYTES_PER_KB * BYTES_PER_KB;
const SIZE_DECIMALS_FACTOR = 10;

const STATUS_TONES: Record<DocumentStatus, StatusTone> = {
  uploading: 'neutral',
  pending_upload: 'neutral',
  processing: 'info',
  ready: 'success',
  failed: 'danger',
};

const formatSize = (bytes: number) =>
  bytes >= BYTES_PER_MB
    ? `${formatNumber(Math.round((bytes / BYTES_PER_MB) * SIZE_DECIMALS_FACTOR) / SIZE_DECIMALS_FACTOR)} MB`
    : `${formatNumber(Math.max(1, Math.round(bytes / BYTES_PER_KB)))} KB`;

const detailsOf = (doc: DocumentEntry) =>
  [
    formatSize(doc.sizeBytes),
    doc.pages !== null && fillTemplate(T.documentPages, { n: doc.pages }),
    doc.extraction === 'ocr' && T.documentOcr,
    doc.problem && T.documentProblems[doc.problem],
    !doc.problem && doc.status === 'failed' && (doc.serverMessage ?? T.documentFailed),
  ]
    .filter(Boolean)
    .join(' · ');

export type RerunOffer = {
  count: number;
  loading: boolean;
  disabled: boolean;
  onRerun: () => void;
};

type DocumentsPaneProps = {
  documents: DocumentEntry[];
  loadFailed: boolean;
  rerun: RerunOffer | null;
  stepLabel: StepLabel;
  onFiles: (files: FileList) => void;
  onRemove: (key: string) => void;
  onReload: () => void;
};

const DocumentRow = ({
  doc,
  stepLabel,
  onRemove,
}: {
  doc: DocumentEntry;
  stepLabel: StepLabel;
  onRemove: (key: string) => void;
}) => {
  const name = doc.fileName ?? T.documentUnnamed;
  return (
    <li className={styles.row}>
      <div className={styles.rowHead}>
        {isInProgress(doc) ? (
          <Spinner size="sm" />
        ) : (
          <FileText aria-hidden className={styles.icon} />
        )}
        <div className={styles.info}>
          <span className={styles.name}>{name}</span>
          <span className={section.meta}>{detailsOf(doc)}</span>
        </div>
        <StatusPill tone={STATUS_TONES[doc.status]} label={T.documentStatus[doc.status]} />
        {doc.problem && (
          <IconButton
            label={fillTemplate(T.removeDocument, { name })}
            icon={<X aria-hidden />}
            onClick={() => onRemove(doc.key)}
          />
        )}
      </div>
      {doc.review && <DocumentVerdict review={doc.review} stepLabel={stepLabel} />}
    </li>
  );
};

const RerunNotice = ({ offer }: { offer: RerunOffer }) => (
  <div className={styles.notice} role="status">
    <p className={styles.noticeText}>{fillTemplate(T.rerunHint, { n: offer.count })}</p>
    <div>
      <Button
        size="sm"
        variant="primary"
        icon={<RotateCw aria-hidden />}
        loading={offer.loading}
        disabled={offer.disabled}
        onClick={offer.onRerun}
      >
        {T.regenerate}
      </Button>
    </div>
  </div>
);

export const DocumentsPane = ({
  documents,
  loadFailed,
  rerun,
  stepLabel,
  onFiles,
  onRemove,
  onReload,
}: DocumentsPaneProps) => (
  <div className={section.section}>
    <h3 className={section.heading}>{T.documentsTitle}</h3>
    <p className={section.hint}>{T.documentsHint}</p>
    {rerun && <RerunNotice offer={rerun} />}
    {isFocusLayout ? (
      <p className={section.hint}>{TEXTS.caseFile.focus.uploadFromAssistant}</p>
    ) : (
      <FileUpload
        title={T.dropTitle}
        description={fillTemplate(T.dropBody, {
          size: DOCUMENT_UPLOAD.maxSizeBytes / BYTES_PER_MB,
        })}
        buttonLabel={T.chooseFiles}
        accept={DOCUMENT_UPLOAD.accept}
        onFiles={onFiles}
      />
    )}
    <p className={section.hint}>{T.personalDataNotice}</p>
    {loadFailed && (
      <div className={styles.notice} role="alert">
        <p className={styles.noticeText}>{T.documentsLoadFailed}</p>
        <div>
          <Button size="sm" onClick={onReload}>
            {T.retry}
          </Button>
        </div>
      </div>
    )}
    {documents.length === 0 ? (
      !loadFailed && <p className={section.hint}>{T.documentsEmpty}</p>
    ) : (
      <ul className={section.list}>
        {documents.map((doc) => (
          <DocumentRow key={doc.key} doc={doc} stepLabel={stepLabel} onRemove={onRemove} />
        ))}
      </ul>
    )}
  </div>
);
