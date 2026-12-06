import type { StepConfirmation, StepConfirmationRequest } from '@hif/contracts';
import { CheckCheck } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { TEXTS } from '../../constants/texts';
import { ApiRequestError } from '../../services/api/caseFile';
import { fillTemplate } from '../map/format';
import { Button, Input, Select, Textarea } from '../ui';
import styles from './StepConfirm.module.css';

const T = TEXTS.caseFile.confirm;
const HASH_PREVIEW = 12;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_NOT_ALLOWED = 405;

type Decision = StepConfirmationRequest['decision'];

export type ConfirmStep = (
  stepId: string,
  body: Omit<StepConfirmationRequest, 'report_revision'>,
  idempotencyKey: string,
) => Promise<StepConfirmation>;

const RISK_LOCKED_CODE = 'risk_locked';

type Problem = 'role' | 'changed' | 'failed' | 'unavailable' | 'riskLocked';

const problemOf = (error: unknown): Problem => {
  if (!(error instanceof ApiRequestError)) return 'failed';
  if (error.status === HTTP_CONFLICT && error.body?.code === RISK_LOCKED_CODE) return 'riskLocked';
  if (error.status === HTTP_CONFLICT) return 'changed';
  if (error.status === HTTP_NOT_FOUND || error.status === HTTP_NOT_ALLOWED) return 'unavailable';
  return 'failed';
};

type StepConfirmProps = {
  stepId: string;
  label: string;
  recorded: boolean;
  riskLocked?: boolean;
  onConfirm: ConfirmStep;
};

const ALL_DECISIONS: Decision[] = ['confirm', 'reject'];
const LOCKED_DECISIONS: Decision[] = ['reject'];

export const StepConfirm = ({
  stepId,
  label,
  recorded,
  riskLocked = false,
  onConfirm,
}: StepConfirmProps) => {
  const decisions = riskLocked ? LOCKED_DECISIONS : ALL_DECISIONS;
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<Decision>(decisions[0] ?? 'reject');
  const [role, setRole] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [registered, setRegistered] = useState<StepConfirmation | null>(null);
  const key = useRef<string>(crypto.randomUUID());

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (role.trim().length < 3) {
      setProblem('role');
      return;
    }
    setSending(true);
    setProblem(null);
    try {
      const confirmation = await onConfirm(
        stepId,
        { decision, confirmed_by_role: role.trim(), note: note.trim() || null },
        key.current,
      );
      setRegistered(confirmation);
      setOpen(false);
      key.current = crypto.randomUUID();
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={styles.confirm}>
      {registered && !recorded && (
        <p className={styles.registered} role="status">
          {fillTemplate(T.registered, {
            decision: T.registeredDecisions[registered.decision],
            role: registered.confirmed_by_role,
            hash: registered.content_hash.slice(0, HASH_PREVIEW),
          })}
        </p>
      )}
      {open ? (
        <form className={styles.form} onSubmit={submit} noValidate>
          {riskLocked && <p className={styles.hint}>{T.riskLockedHint}</p>}
          <Select
            label={T.decisionLabel}
            options={decisions.map((value) => ({
              value,
              label: T.decisions[value],
            }))}
            value={decision}
            onChange={(value) => setDecision(value as Decision)}
          />
          <div className={styles.field}>
            <span className={styles.label} aria-hidden>
              {T.roleLabel}
            </span>
            <Input
              label={T.roleLabel}
              value={role}
              onChange={(value) => {
                setRole(value);
                if (problem === 'role') setProblem(null);
              }}
              aria-invalid={problem === 'role'}
              maxLength={120}
            />
            <span
              className={problem === 'role' ? styles.error : styles.hint}
              role={problem === 'role' ? 'alert' : undefined}
            >
              {problem === 'role' ? T.roleRequired : T.roleHint}
            </span>
          </div>
          <div className={styles.field}>
            <span className={styles.label} aria-hidden>
              {T.noteLabel}
            </span>
            <Textarea
              label={T.noteLabel}
              value={note}
              onChange={setNote}
              rows={2}
              maxLength={1000}
            />
            <span className={styles.hint}>{T.noteHint}</span>
          </div>
          {problem && problem !== 'role' && (
            <p className={styles.error} role="alert">
              {T[problem]}
            </p>
          )}
          <div className={styles.actions}>
            <Button type="submit" variant="primary" size="sm" loading={sending}>
              {T.submit}
            </Button>
            <Button size="sm" variant="ghost" disabled={sending} onClick={() => setOpen(false)}>
              {T.cancel}
            </Button>
          </div>
        </form>
      ) : (
        <div>
          <Button
            size="sm"
            variant="ghost"
            icon={<CheckCheck aria-hidden />}
            aria-label={label}
            onClick={() => setOpen(true)}
          >
            {riskLocked ? T.openLocked : T.open}
          </Button>
        </div>
      )}
    </div>
  );
};
