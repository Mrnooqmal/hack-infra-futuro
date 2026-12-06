import { useState } from 'react';
import { VISIBLE_CANDIDATES } from '../../constants/map';
import { TEXTS } from '../../constants/texts';
import { Button, StatusPill } from '../ui';
import { fillTemplate } from './format';
import type { CandidateView } from './settlementModel';
import styles from './CandidateList.module.css';

type CandidateListProps = {
  candidates: CandidateView[];
};

const CandidateItem = ({ candidate }: { candidate: CandidateView }) => (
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
        label={candidate.eligible ? candidate.statusText : TEXTS.map.candidateDiscarded}
      />
      {!candidate.eligible && <span className={styles.reason}>{candidate.statusText}</span>}
    </div>
  </li>
);

export const CandidateList = ({ candidates }: CandidateListProps) => {
  const [expanded, setExpanded] = useState(false);
  const hidden = candidates.length - VISIBLE_CANDIDATES;
  const visible = expanded ? candidates : candidates.slice(0, VISIBLE_CANDIDATES);
  return (
    <div className={styles.wrapper}>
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
