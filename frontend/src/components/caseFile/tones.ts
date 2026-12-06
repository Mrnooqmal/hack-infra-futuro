import type { Report } from '@hif/contracts';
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
