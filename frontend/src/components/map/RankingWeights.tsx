import { TEXTS } from '../../constants/texts';
import { WEIGHT_SLIDER } from '../../constants/map';
import { Select, Slider } from '../ui';
import { fillTemplate, formatList } from './format';
import {
  CUSTOM_PROFILE,
  criteriaWithoutData,
  maxReachableScore,
  PROFILES,
  WEIGHT_KEYS,
  weightShare,
  weightTotal,
  type ProfileId,
} from './ranking';
import { useRanking } from './rankingContext';
import styles from './RankingWeights.module.css';

const PERCENT = 100;

const profileOptions = (custom: boolean) => [
  ...Object.entries(PROFILES).map(([value, profile]) => ({ value, label: profile.label })),
  ...(custom ? [{ value: CUSTOM_PROFILE, label: TEXTS.map.weights.custom }] : []),
];

export const RankingWeights = () => {
  const ranking = useRanking();
  const allZero = weightTotal(ranking.weights) === 0;
  const missing = criteriaWithoutData(ranking.weights, ranking.criteriaWithData);
  const labels = TEXTS.map.weights.labels;
  return (
    <div className={styles.panel}>
      <Select
        label={TEXTS.map.weights.profile}
        options={profileOptions(ranking.profile === CUSTOM_PROFILE)}
        value={ranking.profile}
        onChange={(value) => {
          if (value !== CUSTOM_PROFILE) ranking.selectProfile(value as ProfileId);
        }}
      />
      <div className={styles.sliders}>
        {WEIGHT_KEYS.map((key) => (
          <Slider
            key={key}
            label={TEXTS.map.weights.labels[key]}
            value={ranking.weights[key]}
            {...WEIGHT_SLIDER}
            valueText={fillTemplate(
              ranking.criteriaWithData.has(key)
                ? TEXTS.map.weights.share
                : TEXTS.map.weights.shareNoData,
              { n: Math.round(weightShare(ranking.weights, key) * PERCENT) },
            )}
            hint={ranking.criteriaWithData.has(key) ? undefined : TEXTS.map.weights.noData}
            onChange={(value) => ranking.setWeight(key, value)}
          />
        ))}
      </div>
      {allZero && (
        <p className={styles.alert} role="status">
          {TEXTS.map.weights.allZero}
        </p>
      )}
      {!allZero && missing.length > 0 && (
        <p className={styles.alert} role="status">
          {fillTemplate(TEXTS.map.weights.maxReachable, {
            n: maxReachableScore(ranking.weights, ranking.criteriaWithData),
            criteria: formatList(missing.map((key) => labels[key])),
          })}
        </p>
      )}
      <p className={styles.note}>
        {TEXTS.map.weights.hardConstraints} {TEXTS.map.weights.appliesToAll}
      </p>
    </div>
  );
};
