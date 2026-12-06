import { CaseFilePanel } from '../caseFile/CaseFilePanel';
import type { SettlementView } from './settlementModel';

type AgentPanelProps = {
  view: SettlementView | null;
  onClose: () => void;
};

export const AgentPanel = ({ view, onClose }: AgentPanelProps) =>
  view ? <CaseFilePanel key={view.id} view={view} onClose={onClose} /> : null;
