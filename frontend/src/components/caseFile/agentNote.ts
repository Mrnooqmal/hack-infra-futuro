import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../map/format';

const T = TEXTS.caseFile.verdict;

export const agentNote = (note: string | null | undefined) =>
  note ? fillTemplate(T.classifiedByAgent, { note }) : T.classifiedByAgentNoNote;
