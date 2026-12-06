import type { DocumentReview, DocumentReviewItem, Report } from '@hif/contracts';
import type { StatusTone } from '../ui';

type RouteStatus = NonNullable<Report['procedure_route']>['steps'][number]['status'];

export const ROUTE_TONES: Record<RouteStatus, StatusTone> = {
  met: 'success',
  missing: 'danger',
  at_risk: 'warning',
  unknown: 'neutral',
};

export const RECOMMENDATION_TONES: Record<Report['recommendation'], StatusTone> = {
  stay: 'info',
  relocate: 'warning',
  insufficient_information: 'neutral',
};

export const criterionTone = (passes: boolean | null): StatusTone =>
  passes === null ? 'neutral' : passes ? 'success' : 'danger';

export const VERDICT_TONES: Record<DocumentReview['verdict'], StatusTone> = {
  meets: 'success',
  meets_with_observations: 'warning',
  does_not_meet: 'danger',
  unidentified: 'neutral',
};

export const REVIEW_RESULT_TONES: Record<DocumentReviewItem['result'], StatusTone> = {
  ok: 'success',
  mismatch: 'danger',
  missing: 'warning',
  not_checked: 'neutral',
};
