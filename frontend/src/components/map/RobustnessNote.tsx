import { useMemo } from 'react';
import { TEXTS } from '../../constants/texts';
import { StatusPill } from '../ui';
import { fillTemplate } from './format';
import type { Weights } from './ranking';
import { ROBUSTNESS, simulateRobustness } from './robustness';
import type { CandidateView } from './settlementModel';
import styles from './RobustnessNote.module.css';

const PERCENT = 100;

const percent = (value: number) => Math.round(value * PERCENT);

type RobustnessNoteProps = {
  candidates: CandidateView[];
  weights: Weights;
};

export const RobustnessNote = ({ candidates, weights }: RobustnessNoteProps) => {
  const result = useMemo(() => simulateRobustness(candidates, weights), [candidates, weights]);
  const rols = new Map(candidates.map((candidate) => [candidate.landId, candidate.rol]));
  const eligibleCount = candidates.filter((candidate) => candidate.eligible).length;

  if (!result) {
    return eligibleCount === 1 ? (
      <p className={styles.single}>{TEXTS.map.robustness.single}</p>
    ) : null;
  }

  return (
    <section className={[styles.note, result.stable ? styles.stable : styles.fragile].join(' ')}>
      <div className={styles.head}>
        <h4 className={styles.title}>{TEXTS.map.robustness.title}</h4>
        <StatusPill
          tone={result.stable ? 'success' : 'warning'}
          label={result.stable ? TEXTS.map.robustness.stable : TEXTS.map.robustness.fragile}
        />
      </div>
      <p className={styles.text}>
        {fillTemplate(TEXTS.map.robustness.summary, {
          rol: rols.get(result.topLandId) ?? result.topLandId,
          share: percent(result.topCandidateShare),
          n: result.simulations,
          variation: percent(ROBUSTNESS.perturbation),
        })}
      </p>
      {result.challenger && (
        <p className={styles.text}>
          {fillTemplate(TEXTS.map.robustness.challenger, {
            rol: rols.get(result.challenger.landId) ?? result.challenger.landId,
            share: percent(result.challenger.share),
          })}
        </p>
      )}
      {!result.stable && <p className={styles.warning}>{TEXTS.map.robustness.fragileWarning}</p>}
    </section>
  );
};
