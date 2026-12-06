import { Upload } from 'lucide-react';
import { useRef } from 'react';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../map/format';
import { Button, Spinner } from '../ui';
import { evidenceMessageKey, type StepEvidence } from './stepEvidence';
import styles from './StepEvidenceLine.module.css';

const T = TEXTS.caseFile.evidence;

const messageOf = ({ kind, doc }: StepEvidence, riskLocked: boolean) => {
  const name = doc.fileName ?? TEXTS.caseFile.documentUnnamed;
  const type = doc.review?.title ?? T.unknownType;
  const verdict = doc.review ? TEXTS.caseFile.verdict.verdicts[doc.review.verdict] : '';
  return fillTemplate(T[evidenceMessageKey(kind, riskLocked)], {
    name,
    type,
    verdict: verdict.toLowerCase(),
  });
};

type StepEvidenceLineProps = { evidence: StepEvidence; riskLocked?: boolean };

export const StepEvidenceLine = ({ evidence, riskLocked = false }: StepEvidenceLineProps) => (
  <p className={[styles.line, styles[evidence.kind]].join(' ')} role="status">
    {evidence.kind === 'reviewing' && <Spinner size="sm" />}
    <span>{messageOf(evidence, riskLocked)}</span>
  </p>
);

type StepUploadProps = {
  label: string;
  disabled?: boolean;
  onFiles: (files: FileList) => void;
};

export const StepUpload = ({ label, disabled = false, onFiles }: StepUploadProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <Button
        size="sm"
        icon={<Upload aria-hidden />}
        disabled={disabled}
        aria-label={label}
        onClick={() => inputRef.current?.click()}
      >
        {T.upload}
      </Button>
      <input
        ref={inputRef}
        type="file"
        className="visually-hidden"
        tabIndex={-1}
        accept={DOCUMENT_UPLOAD.accept}
        onChange={(event) => {
          if (event.target.files?.length) onFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </div>
  );
};
