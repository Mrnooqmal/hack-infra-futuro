import type { DecisionRecord, DecisionRequest } from '@hif/contracts';
import { Download, Printer } from 'lucide-react';
import { TEXTS } from '../../constants/texts';
import { Button } from '../ui';
import { downloadJson, printActa } from './exportActa';
import styles from './DecisionSection.module.css';

const T = TEXTS.decision;

type ExportProps = {
  acta: DecisionRecord | DecisionRequest;
  settlementName: string;
  rols: Map<string, string>;
};

export const ExportButtons = ({ acta, settlementName, rols }: ExportProps) => (
  <div className={styles.actions}>
    <Button size="sm" icon={<Download aria-hidden />} onClick={() => downloadJson(acta)}>
      {T.downloadJson}
    </Button>
    <Button
      size="sm"
      icon={<Printer aria-hidden />}
      onClick={() => printActa(acta, settlementName, rols)}
    >
      {T.downloadPdf}
    </Button>
  </div>
);

type RegisteredProps = ExportProps & {
  acta: DecisionRecord;
  verified: boolean;
  onAnother: () => void;
};

export const RegisteredActa = ({ verified, onAnother, ...exportProps }: RegisteredProps) => (
  <div className={styles.result} role="status">
    <p className={styles.resultTitle}>{T.registeredTitle}</p>
    <dl className={styles.summary}>
      <div>
        <dt>{T.recordId}</dt>
        <dd>{exportProps.acta.id}</dd>
      </div>
      <div>
        <dt>{T.recordHash}</dt>
        <dd className={styles.hash}>{exportProps.acta.content_hash}</dd>
      </div>
    </dl>
    <p className={verified ? styles.ok : styles.bad}>
      {verified ? T.hashVerified : T.hashMismatch}
    </p>
    <ExportButtons {...exportProps} />
    <Button variant="ghost" size="sm" onClick={onAnother}>
      {T.another}
    </Button>
  </div>
);
