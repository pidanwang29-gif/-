import { CaseData, CaseFieldSource, CaseFieldSources, CaseStateProposal, ConsultationStageAnalysis, DecisionStateProposal, TurnDecision, WeChatReplyExecutionProposal } from '../types';
import { CASE_FIELD_KEYS } from './CaseData';

export interface CaseExtraction {
  data: Partial<CaseData>;
  identified: string[];
  missing: string[];
  nextQuestions: string[];
  caseState?: CaseStateProposal;
  decisionState?: DecisionStateProposal;
  consultationStage?: ConsultationStageAnalysis;
  customerSummary?: string;
  suggestedReply?: string;
  replyExecution?: WeChatReplyExecutionProposal;
  turnDecision?: TurnDecision;
}

export function mergeExtractedCaseData(
  current: CaseData,
  sources: CaseFieldSources,
  extracted: Partial<CaseData>,
  source: Extract<CaseFieldSource, 'chat-ai' | 'essay-ai'>,
  overwrite = false
): { data: CaseData; sources: CaseFieldSources } {
  const data = { ...current };
  const nextSources = { ...sources };
  for (const key of CASE_FIELD_KEYS) {
    const incoming = extracted[key];
    if (incoming === undefined || incoming === null || String(incoming).trim() === '') continue;
    const canFill = overwrite || nextSources[key] === 'empty' || (key !== 'contactStatus' && !data[key]);
    if (canFill) {
      (data as Record<keyof CaseData, CaseData[keyof CaseData]>)[key] = incoming;
      nextSources[key] = source;
    }
  }
  return { data, sources: nextSources };
}
