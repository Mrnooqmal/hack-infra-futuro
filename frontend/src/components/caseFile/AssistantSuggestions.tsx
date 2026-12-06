import type { Report } from '@hif/contracts';
import { Upload } from 'lucide-react';
import { useRef } from 'react';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import { summarize } from '../../services/caseFileAssistant';
import { fillTemplate } from '../map/format';
import { Button } from '../ui';
import styles from './AssistantSuggestions.module.css';

const F = TEXTS.caseFile.focus;

export const suggestedQuestions = (report: Report): string[] => {
  const steps = report.procedure_route?.steps ?? [];
  const atRisk = steps.find((step) => step.status === 'at_risk');
  const next = summarize(report).next;
  return [
    F.askMissing,
    ...(atRisk ? [fillTemplate(F.askRisk, { order: atRisk.order })] : []),
    ...(next ? [fillTemplate(F.askDocument, { order: next.step.order })] : []),
    ...(report.coverage ? [F.askHouseholds] : []),
  ];
};

type AssistantSuggestionsProps = {
  report: Report;
  onAsk?: (question: string) => void;
  onFiles: (files: FileList) => void;
};

export const AssistantSuggestions = ({ report, onAsk, onFiles }: AssistantSuggestionsProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className={styles.suggestions}>
      {onAsk && (
        <ul className={styles.chips} aria-label={F.suggestionsLabel}>
          {suggestedQuestions(report).map((question) => (
            <li key={question}>
              <button type="button" className={styles.chip} onClick={() => onAsk(question)}>
                {question}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button
          size="sm"
          variant="secondary"
          icon={<Upload aria-hidden />}
          onClick={() => inputRef.current?.click()}
        >
          {F.uploadDocuments}
        </Button>
        <input
          ref={inputRef}
          type="file"
          className="visually-hidden"
          tabIndex={-1}
          accept={DOCUMENT_UPLOAD.accept}
          multiple
          onChange={(event) => {
            if (event.target.files?.length) onFiles(event.target.files);
            event.target.value = '';
          }}
        />
      </div>
    </div>
  );
};
