import { FileCheck } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { TEXTS } from '../../constants/texts';
import { useDecision } from '../../hooks/useDecision';
import { isMockApi } from '../../services/api/caseFile';
import { fillTemplate } from '../map/format';
import { PROFILES, rankCandidates } from '../map/ranking';
import { useRanking } from '../map/rankingContext';
import type { SettlementView } from '../map/settlementModel';
import { Button, Input, Select, Textarea } from '../ui';
import { buildDecisionRequest, type DecisionType } from './decisionModel';
import { ExportButtons, RegisteredActa } from './DecisionResult';
import styles from './DecisionSection.module.css';

const T = TEXTS.decision;
const PERCENT = 100;
const DEFAULT_ROLE = `${TEXTS.user.role}, ${TEXTS.user.organization}`;

const defaultType = (view: SettlementView, canRelocate: boolean): DecisionType => {
  if (view.recommendation === 'stay') return 'stay';
  if (view.recommendation === 'relocate' && canRelocate) return 'relocate';
  return 'defer';
};

type FormProps = { view: SettlementView; rulesVersion: string; onCancel: () => void };

const DecisionForm = ({ view, rulesVersion, onCancel }: FormProps) => {
  const ranking = useRanking();
  const decision = useDecision();
  const ranked = useMemo(
    () => rankCandidates(view.candidates, ranking.weights).filter((item) => item.eligible),
    [view.candidates, ranking.weights],
  );
  const [type, setType] = useState<DecisionType>(defaultType(view, ranked.length > 0));
  const [landId, setLandId] = useState(ranked[0]?.landId ?? '');
  const [justification, setJustification] = useState('');
  const [role, setRole] = useState(DEFAULT_ROLE);
  const [roleError, setRoleError] = useState(false);
  const rols = useMemo(
    () => new Map(view.candidates.map((candidate) => [candidate.landId, candidate.rol])),
    [view.candidates],
  );

  const request = buildDecisionRequest({
    settlementId: view.id,
    type,
    landId: landId || null,
    justification,
    role,
    profile: ranking.profile,
    weights: ranking.weights,
    candidates: view.candidates,
    rulesVersion,
    settlementSourceIds: view.sourceIds,
    decidedAt: new Date().toISOString(),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!role.trim()) {
      setRoleError(true);
      return;
    }
    decision.submit(request);
  };

  if (decision.state.status === 'registered') {
    return (
      <RegisteredActa
        acta={decision.state.record}
        verified={decision.state.verified}
        settlementName={view.name}
        rols={rols}
        onAnother={decision.reset}
      />
    );
  }

  const typeOptions = (['stay', 'relocate', 'defer'] as const)
    .filter((option) => option !== 'relocate' || ranked.length > 0)
    .map((option) => ({ value: option, label: T.types[option] }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <p className={styles.intro}>{T.intro}</p>
      {isMockApi && <p className={styles.notice}>{T.mockNotice}</p>}
      <Select
        label={T.typeLabel}
        options={typeOptions}
        value={type}
        onChange={(value) => setType(value as DecisionType)}
      />
      {type === 'relocate' && (
        <Select
          label={T.landLabel}
          options={ranked.map((item) => ({
            value: item.landId,
            label: fillTemplate(T.landOption, { rol: item.rol, score: Math.round(item.score) }),
          }))}
          value={landId}
          onChange={setLandId}
        />
      )}
      <dl className={styles.summary}>
        <div>
          <dt>{T.summaryProfile}</dt>
          <dd>
            {ranking.profile === 'custom'
              ? TEXTS.map.weights.custom
              : PROFILES[ranking.profile].label}
          </dd>
        </div>
        <div>
          <dt>{T.summaryWeights}</dt>
          <dd className={request.weights_deviate_from_default ? styles.warn : undefined}>
            {request.weights_deviate_from_default ? T.weightsDeviate : T.weightsDefault}
          </dd>
        </div>
        <div>
          <dt>{T.summaryRobustness}</dt>
          <dd>
            {request.robustness.simulations === 0
              ? T.robustnessNone
              : fillTemplate(T.robustnessValue, {
                  share: Math.round(request.robustness.top_candidate_share * PERCENT),
                  n: request.robustness.simulations,
                })}
          </dd>
        </div>
        <div>
          <dt>{T.summaryRules}</dt>
          <dd>{rulesVersion}</dd>
        </div>
      </dl>
      <div className={styles.field}>
        <span className={styles.label} aria-hidden>
          {T.justificationLabel}
        </span>
        <Textarea
          label={T.justificationLabel}
          value={justification}
          onChange={setJustification}
          rows={3}
        />
        <span className={styles.hint}>{T.justificationHint}</span>
      </div>
      <div className={styles.field}>
        <span className={styles.label} aria-hidden>
          {T.roleLabel}
        </span>
        <Input
          label={T.roleLabel}
          value={role}
          onChange={(value) => {
            setRole(value);
            setRoleError(false);
          }}
          aria-invalid={roleError}
        />
        <span
          className={roleError ? styles.error : styles.hint}
          role={roleError ? 'alert' : undefined}
        >
          {roleError ? T.roleRequired : T.roleHint}
        </span>
      </div>
      {decision.state.status === 'unavailable' && (
        <div className={styles.alert} role="alert">
          <p className={styles.resultTitle}>{T.unavailableTitle}</p>
          <p>{T.unavailableBody}</p>
          <ExportButtons acta={decision.state.request} settlementName={view.name} rols={rols} />
        </div>
      )}
      {decision.state.status === 'error' && (
        <div className={styles.alert} role="alert">
          <p className={styles.resultTitle}>{T.errorTitle}</p>
          <p>{T.errorBody}</p>
        </div>
      )}
      <div className={styles.actions}>
        <Button type="submit" variant="primary" loading={decision.state.status === 'submitting'}>
          {decision.state.status === 'error' ? T.retry : T.submit}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {T.cancel}
        </Button>
      </div>
    </form>
  );
};

export const DecisionSection = ({ view }: { view: SettlementView }) => {
  const [open, setOpen] = useState(false);
  if (!view.rulesVersion) return null;
  return (
    <section className={styles.section}>
      <h3 className={styles.heading}>{T.title}</h3>
      {open ? (
        <DecisionForm
          view={view}
          rulesVersion={view.rulesVersion}
          onCancel={() => setOpen(false)}
        />
      ) : (
        <div>
          <Button icon={<FileCheck aria-hidden />} onClick={() => setOpen(true)}>
            {T.open}
          </Button>
        </div>
      )}
    </section>
  );
};
