import { readFileSync } from 'node:fs';
import { configPath } from '../constants/paths.ts';
import {
  CANDIDATE_FILTER_KEYS,
  PROFILE_WEIGHT_TOLERANCE,
  RISK_LEVELS,
  RULES_FILE,
  SCORING_KEYS,
  SCORING_LIMIT_KEYS,
} from '../constants/engine.ts';
import type { Rules } from '../types/engine.ts';

type Loose = Record<string, unknown>;

const asRecord = (value: unknown): Loose =>
  typeof value === 'object' && value !== null ? (value as Loose) : {};

const isUnitNumber = (value: unknown): boolean =>
  typeof value === 'number' && value >= 0 && value <= 1;

const riskScoreErrors = (rules: Loose): string[] =>
  RISK_LEVELS.filter((level) => !isUnitNumber(asRecord(rules.risk_scores)[level])).map(
    (level) => `risk_scores.${level} must be a number between 0 and 1`,
  );

const filterErrors = (rules: Loose): string[] =>
  CANDIDATE_FILTER_KEYS.filter((key) => !(key in asRecord(rules.candidate_filters))).map(
    (key) => `candidate_filters.${key} is missing`,
  );

const scoringErrors = (rules: Loose): string[] =>
  SCORING_KEYS.flatMap((scoring) =>
    SCORING_LIMIT_KEYS.filter((limit) => typeof asRecord(rules[scoring])[limit] !== 'number').map(
      (limit) => `${scoring}.${limit} must be a number`,
    ),
  );

const profileErrors = (name: string, profile: unknown, keys: string[]): string[] => {
  const weights = asRecord(asRecord(profile).weights);
  const missing = keys
    .filter((key) => typeof weights[key] !== 'number')
    .map((key) => `profiles.${name}.weights.${key} is missing`);
  const total = keys.reduce((sum, key) => sum + (Number(weights[key]) || 0), 0);
  return missing.length === 0 && Math.abs(total - 1) > PROFILE_WEIGHT_TOLERANCE
    ? [`profiles.${name}.weights must sum to 1, got ${total}`]
    : missing;
};

const allProfileErrors = (rules: Loose): string[] => {
  const keys = Array.isArray(rules.weights_editable) ? (rules.weights_editable as string[]) : [];
  const profiles = asRecord(rules.profiles);
  return [
    ...(keys.length === 0 ? ['weights_editable is missing'] : []),
    ...Object.entries(profiles).flatMap(([name, profile]) => profileErrors(name, profile, keys)),
  ];
};

export const validateRules = (rules: unknown): Rules => {
  const loose = asRecord(rules);
  const errors = [
    ...riskScoreErrors(loose),
    ...filterErrors(loose),
    ...scoringErrors(loose),
    ...allProfileErrors(loose),
  ];
  if (errors.length > 0) {
    throw new Error(`Invalid ${RULES_FILE}:\n${errors.join('\n')}`);
  }
  return loose as unknown as Rules;
};

export const loadRules = (): Rules =>
  validateRules(JSON.parse(readFileSync(configPath(RULES_FILE), 'utf-8')));
