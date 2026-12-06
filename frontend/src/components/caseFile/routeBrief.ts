import type { Report } from '@hif/contracts';

type RouteStep = NonNullable<Report['procedure_route']>['steps'][number];

export type RouteBrief = {
  done: RouteStep[];
  pending: RouteStep[];
  next: RouteStep | null;
  missingData: string[];
};

export const buildRouteBrief = (report: Report): RouteBrief => {
  const steps = [...(report.procedure_route?.steps ?? [])].sort((a, b) => a.order - b.order);
  const done = steps.filter((step) => step.status === 'met');
  const pending = steps.filter((step) => step.status !== 'met');
  return { done, pending, next: pending[0] ?? null, missingData: report.missing_data };
};
