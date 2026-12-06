import type { DecisionRecord, DecisionRequest } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { LOCALE, fillTemplate } from '../map/format';
import { PROFILES } from '../map/ranking';

type Acta = DecisionRequest | DecisionRecord;

const T = TEXTS.decision;

const PERCENT = 100;

const dateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long', timeStyle: 'short' });

const isRecord = (acta: Acta): acta is DecisionRecord => 'content_hash' in acta;

export const actaFileName = (acta: Acta, extension: string) =>
  `acta-${isRecord(acta) ? acta.id : `${acta.settlement_id}-sin-registrar`}.${extension}`;

export const downloadJson = (acta: Acta) => {
  const blob = new Blob([JSON.stringify(acta, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = actaFileName(acta, 'json');
  link.click();
  URL.revokeObjectURL(url);
};

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const row = (label: string, value: string) =>
  `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`;

const profileLabel = (profile: Acta['profile']) =>
  profile === 'custom' ? TEXTS.map.weights.custom : PROFILES[profile].label;

const decisionText = (acta: Acta, rols: Map<string, string>) => {
  const land = acta.decision.land_id;
  const type = T.types[acta.decision.type];
  return land ? `${type}: rol ${rols.get(land) ?? land}` : type;
};

const rankingTable = (acta: Acta, rols: Map<string, string>) => {
  const rows = acta.ranking_snapshot
    .map(
      (item) =>
        `<tr><td>${item.rank}</td><td>${escapeHtml(rols.get(item.land_id) ?? item.land_id)}</td><td>${item.score}</td></tr>`,
    )
    .join('');
  return `<table><thead><tr><th>${T.printRank}</th><th>${T.printLand}</th><th>${T.printScore}</th></tr></thead><tbody>${rows}</tbody></table>`;
};

const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const printStyles = () => {
  const [font, text, border, gap, space, wide] = [
    '--font-sans',
    '--color-text',
    '--color-border-strong',
    '--space-2',
    '--space-6',
    '--size-search-max',
  ].map(token);
  return [
    `body{font-family:${font};margin:${space};color:${text}}`,
    `table{border-collapse:collapse;width:100%;margin:${gap} 0}`,
    `th,td{text-align:left;padding:${gap};border-bottom:1px solid ${border};vertical-align:top}`,
    `.sign{margin-top:${space};padding-top:${gap};border-top:1px solid ${text};width:${wide}}`,
  ].join('');
};

export const printActa = (acta: Acta, settlementName: string, rols: Map<string, string>) => {
  const details = [
    row(T.printSettlement, settlementName),
    row(T.typeLabel, decisionText(acta, rols)),
    row(T.printDecidedAt, dateFormat.format(new Date(acta.decided_at))),
    row(T.roleLabel, acta.decided_by_role),
    row(T.summaryProfile, profileLabel(acta.profile)),
    row(T.summaryWeights, acta.weights_deviate_from_default ? T.weightsDeviate : T.weightsDefault),
    row(
      T.summaryRobustness,
      acta.robustness.simulations === 0
        ? T.robustnessNone
        : fillTemplate(T.robustnessValue, {
            share: Math.round(acta.robustness.top_candidate_share * PERCENT),
            n: acta.robustness.simulations,
          }),
    ),
    row(T.summaryRules, acta.rules_version),
    row(T.printJustification, acta.decision.justification ?? ''),
    ...(isRecord(acta)
      ? [row(T.recordId, acta.id), row(T.recordHash, acta.content_hash)]
      : [row(T.recordId, T.unregistered)]),
    row(T.printSources, (acta.source_ids ?? []).join(', ')),
  ].join('');
  const html = `<!DOCTYPE html><html lang="es-CL"><head><meta charset="utf-8"><title>${escapeHtml(actaFileName(acta, 'pdf'))}</title><style>${printStyles()}</style></head><body><h1>${T.printTitle}</h1><table>${details}</table><h2>${T.printRanking}</h2>${rankingTable(acta, rols)}<p class="sign">${T.printSignature}</p></body></html>`;
  const view = window.open('', '_blank');
  if (!view) return;
  view.document.write(html);
  view.document.close();
  view.focus();
  view.print();
};
