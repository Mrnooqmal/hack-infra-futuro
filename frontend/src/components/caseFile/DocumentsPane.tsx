import { FileText, Replace, RotateCw, Trash2, X } from 'lucide-react';
import type { CaseDocument, Report } from '@hif/contracts';
import { useRef, useState } from 'react';
import { isFocusLayout } from '../../config';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import { fillTemplate, formatNumber } from '../map/format';
import { Button, FileUpload, IconButton, Spinner, StatusPill, type StatusTone } from '../ui';
import { isInProgress, type DocumentEntry, type DocumentStatus } from './documentModel';
import { DocumentObservations } from './DocumentObservations';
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
  report?: Report | null;
  onFiles: (files: FileList) => void;
  onRemove: (key: string) => void;
  onReload: () => void;
  handlers: DocumentHandlers;
};

const A = TEXTS.caseFile.documentActions;

export type DocumentHandlers = {
  onRetire: (key: string) => Promise<boolean>;
  onReplace: (key: string, files: FileList) => void;
  loadVersions: (documentId: string) => Promise<CaseDocument[]>;
};

const VersionList = ({
  documentId,
  load,
}: {
  documentId: string;
  load: DocumentHandlers['loadVersions'];
}) => {
  const [versions, setVersions] = useState<CaseDocument[] | null>(null);
  const [failed, setFailed] = useState(false);
  const open = () => {
    if (versions !== null) return;
    load(documentId)
      .then(setVersions)
      .catch(() => setFailed(true));
  };
  return (
    <details className={styles.versions} onToggle={(event) => event.currentTarget.open && open()}>
      <summary className={styles.versionsSummary}>{A.versions}</summary>
      {failed && <p className={section.meta}>{A.versionsFailed}</p>}
      {versions !== null && versions.length <= 1 && (
        <p className={section.meta}>{A.versionsEmpty}</p>
      )}
      {versions !== null && versions.length > 1 && (
        <ul className={styles.versionList}>
          {versions.map((version) => (
            <li key={version.document_id} className={section.meta}>
              {fillTemplate(A.version, { n: version.version })} ·{' '}
              {version.file_name ?? T.documentUnnamed} ·{' '}
              {version.retired_reason ? A.versionRetired[version.retired_reason] : A.versionCurrent}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
};

const DocumentActions = ({
  doc,
  name,
  handlers,
}: {
  doc: DocumentEntry;
  name: string;
  handlers: DocumentHandlers;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const retire = async () => {
    setBusy(true);
    setFailed(false);
    const ok = await handlers.onRetire(doc.key);
    setBusy(false);
    if (!ok) setFailed(true);
    setAsking(false);
  };
  return (
    <div className={styles.actions}>
      {asking ? (
        <div
          className={styles.confirm}
          role="group"
          aria-label={fillTemplate(A.retireLabel, { name })}
        >
          <p className={styles.confirmText}>{A.retireConfirm}</p>
          <div className={styles.actionRow}>
            <Button size="sm" variant="danger" loading={busy} onClick={() => void retire()}>
              {A.retireYes}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
              {A.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.actionRow}>
          <Button
            size="sm"
            variant="ghost"
            icon={<Replace aria-hidden />}
            aria-label={fillTemplate(A.replaceLabel, { name })}
            onClick={() => inputRef.current?.click()}
          >
            {A.replace}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Trash2 aria-hidden />}
            aria-label={fillTemplate(A.retireLabel, { name })}
            onClick={() => setAsking(true)}
          >
            {A.retire}
          </Button>
          <input
            ref={inputRef}
            type="file"
            className="visually-hidden"
            tabIndex={-1}
            accept={DOCUMENT_UPLOAD.accept}
            onChange={(event) => {
              if (event.target.files?.length) handlers.onReplace(doc.key, event.target.files);
              event.target.value = '';
            }}
          />
        </div>
      )}
      {failed && (
        <p className={section.meta} role="alert">
          {A.retireFailed}
        </p>
      )}
      {doc.documentId && <VersionList documentId={doc.documentId} load={handlers.loadVersions} />}
    </div>
  );
};

const DocumentRow = ({
  doc,
  stepLabel,
  report,
  onRemove,
  handlers,
}: {
  doc: DocumentEntry;
  stepLabel: StepLabel;
  report: Report | null;
  onRemove: (key: string) => void;
  handlers: DocumentHandlers;
}) => {
  const name = doc.fileName ?? T.documentUnnamed;
  const manageable = doc.documentId !== null && !doc.problem && !isInProgress(doc);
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
          <span className={section.meta}>
            {doc.version > 1 && `${fillTemplate(A.version, { n: doc.version })} · `}
            {detailsOf(doc)}
          </span>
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
      <DocumentObservations doc={doc} report={report} />
      {manageable && <DocumentActions doc={doc} name={name} handlers={handlers} />}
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
  report = null,
  onFiles,
  onRemove,
  onReload,
  handlers,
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
          <DocumentRow
            key={doc.key}
            doc={doc}
            stepLabel={stepLabel}
            report={report}
            onRemove={onRemove}
            handlers={handlers}
          />
        ))}
      </ul>
    )}
  </div>
);
