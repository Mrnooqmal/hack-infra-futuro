import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import agentRunSchema from '../../../docs/CONTRACTS/agent-run.schema.json' with { type: 'json' };
import apiSchema from '../../../docs/CONTRACTS/api.schema.json' with { type: 'json' };
import decisionRequestSchema from '../../../docs/CONTRACTS/decision-request.schema.json' with { type: 'json' };
import decisionSchema from '../../../docs/CONTRACTS/decision.schema.json' with { type: 'json' };
import evaluationSchema from '../../../docs/CONTRACTS/evaluation.schema.json' with { type: 'json' };
import reportSchema from '../../../docs/CONTRACTS/report.schema.json' with { type: 'json' };
import sourceSchema from '../../../docs/CONTRACTS/source.schema.json' with { type: 'json' };

export type ContractName =
  | 'agent-run'
  | 'source'
  | 'report'
  | 'report-request'
  | 'report-job'
  | 'api-error'
  | 'document-upload-request'
  | 'document-upload-ticket'
  | 'case-document'
  | 'case-document-list'
  | 'step-confirmation-request'
  | 'step-confirmation'
  | 'decision-request'
  | 'decision'
  | 'voice-query-request'
  | 'voice-query-response';

export interface ContractCheck {
  valid: boolean;
  errors: string[];
}

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);
[
  agentRunSchema,
  apiSchema,
  decisionRequestSchema,
  decisionSchema,
  evaluationSchema,
  reportSchema,
  sourceSchema,
].forEach((schema) => ajv.addSchema(schema));

const SCHEMA_IDS: Record<ContractName, string> = {
  'agent-run': agentRunSchema.$id,
  source: sourceSchema.$id,
  report: reportSchema.$id,
  'report-request': `${apiSchema.$id}#/$defs/report_request`,
  'report-job': `${apiSchema.$id}#/$defs/report_job`,
  'api-error': `${apiSchema.$id}#/$defs/error`,
  'document-upload-request': `${apiSchema.$id}#/$defs/document_upload_request`,
  'document-upload-ticket': `${apiSchema.$id}#/$defs/document_upload_ticket`,
  'case-document': `${apiSchema.$id}#/$defs/case_document`,
  'case-document-list': `${apiSchema.$id}#/$defs/case_document_list`,
  'step-confirmation-request': `${apiSchema.$id}#/$defs/step_confirmation_request`,
  'step-confirmation': `${apiSchema.$id}#/$defs/step_confirmation`,
  'decision-request': decisionRequestSchema.$id,
  decision: decisionSchema.$id,
  'voice-query-request': `${apiSchema.$id}#/$defs/voice_query_request`,
  'voice-query-response': `${apiSchema.$id}#/$defs/voice_query_response`,
};

export const checkContract = (contract: ContractName, value: unknown): ContractCheck => {
  const valid = ajv.validate(SCHEMA_IDS[contract], value);
  const errors = (ajv.errors ?? []).map((error) => `${error.instancePath} ${error.message ?? ''}`);
  return { valid, errors: valid ? [] : errors };
};
