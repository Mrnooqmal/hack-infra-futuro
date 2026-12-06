import { SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { VISIBLE_CANDIDATES } from '../../constants/map';
import { TEXTS } from '../../constants/texts';
import { Button, StatusPill } from '../ui';
import { fillTemplate, formatList } from './format';
import { criteriaWithoutData, maxReachableScore, rankCandidates } from './ranking';
import { useRanking } from './rankingContext';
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

type CandidateListProps = {
  candidates: CandidateView[];
  onTuneWeights?: () => void;
  showDataNote?: boolean;
};

export const CandidateList = ({
  candidates,
  onTuneWeights,
  showDataNote = true,
}: CandidateListProps) => {
  const [expanded, setExpanded] = useState(false);
  const { weights, criteriaWithData } = useRanking();
  const missing = criteriaWithoutData(weights, criteriaWithData);
  const ranked = useMemo(() => rankCandidates(candidates, weights), [candidates, weights]);
  const hidden = ranked.length - VISIBLE_CANDIDATES;
  const visible = expanded ? ranked : ranked.slice(0, VISIBLE_CANDIDATES);
  const canRank = candidates.some((candidate) => candidate.eligible);

  return (
    <div className={styles.wrapper}>
      {canRank && onTuneWeights && (
        <Button size="sm" icon={<SlidersHorizontal aria-hidden />} onClick={onTuneWeights}>
          {TEXTS.map.weights.toggle}
        </Button>
      )}
      {canRank && <RobustnessNote candidates={candidates} weights={weights} />}
      {canRank && showDataNote && missing.length > 0 && (
        <p className={styles.dataNote}>
          {fillTemplate(TEXTS.map.candidatesNoData, {
            criteria: formatList(missing.map((key) => TEXTS.map.weights.labels[key])),
            n: maxReachableScore(weights, criteriaWithData),
          })}
        </p>
      )}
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
