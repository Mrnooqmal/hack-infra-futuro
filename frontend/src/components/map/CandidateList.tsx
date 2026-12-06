import { SlidersHorizontal } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { VISIBLE_CANDIDATES } from '../../constants/map';
import { TEXTS } from '../../constants/texts';
import { Button, StatusPill } from '../ui';
import { fillTemplate } from './format';
import { rankCandidates } from './ranking';
import { useRanking } from './rankingContext';
import { RankingWeights } from './RankingWeights';
import { RobustnessNote } from './RobustnessNote';
import type { CandidateView } from './settlementModel';
import styles from './CandidateList.module.css';

type RankedCandidate = CandidateView & { score: number };

const CandidateItem = ({ candidate }: { candidate: RankedCandidate }) => (
  <li className={styles.item}>
    <div className={styles.main}>
      <span className={styles.title}>{candidate.title}</span>
      {candidate.address && <span className={styles.address}>{candidate.address}</span>}
      <span className={styles.meta}>
        {candidate.distanceText} · {candidate.capacityText}
      </span>
    </div>
    <div className={styles.status}>
      <StatusPill
        tone={candidate.eligible ? 'success' : 'neutral'}
        label={
          candidate.eligible
            ? fillTemplate(TEXTS.map.candidateScore, { score: Math.round(candidate.score) })
            : TEXTS.map.candidateDiscarded
        }
      />
      {candidate.reasonText && <span className={styles.reason}>{candidate.reasonText}</span>}
    </div>
  </li>
);

export const CandidateList = ({ candidates }: { candidates: CandidateView[] }) => {
  const [expanded, setExpanded] = useState(false);
  const [tuning, setTuning] = useState(false);
  const weightsId = useId();
  const { weights } = useRanking();
  const ranked = useMemo(() => rankCandidates(candidates, weights), [candidates, weights]);
  const hidden = ranked.length - VISIBLE_CANDIDATES;
  const visible = expanded ? ranked : ranked.slice(0, VISIBLE_CANDIDATES);
  const canRank = candidates.some((candidate) => candidate.eligible);

  return (
    <div className={styles.wrapper}>
      {canRank && (
        <Button
          size="sm"
          icon={<SlidersHorizontal aria-hidden />}
          aria-expanded={tuning}
          aria-controls={weightsId}
          onClick={() => setTuning((value) => !value)}
        >
          {TEXTS.map.weights.toggle}
        </Button>
      )}
      {canRank && tuning && <RankingWeights id={weightsId} />}
      {canRank && <RobustnessNote candidates={candidates} weights={weights} />}
      <ol aria-label={TEXTS.map.candidatesLabel} className={styles.list}>
        {visible.map((candidate) => (
          <CandidateItem key={candidate.landId} candidate={candidate} />
        ))}
      </ol>
      {hidden > 0 && (
        <Button variant="ghost" size="sm" onClick={() => setExpanded((value) => !value)}>
          {expanded ? TEXTS.map.showLess : fillTemplate(TEXTS.map.showMore, { n: hidden })}
        </Button>
      )}
    </div>
  );
};
