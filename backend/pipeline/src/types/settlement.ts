import type { Land, Settlement, Source } from '@hif/contracts';

export type SettlementProperties = Settlement;
export type SourceRecord = Source;
export type Risk = Settlement['risks'][number];
export type PrcZoneRef = NonNullable<Settlement['prc_zone']>;
export type LandProperties = Land;
